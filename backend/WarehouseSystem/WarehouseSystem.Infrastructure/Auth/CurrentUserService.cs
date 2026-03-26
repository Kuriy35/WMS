using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using WarehouseSystem.Application.Interfaces;

namespace WarehouseSystem.Infrastructure.Auth;

public class CurrentUserService(IHttpContextAccessor accessor) : ICurrentUserService
{
    private ClaimsPrincipal? User => accessor.HttpContext?.User;

    public int? UserId
    {
        get
        {
            // Support both JWT inbound-claim mapping modes:
            // - MapInboundClaims=true  → "sub" becomes ClaimTypes.NameIdentifier
            // - MapInboundClaims=false → "sub" stays as JwtRegisteredClaimNames.Sub
            var claim = User?.FindFirst(ClaimTypes.NameIdentifier)?.Value
                        ?? User?.FindFirst(JwtRegisteredClaimNames.Sub)?.Value;
            return int.TryParse(claim, out var id) ? id : null;
        }
    }

    public string? IpAddress =>
        accessor.HttpContext?.Connection.RemoteIpAddress?.ToString();

    public string? Role =>
        User?.FindFirst(ClaimTypes.Role)?.Value;

    public IEnumerable<int>? WarehouseIds
    {
        get
        {
            var claims = User?.FindAll("wid");
            if (claims == null) return null;
            return claims.Select(c => int.TryParse(c.Value, out var id) ? id : (int?)null)
                         .Where(id => id.HasValue)
                         .Select(id => id!.Value)
                         .ToList();
        }
    }
}
