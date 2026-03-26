using System.Globalization;
using System.Text;
using Microsoft.EntityFrameworkCore;
using NpgsqlTypes;
using WarehouseSystem.Application.DTOs;
using WarehouseSystem.Application.Interfaces;
using WarehouseSystem.Infrastructure.Data;
using WarehouseSystem.Application.Common;

namespace WarehouseSystem.Infrastructure.Services;

public class ReportService(AppDbContext db, ICurrentUserService me) : IReportService
{
    private int[] GetWhFilter(int? requestedId)
    {
        return requestedId.HasValue ? [requestedId.Value] : [];
    }

    public async Task<PagedResponse<StockSummaryDto>> GetStockSummaryAsync(int? warehouseId, string? search = null, int? categoryId = null, string? status = null, int page = 1, int pageSize = 20)
    {
        var sql = """
            SELECT
                   ps.product_name,
                   ps.sku,
                   ps.unit::text AS unit,
                   ps.warehouse_name,
                   ps.total_quantity AS total_qty,
                   ps.min_stock_level,
                   ps.is_low_stock
            FROM v_product_stock ps
            JOIN product p ON p.id = ps.product_id
            WHERE (cardinality(@whs) = 0 OR ps.warehouse_id = ANY(@whs))
              AND (@search IS NULL OR ps.product_name ILIKE '%' || @search || '%' OR ps.sku ILIKE '%' || @search || '%')
              AND (@catId IS NULL OR p.category_id = @catId)
            """;

        // Add status filter if needed manually or just use the view's flags
        if (!string.IsNullOrEmpty(status))
        {
            if (status.Equals("Low", StringComparison.OrdinalIgnoreCase))
                sql += " AND ps.is_low_stock = TRUE";
            else if (status.Equals("OK", StringComparison.OrdinalIgnoreCase))
                sql += " AND ps.is_low_stock = FALSE";
        }

        var query = db.Database.SqlQueryRaw<StockSummaryDto>(
            sql,
            new Npgsql.NpgsqlParameter("whs", NpgsqlDbType.Array | NpgsqlDbType.Integer) { Value = GetWhFilter(warehouseId) },
            new Npgsql.NpgsqlParameter("search", NpgsqlDbType.Text) { Value = (object?)search ?? DBNull.Value },
            new Npgsql.NpgsqlParameter("catId", NpgsqlDbType.Integer) { Value = (object?)categoryId ?? DBNull.Value });

        var totalCount = await query.CountAsync();
        var items = await query.OrderBy(ps => ps.ProductName).ThenBy(ps => ps.WarehouseName)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .ToListAsync();

        return new PagedResponse<StockSummaryDto>(items, totalCount, page, pageSize);
    }

    public async Task<IEnumerable<CellUtilizationDto>> GetCellUtilizationAsync(int? warehouseId) =>
        await db.Database.SqlQueryRaw<CellUtilizationDto>(
            """
            SELECT
                   cl.cell_name      AS cell_name,
                   w.name            AS warehouse_name,
                   cl.max_capacity   AS max_capacity,
                   cl.current_load   AS current_load,
                   cl.free_capacity  AS free_capacity,
                   CASE WHEN cl.max_capacity = 0 THEN 0
                        ELSE ROUND(cl.current_load / cl.max_capacity * 100, 1) END AS utilization_pct
            FROM v_cell_load cl
            JOIN storage_cell sc ON sc.id = cl.cell_id
            JOIN warehouse w ON w.id = sc.warehouse_id
            WHERE (cardinality(@whs) = 0 OR cl.warehouse_id = ANY(@whs))
            """,
            new Npgsql.NpgsqlParameter("whs", NpgsqlDbType.Array | NpgsqlDbType.Integer) { Value = GetWhFilter(warehouseId) })
        .ToListAsync();

