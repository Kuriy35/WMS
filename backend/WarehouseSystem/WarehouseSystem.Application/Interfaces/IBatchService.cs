using WarehouseSystem.Application.DTOs.Batches;
using WarehouseSystem.Application.DTOs.Common;

namespace WarehouseSystem.Application.Interfaces;

public interface IBatchService
{
    Task<PagedResponse<BatchDto>> GetAllAsync(int? productId, int? warehouseId, int page = 1, int pageSize = 20, string? search = null);
    Task<BatchDto> GetByIdAsync(int id);
    Task<int> CreateAsync(CreateBatchRequest request);
    Task DeleteAsync(int id);
}
