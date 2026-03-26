using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using WarehouseSystem.Application.Common;

namespace WarehouseSystem.API.Middleware;

public class ExceptionHandlingMiddleware(RequestDelegate next, ILogger<ExceptionHandlingMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext ctx)
    {
        try { await next(ctx); }
        catch (UnauthorizedAccessException ex)
        {
            logger.LogWarning(ex, "Unauthorized");
            ctx.Response.StatusCode = (int)HttpStatusCode.Unauthorized;
            ctx.Response.ContentType = "application/json";
            await ctx.Response.WriteAsync(JsonSerializer.Serialize(new
            {
                error = ex.Message,
                field = (string?)null,
                code = "UNAUTHORIZED"
            }));
        }
        catch (ForbiddenException ex)
        {
            logger.LogWarning(ex, "Forbidden: {Message}", ex.Message);
            ctx.Response.StatusCode = (int)HttpStatusCode.Forbidden;
            ctx.Response.ContentType = "application/json";
            await ctx.Response.WriteAsync(JsonSerializer.Serialize(new { error = ex.Message, code = "FORBIDDEN" }));
        }
        catch (KeyNotFoundException ex)
        {
            logger.LogWarning(ex, "Resource not found");
            ctx.Response.StatusCode = (int)HttpStatusCode.NotFound;
            ctx.Response.ContentType = "application/json";
            await ctx.Response.WriteAsync(JsonSerializer.Serialize(new { error = ex.Message, code = "NOT_FOUND" }));
        }
        catch (InvalidOperationException ex)
        {
            logger.LogError(ex, "Invalid operation");
            ctx.Response.StatusCode = (int)HttpStatusCode.BadRequest;
            ctx.Response.ContentType = "application/json";
            await ctx.Response.WriteAsync(JsonSerializer.Serialize(new { error = ex.Message, detail = ex.ToString(), code = "BAD_REQUEST" }));
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException pgEx && pgEx.SqlState == "P0001")
        {
            // P0001 is RAISE EXCEPTION in PL/pgSQL (custom business logic errors)
            logger.LogWarning(ex, "Database business logic error: {Message}", pgEx.MessageText);
            ctx.Response.StatusCode = (int)HttpStatusCode.BadRequest;
            ctx.Response.ContentType = "application/json";
            await ctx.Response.WriteAsync(JsonSerializer.Serialize(new
            {
                error = pgEx.MessageText,
                code = "DB_BUSINESS_LOGIC_ERROR"
            }));
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException pgEx && pgEx.SqlState == "23503")
        {
            logger.LogWarning(ex, "Foreign key violation: {Message}", pgEx.MessageText);
            ctx.Response.StatusCode = (int)HttpStatusCode.BadRequest;
            ctx.Response.ContentType = "application/json";

            string friendlyMessage = "Об'єкт неможливо видалити, оскільки він використовується в інших записах.";
            if (pgEx.ConstraintName?.Contains("product_category_id_fkey") == true)
                friendlyMessage = "Неможливо видалити категорію, поки до неї прив'язані товари";
            else if (pgEx.ConstraintName?.Contains("batch_product_id_fkey") == true)
                friendlyMessage = "Неможливо видалити товар, до якого прив'язані існуючі партії";
            else if (pgEx.ConstraintName?.Contains("document_detail_document_id_fkey") == true)
                friendlyMessage = "Спочатку видаліть всі позиції документа";
            else if (pgEx.ConstraintName?.Contains("stock_batch_id_fkey") == true)
                friendlyMessage = "Неможливо видалити партію, яка зараз знаходиться на залишках";
            else if (pgEx.ConstraintName?.Contains("storage_cell_warehouse_id_fkey") == true)
                friendlyMessage = "Неможливо видалити склад, поки в ньому є комірки";

            await ctx.Response.WriteAsync(JsonSerializer.Serialize(new { error = friendlyMessage, code = "FK_VIOLATION" }));
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Unhandled exception");
            ctx.Response.StatusCode = (int)HttpStatusCode.InternalServerError;
            ctx.Response.ContentType = "application/json";
            await ctx.Response.WriteAsync(JsonSerializer.Serialize(new
            {
                error = ex.Message,
                detail = ex.InnerException?.Message,
                field = (string?)null,
                code = "INTERNAL_ERROR"
            }));
        }
    }
}
