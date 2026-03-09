using WarehouseSystem.Application.DTOs.Categories;
using WarehouseSystem.Application.DTOs.Common;

namespace WarehouseSystem.Application.Interfaces;

public interface ICategoryService
{
    Task<PagedResponse<CategoryResponse>> GetAllAsync(int page = 1, int pageSize = 1000, string? search = null);
    Task<CategoryResponse> GetByIdAsync(int id);
    Task<int> CreateAsync(CreateCategoryRequest request);
    Task UpdateAsync(int id, UpdateCategoryRequest request);
    Task DeleteAsync(int id);
}
