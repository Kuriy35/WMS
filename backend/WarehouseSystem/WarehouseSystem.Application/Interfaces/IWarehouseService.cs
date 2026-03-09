using WarehouseSystem.Application.DTOs.Common;
using WarehouseSystem.Application.DTOs.Warehouses;

namespace WarehouseSystem.Application.Interfaces;

public interface IWarehouseService
{
    Task<PagedResponse<WarehouseSummary>> GetAllAsync(int page, int pageSize, string? city = null, int? managerId = null, string? occupancy = null, string? search = null);
    Task<WarehouseDetailResponse> GetByIdAsync(int id);
    Task<int> CreateAsync(CreateWarehouseRequest request);
    Task UpdateAsync(int id, UpdateWarehouseRequest request);
    Task DeleteAsync(int id);
    Task<IEnumerable<string>> GetCitiesAsync();
    Task<IEnumerable<ManagerRef>> GetStorekeepersAsync();

    // Cell management
    Task AddCellAsync(int warehouseId, CreateStorageCellRequest request);
    Task UpdateCellAsync(int cellId, UpdateStorageCellRequest request);
    Task DeleteCellAsync(int cellId);
}
