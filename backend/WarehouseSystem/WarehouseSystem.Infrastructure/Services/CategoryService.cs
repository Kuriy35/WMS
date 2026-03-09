using Microsoft.EntityFrameworkCore;
using WarehouseSystem.Application.DTOs.Categories;
using WarehouseSystem.Application.DTOs.Common;
using WarehouseSystem.Application.Interfaces;
using WarehouseSystem.Domain.Entities;
using WarehouseSystem.Infrastructure.Data;

namespace WarehouseSystem.Infrastructure.Services;

public class CategoryService(AppDbContext db) : ICategoryService
{
    public async Task<PagedResponse<CategoryResponse>> GetAllAsync(int page = 1, int pageSize = 1000, string? search = null)
    {
        var q = db.Categories.AsQueryable();

        if (!string.IsNullOrEmpty(search))
        {
            var s = search.ToLower();
            q = q.Where(c => c.Name.ToLower().Contains(s) || (c.Description != null && c.Description.ToLower().Contains(s)));
        }

        var totalCount = await q.CountAsync();
        var items = await q.OrderBy(c => c.Name)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(c => new CategoryResponse(c.Id, c.Name, c.Description, c.Products.Count(p => !p.IsDeleted)))
            .ToListAsync();

        return new PagedResponse<CategoryResponse>(items, totalCount, page, pageSize);
    }

    public async Task<CategoryResponse> GetByIdAsync(int id)
    {
        var c = await db.Categories.Where(c => c.Id == id).Select(c => new { c.Id, c.Name, c.Description, Count = c.Products.Count(p => !p.IsDeleted) }).FirstOrDefaultAsync()
            ?? throw new KeyNotFoundException($"Category {id} not found.");
        return new CategoryResponse(c.Id, c.Name, c.Description, c.Count);
    }

    public async Task<int> CreateAsync(CreateCategoryRequest request)
    {
        var c = new Category { Name = request.Name, Description = request.Description };
        db.Categories.Add(c);
        await db.SaveChangesAsync();
        return c.Id;
    }

    public async Task UpdateAsync(int id, UpdateCategoryRequest request)
    {
        var c = await db.Categories.FindAsync(id) ?? throw new KeyNotFoundException($"Category {id} not found.");
        c.Name = request.Name; c.Description = request.Description;
        await db.SaveChangesAsync();
    }

    public async Task DeleteAsync(int id)
    {
        var c = await db.Categories.FindAsync(id) ?? throw new KeyNotFoundException($"Category {id} not found.");
        db.Categories.Remove(c);
        await db.SaveChangesAsync();
    }
}
