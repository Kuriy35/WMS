using Microsoft.EntityFrameworkCore;
using WarehouseSystem.Application.DTOs;
using WarehouseSystem.Application.Interfaces;
using WarehouseSystem.Domain.Entities;
using WarehouseSystem.Domain.Enums;
using WarehouseSystem.Infrastructure.Data;

namespace WarehouseSystem.Infrastructure.Services;

public class BatchService(AppDbContext db) : IBatchService
{
    public async Task<PagedResponse<BatchDto>> GetAllAsync(int? productId, int? warehouseId, int page = 1, int pageSize = 20, string? search = null)
    {
        if (warehouseId.HasValue)
        {
            var stockQuery = db.Stocks.AsQueryable()
                .Where(s => s.Cell.WarehouseId == warehouseId);

            if (productId.HasValue)
                stockQuery = stockQuery.Where(s => s.Batch.ProductId == productId);

            if (!string.IsNullOrEmpty(search))
            {
                var searchLower = search.ToLower();
                stockQuery = stockQuery.Where(st => st.Batch.Product.Name.ToLower().Contains(searchLower) || st.Batch.Product.Sku.ToLower().Contains(searchLower));
            }

            var projected = stockQuery.Select(s => new
            {
                s.BatchId,
                s.Batch.ProductId,
                ProductName = s.Batch.Product.Name,
                s.Batch.PurchasePrice,
                s.Batch.ManufactureDate,
                s.Batch.ExpiryDate,
                s.Batch.CreatedAt,
                Physical = s.Quantity,
                Reserved = s.Batch.ReservedQuantity,
                s.CellId,
                CellName = s.Cell.Name,
                Unit = s.Batch.Product.Unit.ToString()
            })
            .Where(x => x.Physical > 0);

            var totalCount = await projected.CountAsync();
            var data = await projected.OrderByDescending(x => x.CreatedAt)
                .Skip((page - 1) * pageSize).Take(pageSize)
                .ToListAsync();

            // We need a secondary query to get total physical stock for these batches to calc global availability
            var batchIds = data.Select(x => x.BatchId).Distinct().ToList();
            var totalPhysicalMap = await db.Stocks
                .Where(s => batchIds.Contains(s.BatchId))
                .GroupBy(s => s.BatchId)
                .Select(g => new { BatchId = g.Key, TotalPhysical = g.Sum(s => s.Quantity) })
                .ToDictionaryAsync(x => x.BatchId, x => x.TotalPhysical);

            var batchItems = data.Select(x => {
                var totalPhysical = totalPhysicalMap.GetValueOrDefault(x.BatchId, 0m);
                var globalAvailable = totalPhysical - x.Reserved;
                // available in THIS cell is limited by both physical stock in cell AND global remaining availability
                var cellAvailable = Math.Max(0, Math.Min(x.Physical, globalAvailable));
                
                return new BatchDto(
                    x.BatchId, x.ProductId, x.ProductName, x.PurchasePrice,
                    x.ManufactureDate, x.ExpiryDate, x.CreatedAt, x.Physical,
                    x.Reserved, cellAvailable, x.CellId, x.CellName, x.Unit
                );
            }).ToList();

            return new PagedResponse<BatchDto>(batchItems, totalCount, page, pageSize);
        }
        else
        {
            var q = db.Batches.AsQueryable();

            if (productId.HasValue)
                q = q.Where(b => b.ProductId == productId);

            if (!string.IsNullOrEmpty(search))
            {
                var searchLower = search.ToLower();
                q = q.Where(b => b.Product.Name.ToLower().Contains(searchLower) || b.Product.Sku.ToLower().Contains(searchLower));
            }

            // Only batches that have some stock across any warehouse
            q = q.Where(b => b.Stocks.Any(s => s.Quantity > 0));

            var totalCount = await q.CountAsync();
            var data2 = await q.OrderByDescending(b => b.CreatedAt)
                .Skip((page - 1) * pageSize).Take(pageSize)
                .Select(b => new { 
                    b.Id, b.ProductId, ProductName = b.Product.Name, 
                    b.PurchasePrice, b.ManufactureDate, b.ExpiryDate, 
                    b.CreatedAt, Unit = b.Product.Unit.ToString(),
                    Physical = b.Stocks.Sum(s => s.Quantity),
                    Reserved = b.ReservedQuantity
                })
                .ToListAsync();

            var batchItems = data2.Select(b => new BatchDto(
                b.Id, b.ProductId, b.ProductName, b.PurchasePrice,
                b.ManufactureDate, b.ExpiryDate, b.CreatedAt, b.Physical,
                b.Reserved, Math.Max(0, b.Physical - b.Reserved), null, null, b.Unit
            )).ToList();

            return new PagedResponse<BatchDto>(batchItems, totalCount, page, pageSize);
        }
    }

    public async Task<BatchDto> GetByIdAsync(int id)
    {
        var b = await db.Batches.Include(b => b.Product).Include(b => b.Stocks).FirstOrDefaultAsync(b => b.Id == id)
            ?? throw new KeyNotFoundException($"Batch {id} not found.");
        var physical = b.Stocks?.Sum(s => s.Quantity) ?? 0;
        return new BatchDto(b.Id, b.ProductId, b.Product.Name, b.PurchasePrice, b.ManufactureDate, b.ExpiryDate, b.CreatedAt, physical, b.ReservedQuantity, physical - b.ReservedQuantity, null, null, b.Product.Unit.ToString());
    }

    public async Task<int> CreateAsync(CreateBatchRequest request)
    {
        var b = new Batch { ProductId = request.ProductId, PurchasePrice = request.PurchasePrice, ManufactureDate = request.ManufactureDate, ExpiryDate = request.ExpiryDate };
        db.Batches.Add(b);
        await db.SaveChangesAsync();
        return b.Id;
    }

    public async Task DeleteAsync(int id)
    {
        var b = await db.Batches.FindAsync(id) ?? throw new KeyNotFoundException($"Batch {id} not found.");
        if (await db.Stocks.AnyAsync(s => s.BatchId == id && s.Quantity > 0))
            throw new InvalidOperationException("Cannot delete batch with existing stock.");
        db.Batches.Remove(b);
        await db.SaveChangesAsync();
    }
}
