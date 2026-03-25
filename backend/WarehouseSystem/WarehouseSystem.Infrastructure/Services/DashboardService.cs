using Microsoft.EntityFrameworkCore;
using WarehouseSystem.Application.DTOs;
using WarehouseSystem.Application.Interfaces;
using WarehouseSystem.Domain.Enums;
using WarehouseSystem.Infrastructure.Data;

namespace WarehouseSystem.Infrastructure.Services;

// Must be internal (not private/nested) so EF Core reflection can instantiate it
internal class WarehouseLoadRaw
{
    public string WarehouseName { get; set; } = "";
    public decimal Utilization { get; set; }
}

public class DashboardService(AppDbContext db, IReportService reportService) : IDashboardService
{
    public async Task<DashboardSummary> GetSummaryAsync(int? warehouseId)
    {
        var today = DateTime.UtcNow.Date;

        int warehouseCount, productCount, totalDocsCount;
        if (warehouseId.HasValue)
        {
            warehouseCount = 1;
            productCount = await db.Stocks
                .Where(s => s.Cell.WarehouseId == warehouseId && s.Quantity > 0 && !s.Batch.Product.IsDeleted)
                .Select(s => s.Batch.ProductId)
                .Distinct()
                .CountAsync();
            
            var docsCount = await db.Documents
                .CountAsync(d => d.WarehouseSrcId == warehouseId || d.WarehouseDstId == warehouseId);
            var invsCount = await db.Inventories
                .CountAsync(i => i.WarehouseId == warehouseId);
            totalDocsCount = docsCount + invsCount;
        }
        else
        {
            warehouseCount = await db.Warehouses.CountAsync(); // Global filter filters !IsDeleted
            productCount = await db.Products.CountAsync();     // Global filter filters !IsDeleted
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
            WHERE w.is_deleted = FALSE
            GROUP BY w.id, w.name
            """).ToListAsync();

        var recentDocs = await db.Documents
            .Include(d => d.User)
            .OrderByDescending(d => d.DateCreated)
            .Take(5)
            .Select(d => new RecentDocumentItem(d.Id, d.Type.ToString().ToLower(), d.Status.ToString().ToLower(), d.DateCreated, d.User != null ? d.User.FullName : "System"))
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
