using WarehouseSystem.Application.DTOs;

namespace WarehouseSystem.Application.Interfaces;

public interface IWarehouseService
{
    Task<PagedResponse<WarehouseSummary>> GetAllAsync(int page, int pageSize, string? city = null, int? managerId = null, string? occupancy = null, string? search = null);
    Task<WarehouseDetailResponse> GetByIdAsync(int id);
    Task<int> CreateAsync(WarehouseRequest request);
    Task UpdateAsync(int id, WarehouseRequest request);
    Task DeleteAsync(int id);
    Task<IEnumerable<string>> GetCitiesAsync();
    Task<IEnumerable<ManagerRef>> GetStorekeepersAsync();

    // Cell management
    Task AddCellAsync(int warehouseId, StorageCellRequest request);
    Task UpdateCellAsync(int cellId, StorageCellRequest request);
    Task DeleteCellAsync(int cellId);
}
