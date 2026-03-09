using WarehouseSystem.Application.DTOs.Common;
using WarehouseSystem.Application.DTOs.Users;

namespace WarehouseSystem.Application.Interfaces;

public interface IUserService
{
    Task<PagedResponse<UserSummary>> GetAllAsync(int page, int pageSize, string? role = null, string? search = null);
    Task<UserDetailResponse> GetByIdAsync(int id);
    Task<int> CreateAsync(CreateUserRequest request);
    Task RegisterAsync(RegisterRequest request);
    Task UpdateAsync(int id, UpdateUserRequest request);
    Task UpdateProfileAsync(int id, UpdateProfileRequest request);
    Task ChangePasswordAsync(int id, ChangePasswordRequest request);
    Task DeleteAsync(int id);
}
