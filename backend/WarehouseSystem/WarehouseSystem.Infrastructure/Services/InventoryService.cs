using Microsoft.EntityFrameworkCore;
using Npgsql;
using NpgsqlTypes;
using System.Data;
using WarehouseSystem.Application.Common;
using WarehouseSystem.Application.DTOs;
using WarehouseSystem.Application.Interfaces;
using WarehouseSystem.Domain.Enums;
using WarehouseSystem.Infrastructure.Data;

namespace WarehouseSystem.Infrastructure.Services;

public class InventoryService(AppDbContext db, ICurrentUserService currentUser) : IInventoryService
{
    public async Task<PagedResponse<InventorySummary>> GetListAsync(InventoryFilter filter)
    {
        var q = db.Inventories.Include(i => i.Warehouse).Include(i => i.User).AsQueryable();
        
        if (filter.WarehouseId.HasValue) q = q.Where(i => i.WarehouseId == filter.WarehouseId);
        if (!string.IsNullOrEmpty(filter.Status))
        {
            var statusStr = filter.Status.Equals("in_progress", StringComparison.CurrentCultureIgnoreCase) ? "InProgress" : filter.Status;
            if (Enum.TryParse<InventoryStatus>(statusStr, true, out var st))
                q = q.Where(i => i.Status == st);
        }
        if (filter.DateFrom.HasValue) q = q.Where(i => i.DateStarted >= filter.DateFrom);
        if (filter.DateTo.HasValue) q = q.Where(i => i.DateStarted <= filter.DateTo);

        if (!string.IsNullOrEmpty(filter.Search))
        {
            var s = filter.Search.ToLower();
            q = q.Where(i => i.Warehouse.Name.ToLower().Contains(s) || i.User.FullName.ToLower().Contains(s));
        }

        var total = await q.CountAsync();

        var page = filter.Page < 1 ? 1 : filter.Page;
        var pageSize = filter.PageSize < 1 ? 20 : filter.PageSize;

        var dbItems = await q.OrderByDescending(i => i.DateStarted)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(i => new { i.Id, i.WarehouseId, WarehouseName = i.Warehouse.Name, i.DateStarted, i.DateCompleted, i.Status, UserFullName = i.User.FullName })
            .ToListAsync();

        var items = dbItems.Select(i => new InventorySummary(
                i.Id,
                i.WarehouseName,
                i.WarehouseId,
                i.DateStarted,
                i.DateCompleted,
                i.Status == InventoryStatus.InProgress ? "in_progress" : i.Status.ToString().ToLower(),
                i.UserFullName))
            .ToList();

        return new PagedResponse<InventorySummary>(items, total, page, pageSize);
    }

    public async Task<InventoryDetailResponse> GetByIdAsync(int id)
    {
        var i = await db.Inventories.Include(i => i.Warehouse).Include(i => i.User)
            .FirstOrDefaultAsync(i => i.Id == id) ?? throw new KeyNotFoundException($"Inventory {id} not found.");

        var total = await db.InventoryLines.CountAsync(il => il.InventoryId == id);
        var checkedCount = await db.InventoryLines.CountAsync(il => il.InventoryId == id && il.ActualQty != null);
        var discrepancyCount = await db.InventoryLines.CountAsync(il => il.InventoryId == id && il.ActualQty != null && il.Discrepancy != 0);

        var status = i.Status == InventoryStatus.InProgress ? "in_progress" : i.Status.ToString().ToLower();
        return new InventoryDetailResponse(i.Id, i.WarehouseId, i.Warehouse.Name, i.DateStarted, i.DateCompleted, status, i.User.FullName, i.Notes, total, checkedCount, discrepancyCount);
    }

    public async Task<int> StartAsync(StartInventoryRequest request, int userId)
    {
        if (currentUser.Role == AppConstants.Roles.Storekeeper)
        {
            var wids = currentUser.WarehouseIds ?? Enumerable.Empty<int>();
            if (!wids.Contains(request.WarehouseId))
                throw new ForbiddenException("Доступ заборонено: операція стосується іншого складу");
        }

        var cellIds = request.CellIds?.Length > 0 ? request.CellIds : null;
        var categoryIds = request.CategoryIds?.Length > 0 ? request.CategoryIds : null;
        var productIds = request.ProductIds?.Length > 0 ? request.ProductIds : null;

        using var conn = db.Database.GetDbConnection();
        if (conn.State != ConnectionState.Open) await conn.OpenAsync();

        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT sp_start_inventory(@p0::int, @p1::int, @p2::varchar, @p3::int[], @p4::int[], @p5::int[])";

        var p0 = cmd.CreateParameter(); p0.ParameterName = "p0"; p0.Value = request.WarehouseId; cmd.Parameters.Add(p0);
        var p1 = cmd.CreateParameter(); p1.ParameterName = "p1"; p1.Value = userId; cmd.Parameters.Add(p1);
        var p2 = cmd.CreateParameter(); p2.ParameterName = "p2"; p2.Value = (object?)request.Notes ?? DBNull.Value; cmd.Parameters.Add(p2);

        var p3 = new NpgsqlParameter("p3", NpgsqlDbType.Array | NpgsqlDbType.Integer) { Value = (object?)cellIds ?? DBNull.Value };
        cmd.Parameters.Add(p3);

        var p4 = new NpgsqlParameter("p4", NpgsqlDbType.Array | NpgsqlDbType.Integer) { Value = (object?)categoryIds ?? DBNull.Value };
        cmd.Parameters.Add(p4);

        var p5 = new NpgsqlParameter("p5", NpgsqlDbType.Array | NpgsqlDbType.Integer) { Value = (object?)productIds ?? DBNull.Value };
        cmd.Parameters.Add(p5);

        var scalarResult = await cmd.ExecuteScalarAsync();
        return Convert.ToInt32(scalarResult);
    }

