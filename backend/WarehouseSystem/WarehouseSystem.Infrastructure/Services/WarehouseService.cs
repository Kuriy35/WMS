using Microsoft.EntityFrameworkCore;
using WarehouseSystem.Application.DTOs;
using WarehouseSystem.Application.Interfaces;
using WarehouseSystem.Domain.Entities;
using WarehouseSystem.Infrastructure.Data;
using WarehouseSystem.Application.Common;

namespace WarehouseSystem.Infrastructure.Services;

public class WarehouseService(AppDbContext db, ICurrentUserService currentUser) : IWarehouseService
{
    public async Task<PagedResponse<WarehouseSummary>> GetAllAsync(int page, int pageSize, string? city = null, int? managerId = null, string? occupancy = null, string? search = null)
    {
        var query = db.Warehouses
            .Include(w => w.Manager)
            .Include(w => w.Cells)
            .AsQueryable();

        query = query.Where(w => !w.IsDeleted);

        if (!string.IsNullOrEmpty(city))
            query = query.Where(w => w.City == city);

        if (managerId.HasValue)
            query = query.Where(w => w.ManagerId == managerId);

        if (!string.IsNullOrEmpty(search))
        {
            var s = search.ToLower();
            query = query.Where(w => w.Name.ToLower().Contains(s) || w.City.ToLower().Contains(s) || w.Address.ToLower().Contains(s));
        }

        var data = await query
            .Select(w => new
            {
                w.Id,
                w.Name,
                w.City,
                w.Address,
                TotalCapacity = w.Cells.Sum(c => (decimal?)c.MaxCapacity) ?? 0,
                ManagerId = w.Manager != null ? (int?)w.Manager.Id : null,
                ManagerName = w.Manager != null ? w.Manager.FullName : null,
                CellCount = w.Cells.Count,
                TotalLoad = db.StorageCells
                    .Where(sc => sc.WarehouseId == w.Id)
                    .SelectMany(sc => sc.Stocks)
                    .Sum(s => (decimal?)(s.Quantity * s.Batch.Product.UnitVolume)) ?? 0
            })
            .ToListAsync();

        var summaries = data.Select(x => new WarehouseSummary(
            x.Id, x.Name, x.City, x.Address, x.TotalCapacity,
            x.ManagerName,
            x.CellCount,
            x.TotalLoad,
            x.TotalCapacity > 0 ? Math.Round((x.TotalLoad / x.TotalCapacity) * 100, 1) : 0
        )).AsEnumerable();

        if (!string.IsNullOrEmpty(occupancy))
        {
            var occ = occupancy.ToLower();
            summaries = occ switch
            {
                "empty" => summaries.Where(s => s.OccupancyRate <= 10m),
                "low" => summaries.Where(s => s.OccupancyRate > 10m && s.OccupancyRate <= 40m),
                "medium" => summaries.Where(s => s.OccupancyRate > 40m && s.OccupancyRate <= 70m),
                "high" => summaries.Where(s => s.OccupancyRate > 70m && s.OccupancyRate <= 90m),
                "full" => summaries.Where(s => s.OccupancyRate > 90m),
                _ => summaries
            };
        }

        var list = summaries.OrderBy(s => s.Name).ToList();
        var totalCount = list.Count;
        var pagedItems = list.Skip((page - 1) * pageSize).Take(pageSize).ToList();

        return new PagedResponse<WarehouseSummary>(pagedItems, totalCount, page, pageSize);
    }

    public async Task<WarehouseDetailResponse> GetByIdAsync(int id)
    {
        var w = await db.Warehouses.Include(w => w.Manager).Include(w => w.Cells)
            .FirstOrDefaultAsync(w => w.Id == id) ?? throw new KeyNotFoundException($"Warehouse {id} not found.");

        var cellSummaries = w.Cells.Select(c => {
            var load = db.Stocks.Where(s => s.CellId == c.Id).Sum(s => (decimal?)s.Quantity * s.Batch.Product.UnitVolume) ?? 0;
            return new StorageCellSummary(c.Id, c.Name, c.MaxCapacity, c.WarehouseId, load, c.MaxCapacity - load);
        }).ToList();

        return new WarehouseDetailResponse(w.Id, w.Name, w.Address, w.City,
            w.Cells.Sum(c => c.MaxCapacity),
            w.Manager != null ? new ManagerRef(w.Manager.Id, w.Manager.FullName) : null,
            cellSummaries);
    }

