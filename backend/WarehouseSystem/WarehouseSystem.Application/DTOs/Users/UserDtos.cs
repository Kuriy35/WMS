namespace WarehouseSystem.Application.DTOs.Users;

public record UserSummary(int Id, string Username, string FullName, string Email, string? Phone, string Role, bool IsSystem, DateTime CreatedAt);
public record UserDetailResponse(int Id, string Username, string FullName, string Email, RoleRef Role, bool IsSystem, string? Phone, DateTime CreatedAt);

public record RoleRef(int Id, string Name);
public record CreateUserRequest(string Username, string Password, string FullName, string Email, int RoleId, string? Phone = null);
public record RegisterRequest(string Username, string Password, string FullName, string Email, string? Phone = null);
public record UpdateUserRequest(string FullName, string Email, int RoleId, string? Phone = null);
public record UpdateProfileRequest(string FullName, string Email, string? Phone = null);
public record ChangePasswordRequest(string CurrentPassword, string NewPassword);
