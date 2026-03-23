using WarehouseSystem.Application.DTOs;

namespace WarehouseSystem.Application.Interfaces;

public interface IProductService
{
    Task<PagedResponse<ProductSummary>> GetAllAsync(int page, int pageSize, int? categoryId, string? search, string? status = null);
    Task<ProductDetailResponse> GetByIdAsync(int id);
    Task<ProductDetailResponse?> GetByBarcodeAsync(string barcode);
    Task<IEnumerable<BatchDto>> GetBatchesAsync(int productId);
    Task<ProductFullDetail> GetFullDetailAsync(int id);
    Task<int> CreateAsync(ProductRequest request);
    Task UpdateAsync(int id, ProductRequest request);
    Task DeleteAsync(int id);
}
