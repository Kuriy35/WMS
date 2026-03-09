using WarehouseSystem.Application.DTOs.Common;
using WarehouseSystem.Application.DTOs.Inventory;

namespace WarehouseSystem.Application.Interfaces;

public interface IInventoryService
{
    Task<PagedResponse<InventorySummary>> GetListAsync(InventoryFilter filter);
    Task<InventoryDetailResponse> GetByIdAsync(int id);
    Task<int> StartAsync(StartInventoryRequest request, int userId);
    Task CompleteAsync(int id, int userId);
    Task CancelAsync(int id, int userId);
    Task<PagedResponse<InventoryLineDto>> GetLinesAsync(int inventoryId, int page = 1, int pageSize = 50);
    Task UpdateLineAsync(int inventoryId, int lineId, decimal actualQty, int userId);
}
