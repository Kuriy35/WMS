using System.Data.Common;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace WarehouseSystem.Infrastructure.Data;

public class AuditSessionInterceptor(IHttpContextAccessor accessor) : DbConnectionInterceptor
{
    private async Task ApplySessionVariablesAsync(DbConnection connection, CancellationToken cancellationToken)
    {
        var context = accessor.HttpContext;
        var user = context?.User;
        var claim = user?.FindFirst(ClaimTypes.NameIdentifier)?.Value
                    ?? user?.FindFirst(JwtRegisteredClaimNames.Sub)?.Value;
        
        string? userId = int.TryParse(claim, out var id) ? id.ToString() : null;
        string? ip = context?.Connection.RemoteIpAddress?.ToString();

        using var cmd = connection.CreateCommand();
        cmd.CommandText = $"SET SESSION app.current_user_id = '{userId ?? ""}'; SET SESSION app.current_ip = '{ip ?? ""}';";
        await cmd.ExecuteNonQueryAsync(cancellationToken);
    }

    private void ApplySessionVariables(DbConnection connection)
    {
        var context = accessor.HttpContext;
        var user = context?.User;
        var claim = user?.FindFirst(ClaimTypes.NameIdentifier)?.Value
                    ?? user?.FindFirst(JwtRegisteredClaimNames.Sub)?.Value;
        
        string? userId = int.TryParse(claim, out var id) ? id.ToString() : null;
        string? ip = context?.Connection.RemoteIpAddress?.ToString();

        using var cmd = connection.CreateCommand();
        cmd.CommandText = $"SET SESSION app.current_user_id = '{userId ?? ""}'; SET SESSION app.current_ip = '{ip ?? ""}';";
        cmd.ExecuteNonQuery();
    }

    public override async Task ConnectionOpenedAsync(
        DbConnection connection,
        ConnectionEndEventData eventData,
        CancellationToken cancellationToken = default)
    {
        await ApplySessionVariablesAsync(connection, cancellationToken);
        await base.ConnectionOpenedAsync(connection, eventData, cancellationToken);
    }

    public override void ConnectionOpened(
        DbConnection connection,
        ConnectionEndEventData eventData)
    {
        ApplySessionVariables(connection);
        base.ConnectionOpened(connection, eventData);
    }
}