    public async Task<PagedResponse<DocumentHistoryDto>> GetDocumentHistoryAsync(int? warehouseId, DateTime? from, DateTime? to, int page = 1, int pageSize = 20)
    {
        var q = db.Documents.Include(d => d.User).Include(d => d.Details).AsQueryable();
        var whs = GetWhFilter(warehouseId);
        if (whs.Length > 0)
            q = q.Where(d => (d.WarehouseSrcId.HasValue && whs.Contains(d.WarehouseSrcId.Value)) || 
                             (d.WarehouseDstId.HasValue && whs.Contains(d.WarehouseDstId.Value)));
        if (from.HasValue) q = q.Where(d => d.DateCreated >= from);
        if (to.HasValue) q = q.Where(d => d.DateCreated <= to);

        var totalCount = await q.CountAsync();
        var items = await q.OrderByDescending(d => d.DateCreated)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(d => new DocumentHistoryDto(
                d.Id, d.Type.ToString().ToLower(), d.Status.ToString().ToLower(),
                d.DateCreated, d.ClosedAt, d.User.FullName,
                d.Details.Sum(dd => dd.Quantity * dd.PricePerUnit),
                d.Type == Domain.Enums.DocumentType.WriteOff && d.Notes != null && d.Notes.StartsWith("INV:")
                    ? "Списання за результатами інвентаризації" : d.Notes))
            .ToListAsync();

        return new PagedResponse<DocumentHistoryDto>(items, totalCount, page, pageSize);
    }

    public async Task<IEnumerable<InventoryDiscrepancyDto>> GetInventoryDiscrepancyAsync(int inventoryId)
    {
        var inv = await db.Inventories.FindAsync(inventoryId);
        if (inv == null) return Enumerable.Empty<InventoryDiscrepancyDto>();

        var whs = GetWhFilter(null);
        if (whs.Length > 0 && !whs.Contains(inv.WarehouseId)) return Enumerable.Empty<InventoryDiscrepancyDto>();

        return await db.InventoryLines
            .Include(il => il.Batch).ThenInclude(b => b.Product)
            .Include(il => il.Cell)
            .Where(il => il.InventoryId == inventoryId && il.Discrepancy != null && il.Discrepancy != 0)
            .Select(il => new InventoryDiscrepancyDto(
                il.Batch.Product.Name, il.Batch.Product.Sku, il.Cell.Name,
                il.ExpectedQty, il.ActualQty!.Value, il.Discrepancy!.Value))
            .ToListAsync();
    }

    public async Task<PagedResponse<LowStockDto>> GetLowStockAsync(int? warehouseId, int page = 1, int pageSize = 10)
    {
        var sql = """
            SELECT product_name, sku, unit::text AS unit, warehouse_name, total_quantity AS total_qty, min_stock_level
            FROM v_product_stock
            WHERE is_low_stock = TRUE AND (cardinality(@whs) = 0 OR warehouse_id = ANY(@whs))
            """;

        var query = db.Database.SqlQueryRaw<LowStockDto>(
            sql,
            new Npgsql.NpgsqlParameter("whs", NpgsqlDbType.Array | NpgsqlDbType.Integer) { Value = GetWhFilter(warehouseId) });

        var totalCount = await query.CountAsync();
        var items = await query.OrderBy(ps => ps.ProductName).ThenBy(ps => ps.WarehouseName)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .ToListAsync();

        return new PagedResponse<LowStockDto>(items, totalCount, page, pageSize);
    }

    public async Task<PagedResponse<ExpiringBatchDto>> GetExpiringBatchesAsync(int daysAhead, int? warehouseId = null, string? search = null, int? categoryId = null, int page = 1, int pageSize = 20)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var cutoff = today.AddDays(daysAhead);

        var q = db.Batches.AsQueryable();
        q = q.Where(b => b.ExpiryDate != null && b.ExpiryDate >= today && b.ExpiryDate <= cutoff && !b.Product.IsDeleted);

