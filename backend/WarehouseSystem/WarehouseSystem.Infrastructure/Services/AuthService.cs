using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using WarehouseSystem.Application.DTOs;
using WarehouseSystem.Application.Interfaces;
using WarehouseSystem.Domain.Entities;
using WarehouseSystem.Infrastructure.Data;

namespace WarehouseSystem.Infrastructure.Services;

public class AuthService(
    AppDbContext db,
    IJwtTokenGenerator jwt,
    IConfiguration config) : IAuthService
{
    public async Task<LoginResponse> LoginAsync(LoginRequest request, string? deviceInfo)
    {
        var user = await db.Users
            .IgnoreQueryFilters()
            .Include(u => u.Role)
            .FirstOrDefaultAsync(u => u.Username == request.Username && !u.IsDeleted);

        if (user is null || request.Password != user.Password)
            throw new UnauthorizedAccessException("Невірний логін або пароль");

        var warehouseIds = await GetUserWarehouseIdsAsync(user.Id);
        var accessToken = jwt.Generate(user.Id, user.Role.Name, out var exp, warehouseIds);
        var refreshRaw = GenerateRefreshToken();
        var refreshHash = HashToken(refreshRaw);
        var refreshDays = int.Parse(config["Jwt:RefreshTokenDays"] ?? "7");

        db.RefreshTokens.Add(new RefreshToken
        {
            UserId = user.Id,
            TokenHash = refreshHash,
            ExpiresAt = DateTime.UtcNow.AddDays(refreshDays),
            DeviceInfo = deviceInfo
        });
        await db.SaveChangesAsync();

        var csrfToken = GenerateCsrfToken();
        return new LoginResponse(accessToken, refreshRaw, exp.ToString("o"), csrfToken);
    }

    public async Task<RefreshResponse> RefreshAsync(string refreshToken)
    {
        var hash = HashToken(refreshToken);
        var stored = await db.RefreshTokens
            .Include(r => r.User).ThenInclude(u => u.Role)
            .FirstOrDefaultAsync(r => r.TokenHash == hash && !r.IsRevoked);

        if (stored is null || stored.ExpiresAt < DateTime.UtcNow)
            throw new UnauthorizedAccessException("Токен оновлення недійсний або прострочений");

        if (stored.User.IsDeleted)
            throw new UnauthorizedAccessException("Обліковий запис видалено");

        // Rotate: revoke old, issue new
        stored.IsRevoked = true;
        var newRaw = GenerateRefreshToken();
        var newHash = HashToken(newRaw);
        var refreshDays = int.Parse(config["Jwt:RefreshTokenDays"] ?? "7");

        db.RefreshTokens.Add(new RefreshToken
        {
            UserId = stored.UserId,
            TokenHash = newHash,
            ExpiresAt = DateTime.UtcNow.AddDays(refreshDays),
            DeviceInfo = stored.DeviceInfo
        });

        var warehouseIds = await GetUserWarehouseIdsAsync(stored.UserId);
        var accessToken = jwt.Generate(stored.UserId, stored.User.Role.Name, out var exp, warehouseIds);
        await db.SaveChangesAsync();

        return new RefreshResponse(accessToken, newRaw, exp.ToString("o"));
    }

    public async Task LogoutAsync(string refreshToken)
    {
        var hash = HashToken(refreshToken);
        var stored = await db.RefreshTokens.FirstOrDefaultAsync(r => r.TokenHash == hash);
        if (stored is not null) { stored.IsRevoked = true; await db.SaveChangesAsync(); }
    }

    public async Task<CurrentUserResponse> GetCurrentUserAsync(int userId)
    {
        var user = await db.Users
            .IgnoreQueryFilters()
            .Include(u => u.Role)
            .FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new KeyNotFoundException("Користувача не знайдено");

        var warehouseIds = await GetUserWarehouseIdsAsync(user.Id);
        return new CurrentUserResponse(user.Id, user.Username, user.FullName, user.Email, user.Role.Name, user.IsSystem, user.Phone, warehouseIds);
    }

    private async Task<IEnumerable<int>> GetUserWarehouseIdsAsync(int userId)
    {
        return await db.Warehouses
            .Where(w => w.ManagerId == userId && !w.IsDeleted)
            .Select(w => w.Id)
            .ToListAsync();
    }

    private static string GenerateRefreshToken() =>
        Convert.ToBase64String(RandomNumberGenerator.GetBytes(64));

    private static string HashToken(string token)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(token));
        return Convert.ToHexString(bytes);
    }

    private static string GenerateCsrfToken() =>
        Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
}

