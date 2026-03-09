using WarehouseSystem.Application.DTOs.Common;
using WarehouseSystem.Application.DTOs.Products;

namespace WarehouseSystem.Application.Interfaces;

public interface IProductService
{
    Task<PagedResponse<ProductSummary>> GetAllAsync(int page, int pageSize, int? categoryId, string? search, string? status = null);
    Task<ProductDetailResponse> GetByIdAsync(int id);
    Task<ProductDetailResponse?> GetByBarcodeAsync(string barcode);
    Task<IEnumerable<BatchDto>> GetBatchesAsync(int productId);
    Task<ProductFullDetail> GetFullDetailAsync(int id);
    Task<int> CreateAsync(CreateProductRequest request);
    Task UpdateAsync(int id, UpdateProductRequest request);
    Task DeleteAsync(int id);
}
