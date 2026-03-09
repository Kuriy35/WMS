using Microsoft.EntityFrameworkCore;
using NpgsqlTypes;
using WarehouseSystem.Application.DTOs.Common;
using WarehouseSystem.Application.DTOs.Stock;
using WarehouseSystem.Application.Interfaces;
using WarehouseSystem.Infrastructure.Data;

namespace WarehouseSystem.Infrastructure.Services;

public class StockService(AppDbContext db) : IStockService
{
    public async Task<PagedResponse<ProductStockDto>> GetStockAsync(int? warehouseId, int? productId, int? cellId, string? status = null, int page = 1, int pageSize = 20, string? search = null)
    {
        var sql = """
            SELECT
                   product_id,
                    product_name,
                    sku,
                    unit::text AS unit,
                    min_stock_level,
                    warehouse_id,
                    warehouse_name,
                    total_quantity AS total_qty,
                    is_low_stock,
                    is_expired
             FROM v_product_stock
            WHERE (@wh IS NULL OR warehouse_id = @wh)
              AND (@p  IS NULL OR product_id  = @p)
            """;

        if (!string.IsNullOrEmpty(search))
        {
            sql += " AND (product_name ILIKE @s OR sku ILIKE @s)";
        }

        if (!string.IsNullOrEmpty(status))
        {
            if (status.Equals("Expired", StringComparison.OrdinalIgnoreCase))
                sql += " AND is_expired = TRUE";
            else if (status.Equals("Low", StringComparison.OrdinalIgnoreCase))
                sql += " AND is_low_stock = TRUE AND is_expired = FALSE";
            else if (status.Equals("OK", StringComparison.OrdinalIgnoreCase))
                sql += " AND is_low_stock = FALSE AND is_expired = FALSE";
        }

        var whParam = new Npgsql.NpgsqlParameter("wh", NpgsqlDbType.Integer) { Value = (object?)warehouseId ?? DBNull.Value };
        var pParam = new Npgsql.NpgsqlParameter("p", NpgsqlDbType.Integer) { Value = (object?)productId ?? DBNull.Value };
        var searchParam = new Npgsql.NpgsqlParameter("s", NpgsqlDbType.Text) { Value = string.IsNullOrEmpty(search) ? DBNull.Value : $"%{search}%" };

        var query = db.Database.SqlQueryRaw<ProductStockDto>(sql, whParam, pParam, searchParam);
        
        var totalCount = await query.CountAsync();
        var items = await query.OrderBy(x => x.ProductName).ThenBy(x => x.WarehouseName)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .ToListAsync();

        return new PagedResponse<ProductStockDto>(items, totalCount, page, pageSize);
    }

    public async Task<PagedResponse<ProductStockDto>> GetLowStockAsync(int? warehouseId, int page = 1, int pageSize = 10)
    {
        var sql = """
            SELECT
                   product_id,
                   product_name,
                   sku,
                   unit::text AS unit,
                   min_stock_level,
                   warehouse_id,
                   warehouse_name,
                   total_quantity AS total_qty,
                   is_low_stock,
                   is_expired
            FROM v_product_stock
            WHERE is_low_stock = TRUE
              AND (@wh IS NULL OR warehouse_id = @wh)
            """;

        var wh = new Npgsql.NpgsqlParameter("wh", NpgsqlDbType.Integer)
        {
            Value = (object?)warehouseId ?? DBNull.Value
        };
        
        var query = db.Database.SqlQueryRaw<ProductStockDto>(sql, wh);
        var totalCount = await query.CountAsync();
        var items = await query.OrderBy(x => x.ProductName).ThenBy(x => x.WarehouseName)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .ToListAsync();

        return new PagedResponse<ProductStockDto>(items, totalCount, page, pageSize);
    }

    public async Task<IEnumerable<CellLoadDto>> GetCellLoadsAsync(int warehouseId) =>
        await db.Database
            .SqlQueryRaw<CellLoadDto>(
                "SELECT cell_id, warehouse_id, cell_name, max_capacity, current_load, free_capacity FROM v_cell_load WHERE warehouse_id = @wh",
                new Npgsql.NpgsqlParameter("wh", NpgsqlDbType.Integer) { Value = warehouseId })
            .ToListAsync();

    public async Task<IEnumerable<CellInventoryDto>> GetCellInventoryAsync(int warehouseId, string? search = null)
    {
        var cells = await GetCellLoadsAsync(warehouseId);
        var sql = "SELECT cell_id, product_id, product_name, batch_id, quantity, total_volume AS volume FROM v_cell_content WHERE cell_id IN (SELECT id FROM storage_cell WHERE warehouse_id = @wh)";
        
        if (!string.IsNullOrEmpty(search))
        {
            sql += " AND (product_name ILIKE @s OR product_id::text ILIKE @s)";
        }

        var whParam = new Npgsql.NpgsqlParameter("wh", NpgsqlDbType.Integer) { Value = warehouseId };
        var sParam = new Npgsql.NpgsqlParameter("s", NpgsqlDbType.Text) { Value = string.IsNullOrEmpty(search) ? DBNull.Value : $"%{search}%" };

        var contents = await db.Database
            .SqlQueryRaw<CellInventoryRecord>(sql, whParam, sParam)
            .ToListAsync();

        var result = cells.Select(c => new CellInventoryDto(
            c.CellId, c.CellName, c.MaxCapacity, c.CurrentLoad, c.FreeCapacity,
            contents.Where(x => x.CellId == c.CellId)
        ));

        if (!string.IsNullOrEmpty(search))
        {
            result = result.Where(c => c.Products.Any());
        }

        return result.ToList();
    }
}
