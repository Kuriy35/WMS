using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace WarehouseSystem.Infrastructure.Data;

/// <summary>
/// EF Core SaveChanges interceptor that injects app.current_user_id and app.current_ip
/// as PostgreSQL SET LOCAL session variables before every write operation.
/// </summary>
public class AuditSessionInterceptor(IHttpContextAccessor accessor) : SaveChangesInterceptor
{
    public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData eventData,
        InterceptionResult<int> result,
        CancellationToken ct = default)
    {
        if (eventData.Context is not AppDbContext ctx)
            return await base.SavingChangesAsync(eventData, result, ct);

        var context = accessor.HttpContext;
        var user = context?.User;
        var claim = user?.FindFirst(ClaimTypes.NameIdentifier)?.Value
                    ?? user?.FindFirst(JwtRegisteredClaimNames.Sub)?.Value;
        
        string? userId = int.TryParse(claim, out var id) ? id.ToString() : null;
        string? ip = context?.Connection.RemoteIpAddress?.ToString();

        var conn = ctx.Database.GetDbConnection();
        if (conn.State != System.Data.ConnectionState.Open)
            await conn.OpenAsync(ct);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText =
            $"SET LOCAL app.current_user_id = '{userId ?? ""}'; " +
            $"SET LOCAL app.current_ip = '{ip ?? ""}';";
        await cmd.ExecuteNonQueryAsync(ct);

        return await base.SavingChangesAsync(eventData, result, ct);
    }
}