        var whs = GetWhFilter(warehouseId);
        if (whs.Length > 0)
            q = q.Where(b => b.Stocks.Any(s => whs.Contains(s.Cell.WarehouseId)));
        if (!string.IsNullOrEmpty(search))
            q = q.Where(b => EF.Functions.ILike(b.Product.Name, $"%{search}%") || EF.Functions.ILike(b.Product.Sku, $"%{search}%"));
        if (categoryId.HasValue)
            q = q.Where(b => b.Product.CategoryId == categoryId);

        var baseQuery = q.Select(b => new
        {
            b.Id,
            ProductName = b.Product.Name,
            b.Product.Sku,
            Unit = b.Product.Unit.ToString(),
            ExpiryDate = b.ExpiryDate!.Value,
            TotalQty = b.Stocks.Sum(s => s.Quantity)
        })
            .Where(x => x.TotalQty > 0);

        var totalCount = await baseQuery.CountAsync();
        var rows = await baseQuery.OrderBy(x => x.ExpiryDate)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .ToListAsync();

        var items = rows.Select(x => new ExpiringBatchDto(
            x.Id, x.ProductName, x.Sku, x.Unit, x.ExpiryDate,
            x.ExpiryDate.DayNumber - today.DayNumber, x.TotalQty));

        return new PagedResponse<ExpiringBatchDto>(items, totalCount, page, pageSize);
    }

    public async Task<IEnumerable<ExpiringBatchDto>> GetExpiredBatchesAsync()
    {
        var res = await GetExpiredBatchesReportAsync();
        return res.Items.Select(b => new ExpiringBatchDto(
            b.BatchId, b.ProductName, b.Sku, b.Unit, b.ExpiryDate, 0, b.TotalQty));
    }

    public async Task<PagedResponse<ExpiredBatchReportDto>> GetExpiredBatchesReportAsync(int? warehouseId = null, string? search = null, int? categoryId = null, int page = 1, int pageSize = 20)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        var q = db.Stocks
            .Include(s => s.Batch).ThenInclude(b => b.Product)
            .Include(s => s.Cell).ThenInclude(c => c.Warehouse)
            .Where(s => s.Batch.ExpiryDate != null && s.Batch.ExpiryDate < today && s.Quantity > 0 && !s.Batch.Product.IsDeleted);

        var whs = GetWhFilter(warehouseId);
        if (whs.Length > 0)
            q = q.Where(s => whs.Contains(s.Cell.WarehouseId));
        if (!string.IsNullOrEmpty(search))
            q = q.Where(s => EF.Functions.ILike(s.Batch.Product.Name, $"%{search}%") || EF.Functions.ILike(s.Batch.Product.Sku, $"%{search}%"));
        if (categoryId.HasValue)
            q = q.Where(s => s.Batch.Product.CategoryId == categoryId);

        var totalCount = await q.CountAsync();
        var items = await q.OrderBy(s => s.Batch.ExpiryDate)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(s => new ExpiredBatchReportDto(
                s.BatchId,
                s.Batch.Product.Name,
                s.Batch.Product.Sku,
                s.Batch.Product.Unit.ToString(),
                s.Cell.Warehouse.Name,
                s.Cell.Name,
                s.Batch.ExpiryDate!.Value,
                s.Quantity))
            .ToListAsync();

        return new PagedResponse<ExpiredBatchReportDto>(items, totalCount, page, pageSize);
    }

    // ── CSV exports — UTF-8 BOM, semicolon delimiter ─────────────────────────────

    public async Task<byte[]> ExportStockSummaryCsvAsync(int? warehouseId, string? search = null, int? categoryId = null)
    {
        var data = await GetStockSummaryAsync(warehouseId, search, categoryId, page: 1, pageSize: 1000000);
        var sb = new StringBuilder();
        sb.AppendLine("Product;SKU;Unit;Warehouse;Total Qty;Min Level;Low Stock");
        foreach (var r in data.Items)
            sb.AppendLine($"\"{Esc(r.ProductName)}\";{r.Sku};{r.Unit};\"{Esc(r.WarehouseName)}\";" +
                          $"{r.TotalQty.ToString(CultureInfo.InvariantCulture)};" +
                          $"{r.MinStockLevel.ToString(CultureInfo.InvariantCulture)};" +
                          $"{(r.IsLowStock ? "Yes" : "No")}");
        return Bom(sb.ToString());
    }

    public async Task<byte[]> ExportDocumentHistoryCsvAsync(int? warehouseId, DateTime? from, DateTime? to)
    {
        var data = await GetDocumentHistoryAsync(warehouseId, from, to, page: 1, pageSize: 1000000);
        var sb = new StringBuilder();
        sb.AppendLine("ID;Type;Status;Date Created;Closed At;Created By;Total Value;Notes");
        foreach (var r in data.Items)
            sb.AppendLine($"{r.Id};{r.Type};{r.Status};{r.DateCreated:yyyy-MM-dd HH:mm};" +
                          $"{r.ClosedAt?.ToString("yyyy-MM-dd HH:mm") ?? ""};\"{Esc(r.CreatedBy)}\";" +
                          $"{r.TotalValue.ToString(CultureInfo.InvariantCulture)};\"{Esc(r.Notes ?? "")}\"");
        return Bom(sb.ToString());
    }

    public async Task<byte[]> ExportInventoryDiscrepancyCsvAsync(int inventoryId)
    {
        var data = await GetInventoryDiscrepancyAsync(inventoryId);
        var sb = new StringBuilder();
        sb.AppendLine("Product;SKU;Cell;Expected Qty;Actual Qty;Discrepancy");
        foreach (var r in data)
            sb.AppendLine($"\"{Esc(r.ProductName)}\";{r.Sku};\"{Esc(r.CellName)}\";" +
                          $"{r.ExpectedQty.ToString(CultureInfo.InvariantCulture)};" +
                          $"{r.ActualQty.ToString(CultureInfo.InvariantCulture)};" +
                          $"{r.Discrepancy.ToString(CultureInfo.InvariantCulture)}");
        return Bom(sb.ToString());
    }

    public async Task<byte[]> ExportExpiringBatchesCsvAsync(int daysAhead, int? warehouseId = null, string? search = null, int? categoryId = null)
    {
        var data = await GetExpiringBatchesAsync(daysAhead, warehouseId, search, categoryId, page: 1, pageSize: 1000000);
        var sb = new StringBuilder();
        sb.AppendLine("Batch ID;Product;SKU;Expiry Date;Days Left;Total Qty");
        foreach (var r in data.Items)
            sb.AppendLine($"{r.BatchId};\"{Esc(r.ProductName)}\";{r.Sku};{r.ExpiryDate:yyyy-MM-dd};{r.DaysLeft};{r.TotalQty.ToString(CultureInfo.InvariantCulture)}");
        return Bom(sb.ToString());
    }

    public async Task<byte[]> ExportExpiredBatchesCsvAsync(int? warehouseId = null, string? search = null, int? categoryId = null)
    {
        var data = await GetExpiredBatchesReportAsync(warehouseId, search, categoryId, page: 1, pageSize: 1000000);
        var sb = new StringBuilder();
        sb.AppendLine("Batch ID;Product;SKU;Warehouse;Cell;Expiry Date;Quantity");
        foreach (var r in data.Items)
            sb.AppendLine($"{r.BatchId};\"{Esc(r.ProductName)}\";{r.Sku};\"{Esc(r.WarehouseName)}\";\"{Esc(r.CellName)}\";{r.ExpiryDate:yyyy-MM-dd};{r.TotalQty.ToString(CultureInfo.InvariantCulture)}");
        return Bom(sb.ToString());
    }

    private static string Esc(string s) => s.Replace("\"", "\"\"");
    private static byte[] Bom(string content) =>
        Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(content)).ToArray();
}
