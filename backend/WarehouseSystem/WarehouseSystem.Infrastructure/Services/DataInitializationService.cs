using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using WarehouseSystem.Application.Interfaces;
using WarehouseSystem.Domain.Entities;
using WarehouseSystem.Domain.Enums;
using WarehouseSystem.Application.DTOs;
using WarehouseSystem.Infrastructure.Data;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Configuration;
using System.Text.Json.Serialization;
using System.Globalization;
using System.Text;

namespace WarehouseSystem.Infrastructure.Services;

public partial class DataInitializationService : IDataInitializationService
{
    private readonly AppDbContext _context;
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IDocumentService _documentService;
    private readonly IConfiguration _config;
    private readonly Random _rnd = new Random(35);
    private static readonly string[] separator = new[] { "\r\n", "\r", "\n" };

    public DataInitializationService(AppDbContext context, IHttpClientFactory httpClientFactory, IDocumentService documentService, IConfiguration config)
    {
        _context = context;
        _httpClientFactory = httpClientFactory;
        _documentService = documentService;
        _config = config;
    }

    public async Task<object> LoadInitialDataAsync(int adminUserId, string? source = null)
    {
        try
        {
            if (source == "fallback")
            {
                var restoreResult = await RestoreFromBackupsAsync();
                return new { success = true, loaded = restoreResult };
            }

            var (rawProducts, actualSource, apiError) = await FetchExternalProductsAsync(source);
            var (cats, prods) = await ProcessCategoriesAndProductsAsync(rawProducts);

            var demoResult = await GenerateDemoDataAsync(adminUserId);

            return new
            {
                loaded = new
                {
                    categories = cats,
                    products = prods,
                    source = actualSource,
                    apiError = apiError,
                    demoData = demoResult
                }
            };
        }
        catch (Exception ex)
        {
            throw new Exception($"Помилка ініціалізації системи: {ex.Message}", ex);
        }
    }

