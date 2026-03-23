using WarehouseSystem.Application.DTOs;

namespace WarehouseSystem.Application.Interfaces;

public interface ICategoryService
{
    Task<PagedResponse<CategoryResponse>> GetAllAsync(int page = 1, int pageSize = 1000, string? search = null);
    Task<CategoryResponse> GetByIdAsync(int id);
    Task<int> CreateAsync(CategoryRequest request);
    Task UpdateAsync(int id, CategoryRequest request);
    Task DeleteAsync(int id);
}
