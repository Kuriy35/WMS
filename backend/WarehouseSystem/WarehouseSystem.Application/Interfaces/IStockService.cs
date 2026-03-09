using WarehouseSystem.Application.DTOs.Common;
using WarehouseSystem.Application.DTOs.Stock;

namespace WarehouseSystem.Application.Interfaces;

public interface IStockService
{
    Task<PagedResponse<ProductStockDto>> GetStockAsync(int? warehouseId, int? productId, int? cellId, string? status = null, int page = 1, int pageSize = 20, string? search = null);
    Task<PagedResponse<ProductStockDto>> GetLowStockAsync(int? warehouseId, int page = 1, int pageSize = 10);
    Task<IEnumerable<CellLoadDto>> GetCellLoadsAsync(int warehouseId);
    Task<IEnumerable<CellInventoryDto>> GetCellInventoryAsync(int warehouseId, string? search = null);
}
