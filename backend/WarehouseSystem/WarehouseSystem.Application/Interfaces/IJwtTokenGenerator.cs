namespace WarehouseSystem.Application.Interfaces;

public interface IJwtTokenGenerator
{
    string Generate(int userId, string role, out DateTime expiresAt, IEnumerable<int>? warehouseIds = null);
}
