using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using WarehouseSystem.Application.Interfaces;

namespace WarehouseSystem.Infrastructure.Data;

/// <summary>
/// EF Core SaveChanges interceptor that injects app.current_user_id and app.current_ip
/// as PostgreSQL SET LOCAL session variables before every write operation.
/// Uses IServiceProvider to resolve the scoped ICurrentUserService at call time,
/// because this interceptor itself must be Singleton (required by EF Core).
/// </summary>
public class AuditSessionInterceptor(IServiceProvider serviceProvider) : SaveChangesInterceptor
{
    public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData eventData,
        InterceptionResult<int> result,
        CancellationToken ct = default)
    {
        if (eventData.Context is not AppDbContext ctx)
            return await base.SavingChangesAsync(eventData, result, ct);

        // Resolve the scoped service from the current HTTP request scope
        // Falls back to empty strings if called outside an HTTP context (e.g., migrations)
        string? userId = null;
        string? ip = null;

        try
        {
            using var scope = serviceProvider.CreateScope();
            var currentUser = scope.ServiceProvider.GetService<ICurrentUserService>();
            userId = currentUser?.UserId?.ToString();
            ip     = currentUser?.IpAddress;
        }
        catch
        {
            // Outside HTTP context (migrations, seeding) — skip silently
        }

        var conn = ctx.Database.GetDbConnection();
        if (conn.State != System.Data.ConnectionState.Open)
            await conn.OpenAsync(ct);

        // SET LOCAL — scoped to the current transaction, never leaks across requests
        await using var cmd = conn.CreateCommand();
        cmd.CommandText =
            $"SET LOCAL app.current_user_id = '{userId ?? ""}'; " +
            $"SET LOCAL app.current_ip = '{ip ?? ""}';";
        await cmd.ExecuteNonQueryAsync(ct);

        return await base.SavingChangesAsync(eventData, result, ct);
    }
}