    public async Task<int> CreateAsync(WarehouseRequest request)
    {
        if (currentUser.Role == AppConstants.Roles.Storekeeper)
            throw new ForbiddenException("Доступ заборонено: редагування складів недоступне для вашої ролі");

        var w = new Warehouse
        {
            Name = request.Name,
            Address = request.Address,
            City = request.City,
            ManagerId = request.ManagerId,
            Cells = request.Cells?.Select(c => new StorageCell { Name = c.Name, MaxCapacity = c.MaxCapacity }).ToList() ?? []
        };
        db.Warehouses.Add(w);
        await db.SaveChangesAsync();
        return w.Id;
    }

    public async Task UpdateAsync(int id, WarehouseRequest request)
    {
        if (currentUser.Role == AppConstants.Roles.Storekeeper)
            throw new ForbiddenException("Доступ заборонено: редагування складів недоступне для вашої ролі");

        var w = await db.Warehouses.FirstOrDefaultAsync(x => x.Id == id)
            ?? throw new KeyNotFoundException($"Warehouse {id} not found.");

        w.Name = request.Name; w.Address = request.Address; w.City = request.City;
        w.ManagerId = request.ManagerId;

        await db.SaveChangesAsync();
    }

    public async Task AddCellAsync(int warehouseId, StorageCellRequest request)
    {
        if (currentUser.Role == AppConstants.Roles.Storekeeper)
            throw new ForbiddenException("Доступ заборонено: редагування складів недоступне для вашої ролі");

        var cell = new StorageCell { Name = request.Name, MaxCapacity = request.MaxCapacity, WarehouseId = warehouseId };
        db.StorageCells.Add(cell);
        await db.SaveChangesAsync();
    }

    public async Task UpdateCellAsync(int cellId, StorageCellRequest request)
    {
        if (currentUser.Role == AppConstants.Roles.Storekeeper)
            throw new ForbiddenException("Доступ заборонено: редагування складів недоступне для вашої ролі");

        var cell = await db.StorageCells.FindAsync(cellId) ?? throw new KeyNotFoundException($"Cell {cellId} not found.");

        var currentLoad = await db.Stocks
            .Where(s => s.CellId == cellId)
            .SumAsync(s => (decimal?)(s.Quantity * s.Batch.Product.UnitVolume)) ?? 0;

        if (request.MaxCapacity < currentLoad)
            throw new InvalidOperationException($"Cannot reduce capacity below current load ({currentLoad} m³).");

        cell.Name = request.Name;
        cell.MaxCapacity = request.MaxCapacity;
        await db.SaveChangesAsync();
    }

    public async Task DeleteCellAsync(int cellId)
    {
        if (currentUser.Role == AppConstants.Roles.Storekeeper)
            throw new ForbiddenException("Доступ заборонено: редагування складів недоступне для вашої ролі");

        var hasStock = await db.Stocks.AnyAsync(s => s.CellId == cellId && s.Quantity > 0);
        if (hasStock)
            throw new InvalidOperationException("Cannot delete cell containing stock.");

        var cell = await db.StorageCells.FindAsync(cellId) ?? throw new KeyNotFoundException($"Cell {cellId} not found.");
        db.StorageCells.Remove(cell);
        await db.SaveChangesAsync();
    }

    public async Task DeleteAsync(int id)
    {
        if (currentUser.Role == AppConstants.Roles.Storekeeper)
            throw new ForbiddenException("Доступ заборонено: редагування складів недоступне для вашої ролі");

        var w = await db.Warehouses.FindAsync(id) ?? throw new KeyNotFoundException($"Warehouse {id} not found.");
        w.IsDeleted = true;
        await db.SaveChangesAsync();
    }

    public async Task<IEnumerable<string>> GetCitiesAsync()
    {
        return await db.Warehouses
            .Where(w => !w.IsDeleted)
            .Select(w => w.City)
            .Distinct()
            .OrderBy(c => c)
            .ToListAsync();
    }

    public async Task<IEnumerable<ManagerRef>> GetStorekeepersAsync()
    {
        return await db.Users
            .Where(u => u.Role.Name.ToLower() == "storekeeper" && !u.IsDeleted)
            .Select(u => new ManagerRef(u.Id, u.FullName))
            .ToListAsync();
    }
}
