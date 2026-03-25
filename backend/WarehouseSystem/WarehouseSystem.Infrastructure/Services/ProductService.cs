using WarehouseSystem.Application.DTOs;
using WarehouseSystem.Application.Interfaces;
using WarehouseSystem.Domain.Entities;
using WarehouseSystem.Domain.Enums;
using WarehouseSystem.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using BatchDto = WarehouseSystem.Application.DTOs.BatchDto;

namespace WarehouseSystem.Infrastructure.Services;

public class ProductService(AppDbContext db) : IProductService
{
    public async Task<PagedResponse<ProductSummary>> GetAllAsync(int page, int pageSize, int? categoryId, string? search, string? status = null)
    {
        var q = db.Products.Include(p => p.Category).AsQueryable();
        if (categoryId.HasValue) q = q.Where(p => p.CategoryId == categoryId);

        if (!string.IsNullOrEmpty(search))
        {
            var s = search.ToLower();
            q = q.Where(p => p.Name.ToLower().Contains(s) || p.Sku.ToLower().Contains(s) || (p.Barcode != null && p.Barcode.ToLower().Contains(s)));
        }

        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        if (!string.IsNullOrEmpty(status))
        {
            if (status.Equals("Expired", StringComparison.OrdinalIgnoreCase))
            {
                q = q.Where(p => p.Batches.Any(b => b.ExpiryDate < today && b.Stocks.Any(s => s.Quantity > 0)));
            }
            else if (status.Equals("Low", StringComparison.OrdinalIgnoreCase))
            {
                q = q.Where(p => p.Batches.SelectMany(b => b.Stocks).Sum(s => s.Quantity) <= p.MinStockLevel
                              && !p.Batches.Any(b => b.ExpiryDate < today && b.Stocks.Any(s => s.Quantity > 0)));
            }
            else if (status.Equals("OK", StringComparison.OrdinalIgnoreCase))
            {
                q = q.Where(p => p.Batches.SelectMany(b => b.Stocks).Sum(s => s.Quantity) > p.MinStockLevel
                              && !p.Batches.Any(b => b.ExpiryDate < today && b.Stocks.Any(s => s.Quantity > 0)));
            }
        }

        var totalCount = await q.CountAsync();
        var items = await q.OrderBy(p => p.Name)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(p => new ProductSummary(
                p.Id, p.Name, p.Sku, p.Unit.ToString(), p.MinStockLevel, p.Category.Name, p.CategoryId, p.UnitVolume, p.IsDeleted,
                p.Batches.SelectMany(b => b.Stocks).Sum(s => s.Quantity) <= p.MinStockLevel,
                p.Batches.Any(b => b.ExpiryDate < today && b.Stocks.Any(s => s.Quantity > 0))
            ))
            .ToListAsync();

        return new PagedResponse<ProductSummary>(items, totalCount, page, pageSize);
    }

    public async Task<ProductDetailResponse> GetByIdAsync(int id)
    {
        var p = await db.Products.Include(p => p.Category).FirstOrDefaultAsync(p => p.Id == id)
            ?? throw new KeyNotFoundException($"Product {id} not found.");
        return Map(p);
    }

    public async Task<ProductDetailResponse?> GetByBarcodeAsync(string barcode)
    {
        var p = await db.Products.Include(p => p.Category).FirstOrDefaultAsync(p => p.Barcode == barcode);
        return p is null ? null : Map(p);
    }

    public async Task<IEnumerable<BatchDto>> GetBatchesAsync(int productId)
    {
        var batches = await db.Batches
            .Include(b => b.Product)
            .Include(b => b.Stocks)
            .Where(b => b.ProductId == productId)
            .OrderByDescending(b => b.CreatedAt)
            .ToListAsync();

        return batches.Select(b => {
             var physical = b.Stocks.Sum(s => s.Quantity);
             return new BatchDto(
                 b.Id, b.ProductId, b.Product.Name, b.PurchasePrice,
                 b.ManufactureDate, b.ExpiryDate, b.CreatedAt, physical,
                 b.ReservedQuantity, physical - b.ReservedQuantity, null, null, b.Product.Unit.ToString());
        });
    }

    public async Task<ProductFullDetail> GetFullDetailAsync(int id)
    {
        var p = await db.Products.Include(p => p.Category).FirstOrDefaultAsync(p => p.Id == id)
            ?? throw new KeyNotFoundException($"Product {id} not found.");

        var stock = await db.Stocks
            .Include(s => s.Cell).ThenInclude(c => c.Warehouse)
            .Include(s => s.Batch)
            .Where(s => s.Batch.ProductId == id && s.Quantity > 0)
            .OrderBy(s => s.Cell.Warehouse.Name)
            .Select(s => new ProductStockDistributionDto(
                s.Cell.WarehouseId, s.Cell.Warehouse.Name,
                s.CellId, s.Cell.Name,
                s.BatchId, s.Quantity, s.Batch.ExpiryDate))
            .ToListAsync();

        var batches = await GetBatchesAsync(id);

        return new ProductFullDetail(Map(p), stock, batches);
    }

    public async Task<int> CreateAsync(ProductRequest request)
    {
        var unit = Enum.Parse<ProductUnit>(request.Unit, true);
        var p = new Product
        {
            Name = request.Name,
            Sku = request.Sku,
            Barcode = request.Barcode,
            Unit = unit,
            UnitVolume = request.UnitVolume,
            MinStockLevel = request.MinStockLevel,
            CategoryId = request.CategoryId,
            Description = request.Description
        };
        db.Products.Add(p);
        await db.SaveChangesAsync();
        return p.Id;
    }

    public async Task UpdateAsync(int id, ProductRequest request)
    {
        var p = await db.Products.FindAsync(id) ?? throw new KeyNotFoundException($"Product {id} not found.");
        p.Name = request.Name; p.Sku = request.Sku; p.Barcode = request.Barcode;
        p.Unit = Enum.Parse<ProductUnit>(request.Unit, true); p.UnitVolume = request.UnitVolume;
        p.MinStockLevel = request.MinStockLevel; p.CategoryId = request.CategoryId; p.Description = request.Description;
        await db.SaveChangesAsync();
    }

    public async Task DeleteAsync(int id)
    {
        var p = await db.Products.FindAsync(id) ?? throw new KeyNotFoundException($"Product {id} not found.");
        p.IsDeleted = true;
        await db.SaveChangesAsync();
    }

    private static ProductDetailResponse Map(Product p) =>
        new(p.Id, p.Name, p.Sku, p.Barcode, p.Unit.ToString(), p.UnitVolume, p.MinStockLevel,
            new CategoryRef(p.Category.Id, p.Category.Name), p.Description);
}
