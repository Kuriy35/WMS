using Microsoft.EntityFrameworkCore;
using WarehouseSystem.Application.DTOs;
using WarehouseSystem.Application.Interfaces;
using WarehouseSystem.Domain.Enums;
using WarehouseSystem.Infrastructure.Data;
using WarehouseSystem.Application.Common;
using Npgsql;
using NpgsqlTypes;

namespace WarehouseSystem.Infrastructure.Services;

// Must be internal (not private/nested) so EF Core reflection can instantiate it
internal class WarehouseLoadRaw
{
    public string WarehouseName { get; set; } = "";
    public decimal Utilization { get; set; }
}

public class DashboardService(AppDbContext db, IReportService reportService, ICurrentUserService me) : IDashboardService
{
    private int[] GetWhFilter(int? requestedId)
    {
        return requestedId.HasValue ? [requestedId.Value] : [];
    }

    public async Task<DashboardSummary> GetSummaryAsync(int? warehouseId)
    {
        var today = DateTime.UtcNow.Date;

        var whs = GetWhFilter(warehouseId);
        int warehouseCount, productCount, totalDocsCount;

        if (whs.Length > 0)
        {
            warehouseCount = await db.Warehouses.CountAsync(w => whs.Contains(w.Id) && !w.IsDeleted);
            productCount = await db.Stocks
                .Where(s => whs.Contains(s.Cell.WarehouseId) && s.Quantity > 0 && !s.Batch.Product.IsDeleted)
                .Select(s => s.Batch.ProductId)
                .Distinct()
                .CountAsync();
            
            var docsCount = await db.Documents
                .CountAsync(d => (d.WarehouseSrcId.HasValue && whs.Contains(d.WarehouseSrcId.Value)) || 
                                 (d.WarehouseDstId.HasValue && whs.Contains(d.WarehouseDstId.Value)));
            var invsCount = await db.Inventories
                .CountAsync(i => whs.Contains(i.WarehouseId));
            totalDocsCount = docsCount + invsCount;
        }
        else
        {
            warehouseCount = await db.Warehouses.CountAsync(w => !w.IsDeleted);
            productCount = await db.Products.CountAsync(p => !p.IsDeleted);
            totalDocsCount = await db.Documents.CountAsync() + await db.Inventories.CountAsync();
        }

        // Fetch low stock stats - consistent with the definition in ReportService
        var lowStockResult = await reportService.GetLowStockAsync(warehouseId, 1, 100);
        var lowStockItems = lowStockResult.Items.ToList();
        var lowStockCount = lowStockResult.TotalCount;

        var warehouseLoads = await db.Database.SqlQueryRaw<WarehouseLoadRaw>(
            """
            SELECT w.name AS warehouse_name,
                   CASE WHEN SUM(sc.max_capacity) = 0 THEN 0
                        ELSE ROUND(SUM(cl.current_load) / SUM(sc.max_capacity) * 100, 1) END AS utilization
            FROM warehouse w
            JOIN storage_cell sc ON sc.warehouse_id = w.id
            LEFT JOIN v_cell_load cl ON cl.cell_id = sc.id
            WHERE w.is_deleted = FALSE AND (cardinality(@whs) = 0 OR w.id = ANY(@whs))
            GROUP BY w.id, w.name
            """,
            new NpgsqlParameter("whs", NpgsqlDbType.Array | NpgsqlDbType.Integer) { Value = whs })
            .ToListAsync();

        var recentDocsQuery = db.Documents
            .Include(d => d.User)
            .AsQueryable();

        if (whs.Length > 0)
        {
            recentDocsQuery = recentDocsQuery.Where(d => (d.WarehouseSrcId.HasValue && whs.Contains(d.WarehouseSrcId.Value)) || 
                                                         (d.WarehouseDstId.HasValue && whs.Contains(d.WarehouseDstId.Value)));
        }

        var recentDocs = await recentDocsQuery
            .OrderByDescending(d => d.DateCreated)
            .Take(5)
            .Select(d => new RecentDocumentItem(d.Id, d.Type.ToString().ToLower(), d.Status.ToString().ToLower(), d.DateCreated, d.ClosedAt, d.User != null ? d.User.FullName : "System"))
            .ToListAsync();

        // Expiring Soon (30 days) and Expired reports
        var expiringResult = await reportService.GetExpiringBatchesAsync(30, warehouseId, page: 1, pageSize: 5);
        var expiredResult = await reportService.GetExpiredBatchesReportAsync(warehouseId, page: 1, pageSize: 5);

        return new DashboardSummary(
            warehouseCount,
            productCount,
            totalDocsCount,
            lowStockCount,
            expiringResult.TotalCount,
            expiredResult.TotalCount,
            warehouseLoads.Select(w => new WarehouseLoadItem(w.WarehouseName, w.Utilization)),
            recentDocs,
            lowStockItems.Take(5),
            expiringResult,
            new PagedResponse<ExpiringBatchDto>(
                expiredResult.Items.Select(b => new ExpiringBatchDto(b.BatchId, b.ProductName, b.Sku, b.Unit, b.ExpiryDate, 0, b.TotalQty)),
                expiredResult.TotalCount, 1, 5));
    }
}
