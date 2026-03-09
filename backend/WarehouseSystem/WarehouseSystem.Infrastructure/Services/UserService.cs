using Microsoft.EntityFrameworkCore;
using WarehouseSystem.Application.DTOs.Common;
using WarehouseSystem.Application.DTOs.Users;
using WarehouseSystem.Application.Interfaces;
using WarehouseSystem.Domain.Entities;
using WarehouseSystem.Infrastructure.Data;

namespace WarehouseSystem.Infrastructure.Services;

public class UserService(AppDbContext db, ICurrentUserService currentUser) : IUserService
{
    public async Task<PagedResponse<UserSummary>> GetAllAsync(int page, int pageSize, string? role = null, string? search = null)
    {
        var q = db.Users.IgnoreQueryFilters().Include(u => u.Role).AsQueryable();
        if (!string.IsNullOrEmpty(role))
            q = q.Where(u => u.Role.Name.ToLower() == role.ToLower());

        if (!string.IsNullOrEmpty(search))
        {
            var s = search.ToLower();
            q = q.Where(u => u.FullName.ToLower().Contains(s) || u.Username.ToLower().Contains(s) || u.Email.ToLower().Contains(s));
        }

        var totalCount = await q.CountAsync();
        var items = await q.OrderBy(u => u.Username)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(u => new UserSummary(u.Id, u.Username, u.FullName, u.Email, u.Phone, u.Role.Name, u.IsSystem, u.CreatedAt))
            .ToListAsync();

        return new PagedResponse<UserSummary>(items, totalCount, page, pageSize);
    }

    public async Task<UserDetailResponse> GetByIdAsync(int id)
    {
        var u = await db.Users.IgnoreQueryFilters().Include(u => u.Role).FirstOrDefaultAsync(u => u.Id == id)
            ?? throw new KeyNotFoundException($"User {id} not found.");
        return new UserDetailResponse(u.Id, u.Username, u.FullName, u.Email, new RoleRef(u.Role.Id, u.Role.Name), u.IsSystem, u.Phone, u.CreatedAt);
    }

    public async Task<int> CreateAsync(CreateUserRequest request)
    {
        var hash = BCrypt.Net.BCrypt.HashPassword(request.Password, 12);
        var u = new User { Username = request.Username, PasswordHash = hash, FullName = request.FullName, Email = request.Email, RoleId = request.RoleId, Phone = request.Phone };
        db.Users.Add(u);
        await db.SaveChangesAsync();
        return u.Id;
    }

    public async Task RegisterAsync(RegisterRequest request)
    {
        var isFirstUser = !await db.Users.IgnoreQueryFilters().AnyAsync();
        var roleName = isFirstUser ? "admin" : "storekeeper";
        var role = await db.Roles.FirstOrDefaultAsync(r => r.Name == roleName)
            ?? throw new InvalidOperationException($"Role {roleName} not found.");

        var hash = BCrypt.Net.BCrypt.HashPassword(request.Password, 12);
        var u = new User 
        { 
            Username = request.Username, 
            PasswordHash = hash, 
            FullName = request.FullName, 
            Email = request.Email, 
            RoleId = role.Id,
            Phone = request.Phone,
            IsSystem = isFirstUser // Mark first admin as system user
        };
        db.Users.Add(u);
        await db.SaveChangesAsync();
    }

    public async Task UpdateAsync(int id, UpdateUserRequest request)
    {
        var u = await db.Users.IgnoreQueryFilters().FirstOrDefaultAsync(u => u.Id == id)
            ?? throw new KeyNotFoundException($"User {id} not found.");
        u.FullName = request.FullName; u.Email = request.Email; u.RoleId = request.RoleId; u.Phone = request.Phone;
        await db.SaveChangesAsync();
    }

    public async Task UpdateProfileAsync(int id, UpdateProfileRequest request)
    {
        var u = await db.Users.IgnoreQueryFilters().FirstOrDefaultAsync(u => u.Id == id)
            ?? throw new KeyNotFoundException($"User {id} not found.");
        u.FullName = request.FullName; u.Email = request.Email; u.Phone = request.Phone;
        await db.SaveChangesAsync();
    }

    public async Task ChangePasswordAsync(int id, ChangePasswordRequest request)
    {
        var u = await db.Users.IgnoreQueryFilters().FirstOrDefaultAsync(u => u.Id == id)
            ?? throw new KeyNotFoundException($"User {id} not found.");

        if (!BCrypt.Net.BCrypt.Verify(request.CurrentPassword, u.PasswordHash))
            throw new UnauthorizedAccessException("Current password is incorrect.");

        u.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.NewPassword, 12);
        await db.SaveChangesAsync();
    }

    public async Task DeleteAsync(int id)
    {
        if (currentUser.UserId == id)
            throw new InvalidOperationException("You cannot delete your own account.");

        var u = await db.Users.IgnoreQueryFilters().Include(u => u.Role).FirstOrDefaultAsync(u => u.Id == id)
            ?? throw new KeyNotFoundException($"User {id} not found.");

        if (u.IsSystem)
            throw new InvalidOperationException("Cannot delete the system (primary) administrator account.");

        if (u.Role.Name == "admin")
        {
            var adminCount = await db.Users.CountAsync(u => u.Role.Name == "admin" && !u.IsDeleted);
            if (adminCount <= 1)
                throw new InvalidOperationException("Cannot delete the last administrator.");
        }

        u.IsDeleted = true;
        await db.SaveChangesAsync();
    }
}