    private async Task<object> RestoreFromBackupsAsync()
    {
        await ClearDatabaseAsync();

        using var transaction = await _context.Database.BeginTransactionAsync();
        try {
            await _context.Database.ExecuteSqlRawAsync("SET session_replication_role = 'replica';");

        var baseDir = Path.Combine(Directory.GetCurrentDirectory(), "..", "WarehouseSystem.Infrastructure", "Data");

        if (!Directory.Exists(baseDir))
        {
             baseDir = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "..", "..", "..", "..", "WarehouseSystem.Infrastructure", "Data");
        }

        if (!Directory.Exists(baseDir))
            throw new DirectoryNotFoundException($"Каталог резервного копіювання не знайдено. Пошук у: {baseDir}");

        List<string[]> LoadRows(string filename) {
            var path = Path.Combine(baseDir, filename);
            if (!File.Exists(path))
                throw new FileNotFoundException($"Необхідний файл резервної копії не знайдено: {filename} за шляхом {path}");
            return File.ReadAllLines(path).Skip(1).Select(line => {
                var parts = new List<string>();
                bool inQuotes = false;
                var current = new StringBuilder();
                foreach (char c in line) {
                    if (c == '"') inQuotes = !inQuotes;
                    else if (c == ',' && !inQuotes) {
                        parts.Add(current.ToString());
                        current.Clear();
                    } else current.Append(c);
                }
                parts.Add(current.ToString());
                return parts.ToArray();
            }).ToList();
        }

        var catRows = LoadRows("categories_backup.csv");
        foreach(var row in catRows) {
            await _context.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO category (id, name, description) VALUES ({int.Parse(row[0])}, {row[1]}, {row[2]})");
        }

        var userRows = LoadRows("users_backup.csv");
        foreach(var row in userRows) {
            if (row[0] == "1") continue;
            await _context.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO app_user (id, username, password, full_name, email, role_id, is_deleted, created_at, is_system, phone) VALUES ({int.Parse(row[0])}, {row[1]}, {row[2]}, {row[3]}, {row[4]}, {int.Parse(row[5])}, {row[6] == "t"}, {DateTime.Parse(row[7])}, {row[8] == "t"}, {row[9]})");
        }

        var prodRows = LoadRows("products_backup.csv");
        foreach(var row in prodRows) {
            await _context.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO product (id, name, sku, barcode, unit, unit_volume, min_stock_level, category_id, description, is_deleted) VALUES ({int.Parse(row[0])}, {row[1]}, {row[2]}, {row[3]}, {row[4]}::product_unit, {decimal.Parse(row[5], CultureInfo.InvariantCulture)}, {decimal.Parse(row[6], CultureInfo.InvariantCulture)}, {int.Parse(row[7])}, {row[8]}, {row[9] == "t"})");
        }

        var cpRows = LoadRows("counterparties_backup.csv");
        foreach(var row in cpRows) {
            await _context.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO counterparty (id, name, type, contact_person, phone, email, address, is_deleted, updated_at) VALUES ({int.Parse(row[0])}, {row[1]}, {row[2]}::counterparty_type, {row[3]}, {row[4]}, {row[5]}, {row[6]}, {row[7] == "t"}, {DateTime.Parse(row[8])})");
        }

        var whRows = LoadRows("warehouses_backup.csv");
        foreach(var row in whRows) {
            await _context.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO warehouse (id, name, address, city, manager_id, is_deleted) VALUES ({int.Parse(row[0])}, {row[1]}, {row[2]}, {row[3]}, {(string.IsNullOrEmpty(row[4]) ? (int?)null : int.Parse(row[4]))}, {row[5] == "t"})");
        }

        var cellRows = LoadRows("storage_cells_backup.csv");
        foreach(var row in cellRows) {
            await _context.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO storage_cell (id, warehouse_id, name, max_capacity) VALUES ({int.Parse(row[0])}, {int.Parse(row[1])}, {row[2]}, {decimal.Parse(row[3], CultureInfo.InvariantCulture)})");
        }

        var batchRows = LoadRows("batches_backup.csv");
        foreach(var row in batchRows) {
            await _context.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO batch (id, product_id, purchase_price, manufacture_date, expiry_date, reserved_quantity, created_at) VALUES ({int.Parse(row[0])}, {int.Parse(row[1])}, {decimal.Parse(row[2], CultureInfo.InvariantCulture)}, {(string.IsNullOrEmpty(row[3]) ? (DateTime?)null : DateTime.Parse(row[3]))}, {(string.IsNullOrEmpty(row[4]) ? (DateTime?)null : DateTime.Parse(row[4]))}, {decimal.Parse(row[5], CultureInfo.InvariantCulture)}, {DateTime.Parse(row[6])})");
        }

        var stockRows = LoadRows("stocks_backup.csv");
        foreach(var row in stockRows) {
            await _context.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO stock (batch_id, cell_id, quantity, updated_at) VALUES ({int.Parse(row[0])}, {int.Parse(row[1])}, {decimal.Parse(row[2], CultureInfo.InvariantCulture)}, {DateTime.Parse(row[3])})");
        }

        var docRows = LoadRows("documents_backup.csv");
        foreach(var row in docRows) {
            await _context.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO document (id, type, status, date_created, closed_at, warehouse_src_id, warehouse_dst_id, counterparty_id, user_id, notes) VALUES ({int.Parse(row[0])}, {row[1]}::document_type, {row[2]}::document_status, {DateTime.Parse(row[3])}, {(string.IsNullOrEmpty(row[4]) ? (DateTime?)null : DateTime.Parse(row[4]))}, {(string.IsNullOrEmpty(row[5]) ? (int?)null : int.Parse(row[5]))}, {(string.IsNullOrEmpty(row[6]) ? (int?)null : int.Parse(row[6]))}, {(string.IsNullOrEmpty(row[7]) ? (int?)null : int.Parse(row[7]))}, {int.Parse(row[8])}, {row[9]})");
        }

        var detailRows = LoadRows("details_backup.csv");
        foreach(var row in detailRows) {
            await _context.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO document_detail (id, document_id, batch_id, cell_src_id, cell_dst_id, quantity, price_per_unit) VALUES ({int.Parse(row[0])}, {int.Parse(row[1])}, {int.Parse(row[2])}, {(string.IsNullOrEmpty(row[3]) ? (int?)null : int.Parse(row[3]))}, {(string.IsNullOrEmpty(row[4]) ? (int?)null : int.Parse(row[4]))}, {decimal.Parse(row[5], CultureInfo.InvariantCulture)}, {decimal.Parse(row[6], CultureInfo.InvariantCulture)})");
        }

            var tablesToSync = new[] { "app_user", "category", "product", "counterparty", "warehouse", "storage_cell", "batch", "document", "document_detail" };
            foreach (var table in tablesToSync)
            {
                await _context.Database.ExecuteSqlRawAsync($"SELECT setval(pg_get_serial_sequence('\"{table}\"', 'id'), COALESCE(MAX(id), 1)) FROM \"{table}\"");
            }

            await transaction.CommitAsync();

            return new
            {
                success = true,
                products = prodRows.Count,
                documents = docRows.Count,
                batches = batchRows.Count
            };
        }
        catch (Exception ex)
        {
            await transaction.RollbackAsync();
            throw new Exception($"Помилка ініціалізації системи: {ex.Message}", ex);
        }
        finally
        {
            try {
                await _context.Database.ExecuteSqlRawAsync("SET session_replication_role = 'origin';");
            } catch { }
        }
    }

    public async Task<object> GenerateDemoDataAsync(int adminUserId)
    {
        int usersAdded = 0, warehousesAdded = 0, cellsAdded = 0, cpAdded = 0;
        int inboundDocs = 0, outboundDocs = 0, transferDocs = 0, writeOffDocs = 0, draftDocs = 0;
        int inventoriesAdded = 0;

        try
        {
            await ClearDynamicDataAsync();
            usersAdded = await GenerateUsersAsync();

            var adminUser = await _context.Users.FirstOrDefaultAsync(u => u.Username == "admin");
            if (adminUser == null) throw new Exception("Користувача адміністратора не знайдено після GenerateUsersAsync!");
            int actualAdminId = adminUser.Id;
            await _context.Database.ExecuteSqlRawAsync($"SET app.current_user_id = '{actualAdminId}'");

            var (w, c) = await GenerateWarehousesAndCellsAsync();
            warehousesAdded = w; cellsAdded = c;

            cpAdded = await GenerateCounterpartiesAsync();
            var allProducts = await _context.Products.ToListAsync();
            if (allProducts.Count == 0) throw new Exception("Товари не знайдено! Спочатку запустіть початкове завантаження.");

            var suppliers = await _context.Counterparties.Where(cp => cp.Type == CounterpartyType.Supplier).OrderBy(cp => cp.Id).ToListAsync();
            var customers = await _context.Counterparties.Where(cp => cp.Type == CounterpartyType.Customer).OrderBy(cp => cp.Id).ToListAsync();
            var supplierProducts = AssignProductsToSuppliers(allProducts, suppliers);
            var warehouses = await _context.Warehouses.ToListAsync();
            var allCells = await _context.StorageCells.ToListAsync();
            inboundDocs = await GenerateInboundDocumentsAsync(actualAdminId, suppliers, supplierProducts, warehouses, allCells, 40);

            outboundDocs = await GenerateOutboundDocumentsAsync(actualAdminId, customers, warehouses, 25);

            transferDocs = await GenerateTransferDocumentsAsync(actualAdminId, warehouses, allCells, 8);

            writeOffDocs = await GenerateWriteOffDocumentsAsync(actualAdminId, warehouses, 5);

            draftDocs = await GenerateDraftDocumentsAsync(actualAdminId, suppliers, supplierProducts, warehouses, allCells, 5);

            inventoriesAdded = await GenerateInventoriesAsync(actualAdminId);

            return new
            {
                generated = new
                {
                    warehouses = warehousesAdded,
                    cells = cellsAdded,
                    users = usersAdded,
                    counterparties = cpAdded,
                    inboundDocuments = inboundDocs,
                    outboundDocuments = outboundDocs,
                    transferDocuments = transferDocs,
                    writeOffDocuments = writeOffDocs,
                    draftDocuments = draftDocs,
                    inventories = inventoriesAdded
                }
            };
        }
        catch (Exception ex)
        {
            throw new Exception($"Помилка генерації демонстраційних даних: {ex.Message}", ex);
        }
    }

    public async Task<object> ClearDatabaseAsync()
    {
        try
        {
            var tables = new[] { "inventory_line", "inventory", "stock", "document_detail", "document", "log", "batch", "product", "category", "storage_cell", "warehouse", "counterparty", "refresh_token" };
            var truncateSql = $"TRUNCATE TABLE {string.Join(", ", tables)} RESTART IDENTITY CASCADE;";
            await _context.Database.ExecuteSqlRawAsync(truncateSql);

            await _context.Database.ExecuteSqlRawAsync("DELETE FROM app_user WHERE username NOT IN ('admin')");

            return new { success = true, message = "База даних очищена (ролі та користувачі збережені)" };
        }
        catch (Exception ex)
        {
            throw new Exception($"Помилка очищення бази даних: {ex.Message}", ex);
        }
    }

    private async Task ClearDynamicDataAsync()
    {
        var tables = new[] { "inventory_line", "inventory", "stock", "document_detail", "document", "log", "batch", "storage_cell", "warehouse", "counterparty", "refresh_token" };
        var truncateSql = $"TRUNCATE TABLE {string.Join(", ", tables)} RESTART IDENTITY CASCADE;";
        await _context.Database.ExecuteSqlRawAsync(truncateSql);

        await _context.Database.ExecuteSqlRawAsync("DELETE FROM app_user WHERE username NOT IN ('admin')");
    }

    public async Task<object> RunValidationQueriesAsync()
    {
        var conn = _context.Database.GetDbConnection();
        if (conn.State != System.Data.ConnectionState.Open) await conn.OpenAsync();

        using var cmd = conn.CreateCommand();

        string q1 = @"SELECT COALESCE((SELECT json_agg(row_to_json(t)) FROM (
            SELECT w.name as warehouse, c.name as cell, c.max_capacity,
                   COALESCE(SUM(s.quantity * p.unit_volume), 0) as current_volume,
                   c.max_capacity - COALESCE(SUM(s.quantity * p.unit_volume), 0) as available_volume
            FROM storage_cell c
            JOIN warehouse w ON c.warehouse_id = w.id
            LEFT JOIN stock s ON s.cell_id = c.id
            LEFT JOIN batch b ON s.batch_id = b.id
            LEFT JOIN product p ON b.product_id = p.id
            GROUP BY w.id, w.name, c.id, c.name, c.max_capacity
            HAVING COALESCE(SUM(s.quantity * p.unit_volume), 0) > c.max_capacity
        ) t), '[]'::json);";

        string q2 = @"SELECT COALESCE((SELECT json_agg(row_to_json(t)) FROM (
            SELECT 'Постачальник з вихідним документом' as violation, c.name, d.id
            FROM document d
            JOIN counterparty c ON d.counterparty_id = c.id
            WHERE d.type = 'outbound' AND c.type = 'supplier'
            UNION ALL
            SELECT 'Клієнт з вхідним документом', c.name, d.id
            FROM document d
            JOIN counterparty c ON d.counterparty_id = c.id
            WHERE d.type = 'inbound' AND c.type = 'customer'
        ) t), '[]'::json);";

        string q3 = @"SELECT COALESCE((SELECT json_agg(row_to_json(t)) FROM (
            SELECT i.id, p.name as product, b.expiry_date,
                   il.expected_qty, il.actual_qty,
                   il.actual_qty - il.expected_qty as discrepancy
            FROM inventory_line il
            JOIN inventory i ON il.inventory_id = i.id
            JOIN batch b ON il.batch_id = b.id
            JOIN product p ON b.product_id = p.id
            WHERE i.status = 'completed' AND il.actual_qty != il.expected_qty
        ) t), '[]'::json);";

        string q4 = @"SELECT COALESCE((SELECT json_agg(row_to_json(t)) FROM (
            SELECT s.batch_id, s.cell_id, s.quantity
            FROM stock s
            WHERE NOT EXISTS (
                SELECT 1 FROM document_detail dd
                JOIN document d ON dd.document_id = d.id
                WHERE dd.batch_id = s.batch_id AND d.type = 'inbound' AND d.status = 'completed'
            )
        ) t), '[]'::json);";

        async Task<object> RunQuery(string q)
        {
            cmd.CommandText = q;
            var result = await cmd.ExecuteScalarAsync();
            var json = result as string ?? "[]";
            return System.Text.Json.JsonDocument.Parse(json);
        }

        return new
        {
            capacityConstraints = await RunQuery(q1),
            sourcingRules = await RunQuery(q2),
            inventoryAnomalies = await RunQuery(q3),
            orphanedStock = await RunQuery(q4)
        };
    }

}
