namespace WarehouseSystem.Application.Interfaces;

/// <summary>
/// Provides the current authenticated user's ID and IP address for the audit trigger.
/// Implemented in the API layer via IHttpContextAccessor.
/// </summary>
public interface ICurrentUserService
{
    int? UserId { get; }
    string? IpAddress { get; }
    string? Role { get; }
    IEnumerable<int>? WarehouseIds { get; }
}
