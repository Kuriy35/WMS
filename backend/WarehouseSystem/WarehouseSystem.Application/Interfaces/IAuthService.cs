using WarehouseSystem.Application.DTOs.Auth;

namespace WarehouseSystem.Application.Interfaces;

public interface IAuthService
{
    Task<LoginResponse> LoginAsync(LoginRequest request, string? deviceInfo);
    Task<RefreshResponse> RefreshAsync(string refreshToken);
    Task LogoutAsync(string refreshToken);
    Task<CurrentUserResponse> GetCurrentUserAsync(int userId);
}
