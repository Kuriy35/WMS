namespace WarehouseSystem.Application.DTOs.Auth;

public record LoginRequest(string Username, string Password);

// AccessToken and RefreshToken returned to controller to set as httpOnly cookies
public record LoginResponse(string AccessToken, string RefreshToken, string ExpiresAt, string CsrfToken);

public record RefreshResponse(string AccessToken, string RefreshToken, string ExpiresAt);

public record CurrentUserResponse(
    int Id,
    string Username,
    string FullName,
    string Email,
    string Role,
    bool IsSystem,
    string? Phone);