    public async Task CompleteAsync(int id, int userId)
    {
        var inv = await db.Inventories.FirstOrDefaultAsync(i => i.Id == id)
            ?? throw new KeyNotFoundException($"Inventory {id} not found.");

        if (currentUser.Role == AppConstants.Roles.Storekeeper)
        {
            var wids = currentUser.WarehouseIds ?? Enumerable.Empty<int>();
            if (!wids.Contains(inv.WarehouseId))
                throw new ForbiddenException("Доступ заборонено: операція стосується іншого складу");
        }

        if (inv.Status != InventoryStatus.InProgress)
            throw new InvalidOperationException("Only in-progress inventories can be completed.");

        inv.Status = InventoryStatus.Completed;
        await db.SaveChangesAsync();
        // trg_complete_inventory fires — sets date_completed
        db.ChangeTracker.Clear();

        // Now adjust stock for all discrepant lines
        await db.Database.ExecuteSqlRawAsync("SELECT sp_adjust_stock_from_inventory(@p0)", id);
    }

    public async Task CancelAsync(int id, int userId)
    {
        var inv = await db.Inventories.FirstOrDefaultAsync(i => i.Id == id)
            ?? throw new KeyNotFoundException($"Inventory {id} not found.");

        if (currentUser.Role == AppConstants.Roles.Storekeeper)
        {
            var wids = currentUser.WarehouseIds ?? Enumerable.Empty<int>();
            if (!wids.Contains(inv.WarehouseId))
                throw new ForbiddenException("Доступ заборонено: операція стосується іншого складу");
        }
            
        if (inv.Status != InventoryStatus.InProgress)
            throw new InvalidOperationException("Only in-progress inventories can be cancelled.");
        inv.Status = InventoryStatus.Cancelled;
        await db.SaveChangesAsync();
    }

    public async Task<PagedResponse<InventoryLineDto>> GetLinesAsync(int inventoryId, int page = 1, int pageSize = 50)
    {
        var q = db.InventoryLines
            .Include(il => il.Batch).ThenInclude(b => b.Product)
            .Include(il => il.Cell)
            .Where(il => il.InventoryId == inventoryId);

        var total = await q.CountAsync();
        var items = await q.OrderBy(il => il.Cell.Name).ThenBy(il => il.Batch.Product.Name)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(il => new InventoryLineDto(
                il.Id, il.BatchId, il.Batch.Product.Name, il.Batch.Product.Sku,
                il.CellId, il.Cell.Name, il.ExpectedQty, il.ActualQty, il.Discrepancy))
            .ToListAsync();

        return new PagedResponse<InventoryLineDto>(items, total, page, pageSize);
    }

    public async Task UpdateLineAsync(int inventoryId, int lineId, decimal actualQty, int userId)
    {
        var inv = await db.Inventories.FirstOrDefaultAsync(i => i.Id == inventoryId)
            ?? throw new KeyNotFoundException("Inventory not found.");

        if (currentUser.Role == AppConstants.Roles.Storekeeper)
        {
            var wids = currentUser.WarehouseIds ?? Enumerable.Empty<int>();
            if (!wids.Contains(inv.WarehouseId))
                throw new ForbiddenException("Доступ заборонено: операція стосується іншого складу");
        }

        if (inv.Status != InventoryStatus.InProgress)
            throw new InvalidOperationException("Cannot update lines of a completed/cancelled inventory.");

        var line = await db.InventoryLines.FirstOrDefaultAsync(il => il.Id == lineId && il.InventoryId == inventoryId)
            ?? throw new KeyNotFoundException($"Line {lineId} not found.");

        line.ActualQty = actualQty;
        await db.SaveChangesAsync();
    }
}
