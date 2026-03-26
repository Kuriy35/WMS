using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using WarehouseSystem.Application.Interfaces;
using WarehouseSystem.Domain.Entities;
using WarehouseSystem.Domain.Enums;
using WarehouseSystem.Application.DTOs;
using WarehouseSystem.Infrastructure.Data;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Configuration;
using System.Diagnostics;
using System.Text.Json.Serialization;
using System.Globalization;
using System.Text;

namespace WarehouseSystem.Infrastructure.Services;


// SOURCE: U.S. Department of Agriculture, Agricultural Research Service. FoodData Central. fdc.nal.usda.gov.
// FALLBACK: Kaggle Grocery Dataset / Custom USDA Export
// FETCHED: ~400 products from USDA Branded Foods
// TRANSFORMATION: SKU generation, unit mapping, volume estimation
// GENERATION SEED: 35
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
            
            // For live initialization, we also generate some demo data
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
            throw new Exception($"System-Initialization-failed:-{ex.Message}", ex);
        }
    }

    private async Task<object> RestoreFromBackupsAsync()
    {
        // 1. Clear existing data
        await ClearDatabaseAsync();

        using var transaction = await _context.Database.BeginTransactionAsync();
        try {
            // 2. Disable triggers for THIS session to allow restoring exact state without double-calculations
            // Setting this inside a transaction ensures all subsequent commands use the SAME connection.
            await _context.Database.ExecuteSqlRawAsync("SET session_replication_role = 'replica';");

            // Restore using SQL COPY-like approach if possible, or manual parsing
        var baseDir = Path.Combine(Directory.GetCurrentDirectory(), "..", "WarehouseSystem.Infrastructure", "Data");
        
        if (!Directory.Exists(baseDir))
        {
             // Fallback for bin execution
             baseDir = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "..", "..", "..", "..", "WarehouseSystem.Infrastructure", "Data");
        }

        if (!Directory.Exists(baseDir))
            throw new DirectoryNotFoundException($"Backup directory not found. Searched: {baseDir}");

        // Helper to load CSV rows
        List<string[]> LoadRows(string filename) {
            var path = Path.Combine(baseDir, filename);
            if (!File.Exists(path)) 
                throw new FileNotFoundException($"Required backup file not found: {filename} at {path}");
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

        // Restore Categories
        var catRows = LoadRows("categories_backup.csv");
        foreach(var row in catRows) {
            await _context.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO category (id, name, description) VALUES ({int.Parse(row[0])}, {row[1]}, {row[2]})");
        }

        // Restore Users
        // id,username,password,full_name,email,role_id,is_deleted,created_at,is_system,phone
        var userRows = LoadRows("users_backup.csv");
        foreach(var row in userRows) {
            if (row[0] == "1") continue; // Skip already existing admin
            await _context.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO app_user (id, username, password, full_name, email, role_id, is_deleted, created_at, is_system, phone) VALUES ({int.Parse(row[0])}, {row[1]}, {row[2]}, {row[3]}, {row[4]}, {int.Parse(row[5])}, {row[6] == "t"}, {DateTime.Parse(row[7])}, {row[8] == "t"}, {row[9]})");
        }

        // Restore Products
        // id,name,sku,barcode,unit,unit_volume,min_stock_level,category_id,description,is_deleted
        var prodRows = LoadRows("products_backup.csv");
        foreach(var row in prodRows) {
            await _context.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO product (id, name, sku, barcode, unit, unit_volume, min_stock_level, category_id, description, is_deleted) VALUES ({int.Parse(row[0])}, {row[1]}, {row[2]}, {row[3]}, {row[4]}::product_unit, {decimal.Parse(row[5], CultureInfo.InvariantCulture)}, {decimal.Parse(row[6], CultureInfo.InvariantCulture)}, {int.Parse(row[7])}, {row[8]}, {row[9] == "t"})");
        }

        // Restore Counterparties
        // id,name,type,contact_person,phone,email,address,is_deleted,updated_at
        var cpRows = LoadRows("counterparties_backup.csv");
        foreach(var row in cpRows) {
            await _context.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO counterparty (id, name, type, contact_person, phone, email, address, is_deleted, updated_at) VALUES ({int.Parse(row[0])}, {row[1]}, {row[2]}::counterparty_type, {row[3]}, {row[4]}, {row[5]}, {row[6]}, {row[7] == "t"}, {DateTime.Parse(row[8])})");
        }

        // Restore Warehouses
        // id,name,address,city,manager_id,is_deleted
        var whRows = LoadRows("warehouses_backup.csv");
        foreach(var row in whRows) {
            await _context.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO warehouse (id, name, address, city, manager_id, is_deleted) VALUES ({int.Parse(row[0])}, {row[1]}, {row[2]}, {row[3]}, {(string.IsNullOrEmpty(row[4]) ? (int?)null : int.Parse(row[4]))}, {row[5] == "t"})");
        }

        // Restore Cells
        // id,warehouse_id,name,max_capacity
        var cellRows = LoadRows("storage_cells_backup.csv");
        foreach(var row in cellRows) {
            await _context.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO storage_cell (id, warehouse_id, name, max_capacity) VALUES ({int.Parse(row[0])}, {int.Parse(row[1])}, {row[2]}, {decimal.Parse(row[3], CultureInfo.InvariantCulture)})");
        }

        // Restore Batches
        // id,product_id,purchase_price,manufacture_date,expiry_date,reserved_quantity,created_at
        var batchRows = LoadRows("batches_backup.csv");
        foreach(var row in batchRows) {
            await _context.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO batch (id, product_id, purchase_price, manufacture_date, expiry_date, reserved_quantity, created_at) VALUES ({int.Parse(row[0])}, {int.Parse(row[1])}, {decimal.Parse(row[2], CultureInfo.InvariantCulture)}, {(string.IsNullOrEmpty(row[3]) ? (DateTime?)null : DateTime.Parse(row[3]))}, {(string.IsNullOrEmpty(row[4]) ? (DateTime?)null : DateTime.Parse(row[4]))}, {decimal.Parse(row[5], CultureInfo.InvariantCulture)}, {DateTime.Parse(row[6])})");
        }

        // Restore Stocks
        // batch_id,cell_id,quantity,updated_at
        var stockRows = LoadRows("stocks_backup.csv");
        foreach(var row in stockRows) {
            await _context.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO stock (batch_id, cell_id, quantity, updated_at) VALUES ({int.Parse(row[0])}, {int.Parse(row[1])}, {decimal.Parse(row[2], CultureInfo.InvariantCulture)}, {DateTime.Parse(row[3])})");
        }

        // Restore Documents
        // id,type,status,date_created,closed_at,warehouse_src_id,warehouse_dst_id,counterparty_id,user_id,notes
        var docRows = LoadRows("documents_backup.csv");
        foreach(var row in docRows) {
            await _context.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO document (id, type, status, date_created, closed_at, warehouse_src_id, warehouse_dst_id, counterparty_id, user_id, notes) VALUES ({int.Parse(row[0])}, {row[1]}::document_type, {row[2]}::document_status, {DateTime.Parse(row[3])}, {(string.IsNullOrEmpty(row[4]) ? (DateTime?)null : DateTime.Parse(row[4]))}, {(string.IsNullOrEmpty(row[5]) ? (int?)null : int.Parse(row[5]))}, {(string.IsNullOrEmpty(row[6]) ? (int?)null : int.Parse(row[6]))}, {(string.IsNullOrEmpty(row[7]) ? (int?)null : int.Parse(row[7]))}, {int.Parse(row[8])}, {row[9]})");
        }

        // Restore Details
        // id,document_id,batch_id,cell_src_id,cell_dst_id,quantity,price_per_unit
        var detailRows = LoadRows("details_backup.csv");
        foreach(var row in detailRows) {
            await _context.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO document_detail (id, document_id, batch_id, cell_src_id, cell_dst_id, quantity, price_per_unit) VALUES ({int.Parse(row[0])}, {int.Parse(row[1])}, {int.Parse(row[2])}, {(string.IsNullOrEmpty(row[3]) ? (int?)null : int.Parse(row[3]))}, {(string.IsNullOrEmpty(row[4]) ? (int?)null : int.Parse(row[4]))}, {decimal.Parse(row[5], CultureInfo.InvariantCulture)}, {decimal.Parse(row[6], CultureInfo.InvariantCulture)})");
        }

            // Sync sequences to avoid future PK violations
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
            throw new Exception($"System Initialization failed: {ex.Message}", ex);
        }
        finally
        {
            // 3. Re-enable triggers (though connection close should handle it)
            try {
                await _context.Database.ExecuteSqlRawAsync("SET session_replication_role = 'origin';");
            } catch { /* ignore if connection already closed */ }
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
            if (adminUser == null) throw new Exception("Admin user not found after GenerateUsersAsync!");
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
            throw new Exception($"Demo-Data-Generation-failed:-{ex.Message}", ex);
        }
    }

    public async Task<object> ClearDatabaseAsync()
    {
        try
        {
            // Order matters due to FKs
            var tables = new[] { "inventory_line", "inventory", "stock", "document_detail", "document", "log", "batch", "product", "category", "storage_cell", "warehouse", "counterparty", "refresh_token" };
            var truncateSql = $"TRUNCATE TABLE {string.Join(", ", tables)} RESTART IDENTITY CASCADE;";
            await _context.Database.ExecuteSqlRawAsync(truncateSql);

            // Clear non-admin users
            await _context.Database.ExecuteSqlRawAsync("DELETE FROM app_user WHERE username NOT IN ('admin')");

            return new { success = true, message = "Database cleared (Roles and Users kept)" };
        }
        catch (Exception ex)
        {
            throw new Exception($"Clear-DB-failed:-{ex.Message}", ex);
        }
    }

    private async Task ClearDynamicDataAsync()
    {
        // Order matters due to FKs
        var tables = new[] { "inventory_line", "inventory", "stock", "document_detail", "document", "log", "batch", "storage_cell", "warehouse", "counterparty", "refresh_token" };
        var truncateSql = $"TRUNCATE TABLE {string.Join(", ", tables)} RESTART IDENTITY CASCADE;";
        await _context.Database.ExecuteSqlRawAsync(truncateSql);

        // Clear non-admin users
        await _context.Database.ExecuteSqlRawAsync("DELETE FROM app_user WHERE username NOT IN ('admin')");
    }

    private async Task<(List<ExternalProduct> Products, string FinalSource, string? ApiError)> FetchExternalProductsAsync(string? source)
    {
        var products = new List<ExternalProduct>();
        string finalSource = "USDA API";
        string? apiError = null;

        if (source == "fallback")
        {
            products = LoadFallbackCsv();
            finalSource = "Локальний-CSV-файл";
        }
        else
        {
            try
            {
                var client = _httpClientFactory.CreateClient();
                client.DefaultRequestHeaders.Add("User-Agent", "WarehouseSystemCourseProject/1.0 (student@lpnu.ua)");

                int apiFetchedCount = 0;
                bool lenientMode = false;

                string apiKey = _config["USDA_API_KEY"] ?? "DEMO_KEY";

                var seenNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

                var keywords = new[] {
                    "Bacon", "Pizza", "Juice", "Cheese", "Snacks", "Pasta", "Coffee", "Bread",
                    "Yogurt", "Soup", "Cereal", "Sauce", "Vegetables", "Seafood", "Sweets", "Milk", "Tea", "Butter"
                };
                int currentMinLen = 8;
                int globalTarget = 1000;
                int perKeywordCap = 70;

                foreach (var kw in keywords)
                {
                    if (products.Count >= globalTarget) break;
                    int kwCount = 0;

                    for (int page = 1; page <= 5; page++)
                    {
                        if (products.Count >= globalTarget || kwCount >= perKeywordCap) break;

                        var encodedKw = Uri.EscapeDataString(kw);
                        var url = $"https://api.nal.usda.gov/fdc/v1/foods/search?api_key={apiKey}&query={encodedKw}&dataType=Branded&pageSize=200&pageNumber={page}&fields=description,gtinUpc,brandedFoodCategory,packageWeight";

                        HttpResponseMessage? response = null;
                        int retryCount = 0;
                        while (retryCount < 3)
                        {
                            response = await client.GetAsync(url);
                            if (response.StatusCode == (System.Net.HttpStatusCode)429)
                            {
                                await Task.Delay(2000 * (retryCount + 1));
                                retryCount++;
                                continue;
                            }
                            break;
                        }

                        if (response == null || !response.IsSuccessStatusCode)
                        {
                            break;
                        }

                        var body = await response.Content.ReadAsStringAsync();
                        var options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
                        var searchResult = JsonSerializer.Deserialize<UsdaSearchResponse>(body, options);
                        var foods = searchResult?.Foods ?? new List<UsdaProduct>();

                        if (foods.Count == 0)
                        {
                            break;
                        }

                        int pageItemsCount = 0;

                        foreach (var f in foods)
                        {
                            if (products.Count >= globalTarget || kwCount >= perKeywordCap) break;

                            var name = f.Description ?? "";

                            // PREMIUM FILTERING RULES
                            if (name.Contains(',') && name.Split(',').Any(part => part.Trim().Length <= 4 && part.Trim().All(char.IsLetterOrDigit))) continue;
                            if (!string.IsNullOrWhiteSpace(name.TrimStart()) && char.IsDigit(name.TrimStart()[0])) continue;
                            if (MyRegex().IsMatch(name)) continue;
                            if (name.Split(',').Count(p => p.Trim().Length <= 6) > 3) continue;
                            if (name.Contains("\"\"") || name.StartsWith("\"")) continue;
                            if (!lenientMode && name.Length > 120) continue;
                            if (Regex.IsMatch(name, @"\d+[X/]\d+")) continue;

                            string? sanitizedName = SanitizeDescription(f.Description!, lenientMode, currentMinLen);
                            if (sanitizedName == null || seenNames.Contains(sanitizedName)) continue;

                            seenNames.Add(sanitizedName);
                            string? rawCat = f.FoodCategory ?? f.BrandedFoodCategory;
                            string sanitizedCat = SanitizeCategory(rawCat, f.Description!);

                            // Weight Parsing: Convert LBR to KG
                            string weightStr = f.PackageWeight ?? string.Empty;
                            if (weightStr.ToUpper().Contains("LBR"))
                            {
                                var match = Regex.Match(weightStr, @"[\d\.]+");
                                if (match.Success && decimal.TryParse(match.Value, NumberStyles.Any, CultureInfo.InvariantCulture, out decimal lbr))
                                {
                                    decimal kg = lbr * 0.453m;
                                    weightStr = $"{kg:F2} kg";
                                }
                            }

                            products.Add(new ExternalProduct
                            {
                                Name = sanitizedName,
                                Category = sanitizedCat,
                                Code = f.GtinUpc ?? $"USDA-{f.FdcId}",
                                QuantityStr = weightStr
                            });
                            apiFetchedCount++;
                            kwCount++;
                            pageItemsCount++;
                        }
                    }
                }

                // Emergency Fetch if still < globalTarget
                if (products.Count < globalTarget)
                {
                    lenientMode = true;

                    var emergencyKeywords = new[] { "Food", "General", "Milk", "Drink", "Bakery", "Grocery" };
                    foreach (var kw in emergencyKeywords)
                    {
                        if (products.Count >= globalTarget) break;
                        for (int page = 1; page <= 5; page++)
                        {
                            if (products.Count >= globalTarget) break;
                            var url = $"https://api.nal.usda.gov/fdc/v1/foods/search?api_key={apiKey}&query={Uri.EscapeDataString(kw)}&dataType=Branded&pageSize=200&pageNumber={page}&fields=description,gtinUpc,brandedFoodCategory,packageWeight";
                            var response = await client.GetAsync(url);
                            if (response.IsSuccessStatusCode)
                            {
                                var body = await response.Content.ReadAsStringAsync();
                                var foods = JsonSerializer.Deserialize<UsdaSearchResponse>(body, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })?.Foods ?? new List<UsdaProduct>();
                                foreach (var f in foods)
                                {
                                    if (products.Count >= globalTarget) break;
                                    var sanitized = SanitizeDescription(f.Description!, true, 5);
                                    if (sanitized != null && !seenNames.Contains(sanitized))
                                    {
                                        seenNames.Add(sanitized);
                                        products.Add(new ExternalProduct
                                        {
                                            Name = sanitized,
                                            Category = SanitizeCategory(f.FoodCategory ?? f.BrandedFoodCategory, f.Description!),
                                            Code = f.GtinUpc ?? $"USDA-{f.FdcId}",
                                            QuantityStr = f.PackageWeight
                                        });
                                    }
                                }
                            }
                            else break;
                        }
                    }
                }
                if (apiError != null)
                {
                    products = LoadFallbackCsv();
                    finalSource = "Р›РѕРєР°Р»СЊРЅРёР№-fallback-CSV";
                }
            }
            catch (HttpRequestException httpEx)
            {
                apiError = httpEx.Message;
                products = LoadFallbackCsv();
                finalSource = "Local Fallback CSV";
            }
            catch (Exception ex)
            {
                apiError = ex.Message;
                products = LoadFallbackCsv();
                finalSource = "Local Fallback CSV (Extended)";
            }
        }

        int threshold = 1000;

        if (products.Count < threshold)
        {
            if (finalSource != "Local Fallback CSV (Extended)")
            {
                products = LoadFallbackCsv();
                finalSource = "Local Fallback CSV (Extended)";
            }

            if (products.Count > 0 && products.Count < threshold)
            {
                int originalCount = products.Count;
                int suffix = 1;
                while (products.Count < threshold)
                {
                    var template = products[products.Count % originalCount];
                    products.Add(new ExternalProduct
                    {
                        Name = $"{template.Name} Premium-{suffix}",
                        Category = template.Category,
                        Code = $"{template.Code}-{suffix}",
                        QuantityStr = template.QuantityStr
                    });
                    if (products.Count % originalCount == 0) suffix++;
                }
            }
        }


        if (products.Count < threshold)
            throw new Exception($"Data-source-failed.-API-Error:-{apiError ?? "None"}.-Fallback-loaded-{products.Count}-records,-but-we-need-at-least-{threshold}.");

        var cleanProducts = new List<ExternalProduct>();
        int finalFilterRejectCount = 0;

        foreach (var p in products)
        {
            if (string.IsNullOrWhiteSpace(p.Name) || string.IsNullOrWhiteSpace(p.Category))
            {
                finalFilterRejectCount++;
                continue;
            }

            cleanProducts.Add(p);
        }

        var result = cleanProducts.GroupBy(p => p.Name).Select(g => g.First()).Take(1000).ToList();
        return (result, finalSource, apiError);
    }

    private static List<ExternalProduct> LoadFallbackCsv()
    {
        var products = new List<ExternalProduct>();

        try
        {
            var assembly = typeof(DataInitializationService).Assembly;
            var resourceNames = assembly.GetManifestResourceNames();

            var resourceName = resourceNames.FirstOrDefault(n => n.EndsWith("fallback.csv"));

            if (string.IsNullOrEmpty(resourceName))
            {
                return products;
            }

            using var stream = assembly.GetManifestResourceStream(resourceName);
            if (stream == null)
            {
                return products;
            }

            using var reader = new StreamReader(stream);
            string content = reader.ReadToEnd();
            var lines = content.Split(separator, StringSplitOptions.None);

            // Skip header
            foreach (var line in lines.Skip(1))
            {
                if (string.IsNullOrWhiteSpace(line)) continue;

                // Proper CSV Parsing logic
                var parts = new List<string>();
                bool inQuotes = false;
                string currentPart = "";
                foreach (char c in line)
                {
                    if (c == '"') inQuotes = !inQuotes;
                    else if (c == ',' && !inQuotes)
                    {
                        parts.Add(currentPart);
                        currentPart = "";
                    }
                    else currentPart += c;
                }
                parts.Add(currentPart);

                if (parts.Count >= 4)
                {
                    products.Add(new ExternalProduct
                    {
                        Name = parts[0].Trim(),
                        Category = parts[1].Trim(),
                        Code = parts[2].Trim(),
                        QuantityStr = parts[3].Trim()
                    });
                }
            }
        }
        catch (Exception)
        {
        }

        return products;
    }

    private async Task<(int categories, int products)> ProcessCategoriesAndProductsAsync(List<ExternalProduct> externalProducts)
    {
        int categoriesAdded = 0;
        int productsAdded = 0;

        // Ensure distinct valid categories (up to 20 due to filtering)
        var catNames = externalProducts.Select(p => p.Category).Where(c => !string.IsNullOrWhiteSpace(c)).Distinct().ToList();
        var catMap = new Dictionary<string, int>();
        var skuPrefixCounters = new Dictionary<string, int>();
        var usedBarcodes = new HashSet<string>();

        foreach (var cName in catNames)
        {
            var cleanName = cName; // already sanitized in Fetch step

            var cat = await _context.Categories.FirstOrDefaultAsync(c => c.Name == cleanName);
            if (cat == null)
            {
                cat = new Category { Name = cleanName, Description = $"Automatically loaded category: {cleanName}" };
                _context.Categories.Add(cat);
                await _context.SaveChangesAsync();
                categoriesAdded++;
            }
            catMap[cName] = cat.Id;
        }

        // Create mapping for unit/volume
        foreach (var exp in externalProducts)
        {
            if (!catMap.TryGetValue(exp.Category, out int catId)) continue;

            // Barcode Cleanup & Integrity
            var rawBarcode = exp.Code ?? "";
            var cleanBarcode = System.Text.RegularExpressions.Regex.Replace(rawBarcode, @"[^\d]", "");

            // Fallback: Generate unique random EAN-13 starting with 999
            if (string.IsNullOrWhiteSpace(cleanBarcode))
            {
                do
                {
                    cleanBarcode = "999" + _rnd.NextInt64(1000000000, 9999999999).ToString();
                } while (usedBarcodes.Contains(cleanBarcode));
            }

            usedBarcodes.Add(cleanBarcode);

            // Name is already sanitized and truncated in Fetch stage
            var rawName = exp.Name;
            if (await _context.Products.AnyAsync(p => p.Name == rawName)) continue;

            var skuPrefix = exp.Category.Length >= 3 ? exp.Category.Substring(0, 3).ToUpper() : "GEN";

            // Sequential counter to avoid collisions even across matching prefixes
            if (!skuPrefixCounters.ContainsKey(skuPrefix)) skuPrefixCounters[skuPrefix] = 1;
            var sku = $"{skuPrefix}-{skuPrefixCounters[skuPrefix]:D5}";
            skuPrefixCounters[skuPrefix]++;

            ProductUnit pUnit = MapUnit(exp.QuantityStr ?? "", exp.Category);

            decimal unitVol = (decimal)(_rnd.Next(1, 200) / 1000.0); // 0.001 to 0.200

            var prod = new Product
            {
                CategoryId = catId,
                Name = rawName,
                Sku = sku,
                Barcode = cleanBarcode,
                Unit = pUnit,
                UnitVolume = unitVol,
                MinStockLevel = _rnd.Next(5, 50)
            };

            _context.Products.Add(prod);
            productsAdded++;
        }

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateException dbEx)
        {
            var inner = dbEx.InnerException?.Message ?? dbEx.Message;
            throw new Exception($"Product-Save-Failed:-{inner}", dbEx);
        }

        return (categoriesAdded, productsAdded);
    }

    private async Task<int> GenerateCounterpartiesAsync()
    {
        int added = 0;
        var existingSuppliers = await _context.Counterparties.CountAsync(c => c.Type == CounterpartyType.Supplier);
        var existingCustomers = await _context.Counterparties.CountAsync(c => c.Type == CounterpartyType.Customer);

        if (existingSuppliers >= 30 && existingCustomers >= 20) return 0;

        var names = new[] { "Оболонь", "Рошен", "Світоч", "Чумак", "Сандора", "Галичина", "Яготинське", "Корона", "Рудь", "Ласунка", "Моршинська", "Миргородська", "Біла Лінія", "Ферма", "Добряна", "Глобино", "М'ясна Гільдія", "Вінницька птахофабрика", "Наша Ряба", "Верес", "Торчин", "Щедро", "Оліс", "Хуторок", "Жменька", "Козуб", "Roshen", "Карпатська Джерельна", "АВК", "Конті" };

        // Add missing suppliers up to 30
        for (int i = existingSuppliers; i < 30; i++)
        {
            var baseName = names[_rnd.Next(names.Length)];
            _context.Counterparties.Add(new Counterparty
            {
                Type = CounterpartyType.Supplier,
                Name = $"ТОВ «{baseName} {Guid.NewGuid().ToString().Substring(0, 4)}»",
                ContactPerson = $"Іван Іваненко {i}",
                Phone = $"+38050{_rnd.Next(1000000, 9999999)}",
                Email = $"supplier{i}@example.ua",
                Address = $"Київ, вул. Промислова {i}"
            });
            added++;
        }

        // Add missing customers up to 20
        for (int i = existingCustomers; i < 20; i++)
        {
            var baseName = names[_rnd.Next(names.Length)];
            _context.Counterparties.Add(new Counterparty
            {
                Type = CounterpartyType.Customer,
                Name = $"ФОП «{baseName} {Guid.NewGuid().ToString().Substring(0, 4)}»",
                ContactPerson = $"Петро Петренко {i}",
                Phone = $"+38067{_rnd.Next(1000000, 9999999)}",
                Email = $"customer{i}@example.ua",
                Address = $"Львів, вул. Торгова {i}"
            });
            added++;
        }

        await _context.SaveChangesAsync();
        return added;
    }

    private class ExternalProduct
    {
        public string Name { get; set; } = default!;
        public string Category { get; set; } = default!;
        public string? Code { get; set; }
        public string? QuantityStr { get; set; }
    }

    private class UsdaSearchResponse
    {
        [JsonPropertyName("foods")]
        public List<UsdaProduct> Foods { get; set; } = new();
    }

    private class UsdaProduct
    {
        [JsonPropertyName("fdcId")]
        public long FdcId { get; set; }

        [JsonPropertyName("description")]
        public string? Description { get; set; }

        [JsonPropertyName("foodCategory")]
        public string? FoodCategory { get; set; }

        [JsonPropertyName("brandedFoodCategory")]
        public string? BrandedFoodCategory { get; set; }

        [JsonPropertyName("gtinUpc")]
        public string? GtinUpc { get; set; }

        [JsonPropertyName("packageWeight")]
        public string? PackageWeight { get; set; }

        [JsonIgnore]
        [JsonPropertyName("foodNutrients")]
        public object? FoodNutrients { get; set; }
    }

    private static string? SanitizeDescription(string desc, bool lenient = false, int minLen = 10)
    {
        if (string.IsNullOrWhiteSpace(desc)) return null;

        var original = desc.Trim('"', ' ');
        var s = original;

        // Step 1: Skip filters (Happening in FetchExternalProductsAsync)

        // Step 2: Clean trailing repeated phrase
        var parts = s.Split(',');
        if (parts.Length >= 2)
        {
            var lastPart = parts[^1].Trim().ToLower();
            var rest = string.Join(",", parts[..^1]).ToLower();
            if (rest.Contains(lastPart) && lastPart.Length > 4)
                s = string.Join(",", parts[..^1]).Trim();
        }

        // Step 3: Clean #N suffix pattern
        s = Regex.Replace(s, @",?\s*#\d+$", "").Trim();

        // Step 4: Clean apostrophe mismatch cleanup
        s = Regex.Replace(s, @"'\s", " ").Trim();
        s = Regex.Replace(s, @"\s'", " ").Trim();

        // Step 5: Final cleaning pipeline
        // Surgical Noise Removal - Strip leading quotes, hashes, numbers, dots, etc.
        s = Regex.Replace(s, @"^['""#!*+\s\d\.-]+", "").Trim();

        // Ensure name starts with a letter
        if (s.Length > 0 && !char.IsLetter(s[0])) return null;

        // Collapse spaces
        s = Regex.Replace(s, @"\s+", " ").Trim();

        // Parentheses & Brackets cleanup
        s = Regex.Replace(s, @"\(\)|\[\]", "");
        s = s.Replace("(", "").Replace(")", "").Replace("[", "").Replace("]", "").Trim();

        // Abbreviation Expansion & Wholesale Debris (LBR, LBS, OZ, NT, Z, GF, HRI)
        var dict = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase) {
            {"BACN", "Bacon"}, {"SAUS", "Sausage"}, {"PK", "Pork"},
            {"CHOP", "Chops"}, {"PTY", "Patty"}, {"SLCD", "Sliced"}, {"SMKD", "Smoked"},
            {"LBR", ""}, {"LBS", ""}, {"OZ", ""}, {"NT", ""}, {"Z", ""}, {"GF", ""}, {"HRI", ""}
        };
        foreach (var kv in dict)
        {
            s = Regex.Replace(s, $@"\b{kv.Key}\b", kv.Value, RegexOptions.IgnoreCase);
        }

        // Handle recipe truncation & Title Case
        s = Regex.Replace(s, @"\s+", " ").Trim();
        if (s.Contains(',') || s.Contains(';') || s.Contains('.'))
        {
            var separators = new[] { ',', ';', '.' };
            var p = s.Split(separators, StringSplitOptions.RemoveEmptyEntries).Select(x => x.Trim()).ToList();
            if (p.Count > 1)
            {
                if (p[1].Contains(p[0], StringComparison.OrdinalIgnoreCase) || p[0].Contains(p[1], StringComparison.OrdinalIgnoreCase))
                {
                    s = p[0];
                }
                else if (!lenient && s.Length > 60)
                {
                    s = p[0];
                }
            }
        }

        s = CultureInfo.CurrentCulture.TextInfo.ToTitleCase(s.ToLower());

        // Revert safety
        if (s.Length < 5 && !s.Equals("Milk", StringComparison.OrdinalIgnoreCase) && original.Length >= 5)
        {
            s = original.Length > 120 ? string.Concat(original.AsSpan(0, 117), "...") : original;
        }

        s = s.Trim('!', '#', '*', '+', '(', ')', '"', ' ', ',', '.', '-');
        if (s.Length < minLen) return null;

        if (s.Length > 150) s = string.Concat(s.AsSpan(0, 147), "...");

        return s;
    }

    private static string SanitizeCategory(string? category, string description)
    {
        var s = category ?? string.Empty;
        if (!string.IsNullOrWhiteSpace(s))
        {
            s = s.Split('/', '-')[0].Trim();
        }

        if (string.IsNullOrWhiteSpace(s))
        {
            var d = description.ToLower();
            if (d.Contains("soda") || d.Contains("drink")) s = "Beverages";
            else if (d.Contains("meat") || d.Contains("beef") || d.Contains("pork")) s = "Meat";
            else if (d.Contains("chip") || d.Contains("snack")) s = "Snacks";
            else s = "Imported-USDA-Products";
        }

        return s.Length > 150 ? string.Concat(s.AsSpan(0, 147), "...") : s;
    }

    private static ProductUnit MapUnit(string packageWeight, string category)
    {
        if (string.IsNullOrEmpty(packageWeight))
            return ProductUnit.Pcs;

        var w = packageWeight.ToLower();
        var c = (category ?? "").ToLower();

        if (w.Contains("ml") || w.Contains(" l") ||
            w.EndsWith("l") || c.Contains("beverage") ||
            c.Contains("drink") || c.Contains("juice") ||
            c.Contains("water") || c.Contains("milk") ||
            c.Contains("oil") || c.Contains("sauce"))
            return ProductUnit.L;

        if (w.Contains("kg") || w.Contains(" g") ||
            w.EndsWith("g") || c.Contains("meat") ||
            c.Contains("cheese") || c.Contains("coffee") ||
            c.Contains("sugar") || c.Contains("flour"))
            return ProductUnit.Kg;

        if (w.Contains("pack") || w.Contains("box") ||
            w.Contains("set") || w.Contains("ct") ||
            c.Contains("snack") || c.Contains("chip") ||
            c.Contains("cookie") || c.Contains("cracker"))
            return ProductUnit.Pack;

        return ProductUnit.Pcs;
    }

    private async Task<(int warehouses, int cells)> GenerateWarehousesAndCellsAsync()
    {
        int wCount = 0;
        int cCount = 0;

        var locs = new[] { "Головний Склад Львів", "Другий Склад Львів", "Київський Центральний", "Східний Київ", "Порт Одеса" };
        var zones = new[] { "A", "B", "C" };

        var storekeepers = await _context.Users.Include(u => u.Role).Where(u => u.Role.Name == "storekeeper").ToListAsync();
        int skIdx = 0;

        foreach (var l in locs)
        {
            var w = new Warehouse { Name = l, Address = l, City = l.Split(' ')[0], IsDeleted = false };

            // Link storekeepers to first 3 warehouses
            if (skIdx < storekeepers.Count)
            {
                w.ManagerId = storekeepers[skIdx].Id;
                skIdx++;
            }

            _context.Warehouses.Add(w);
            await _context.SaveChangesAsync();
            wCount++;

            int numCells = _rnd.Next(15, 25);
            var seenCellNames = new HashSet<string>();
            for (int i = 0; i < numCells; i++)
            {
                string cellName;
                do {
                    var z = zones[_rnd.Next(zones.Length)];
                    cellName = $"{z}-{_rnd.Next(1, 15):D2}-{_rnd.Next(1, 15):D2}";
                } while (seenCellNames.Contains(cellName));
                
                seenCellNames.Add(cellName);
                _context.StorageCells.Add(new StorageCell
                {
                    WarehouseId = w.Id,
                    Name = cellName,
                    MaxCapacity = (decimal)(_rnd.NextDouble() * 15.0 + 5.0) // 5.0 to 20.0 (more realistic for larger warehouses)
                });
                cCount++;
            }
            await _context.SaveChangesAsync();
        }
        return (wCount, cCount);
    }

    private async Task<int> GenerateUsersAsync()
    {
        int added = 0;
        var roleNames = new[] { "admin", "accountant", "storekeeper" };
        var roleMap = new Dictionary<string, int>();

        foreach (var rName in roleNames)
        {
            var role = await _context.Roles.FirstOrDefaultAsync(r => r.Name == rName);
            if (role == null)
            {
                role = new Role { Name = rName };
                _context.Roles.Add(role);
                await _context.SaveChangesAsync();
            }
            roleMap[rName] = role.Id;
        }

        var usersToCreate = new List<User>
        {
            new User { Username = "admin", Password = "admin123", FullName = "Юрій Курій", Email = "admin@example.ua", RoleId = roleMap["admin"] },
            new User { Username = "admin2", Password = "admin123", FullName = "Вікторія Головна", Email = "admin2@example.ua", RoleId = roleMap["admin"] },
            new User { Username = "acc1", Password = "acc123", FullName = "Олена Бухгалтер", Email = "acc1@example.ua", RoleId = roleMap["accountant"] },
            new User { Username = "acc2", Password = "acc123", FullName = "Михайло Рахуба", Email = "acc2@example.ua", RoleId = roleMap["accountant"] },
            new User { Username = "acc3", Password = "acc123", FullName = "Наталія Облік", Email = "acc3@example.ua", RoleId = roleMap["accountant"] },
            new User { Username = "store1", Password = "store123", FullName = "Андрій Склад", Email = "store1@example.ua", RoleId = roleMap["storekeeper"] },
            new User { Username = "store2", Password = "store123", FullName = "Іван Комір", Email = "store2@example.ua", RoleId = roleMap["storekeeper"] },
            new User { Username = "store3", Password = "store123", FullName = "Сергій Завсклад", Email = "store3@example.ua", RoleId = roleMap["storekeeper"] }
        };

        var existingUsernames = await _context.Users.Select(u => u.Username).ToListAsync();

        foreach (var u in usersToCreate)
        {
            var existing = await _context.Users.FirstOrDefaultAsync(x => x.Username == u.Username);
            if (existing == null)
            {
                _context.Users.Add(u);
                added++;
            }
            else
            {
                // Reset existing users to demo defaults
                existing.Password = u.Password;
                existing.FullName = u.FullName;
                existing.Email = u.Email;
                existing.RoleId = u.RoleId;
                existing.IsDeleted = false;
            }
        }

        await _context.SaveChangesAsync();
        return added;
    }

    // в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
    // CONSISTENT DATA GENERATION METHODS (Phase 2)
    // All methods reference only entities that exist in the database.
    // в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ

    /// <summary>
    /// Rule 1: Assign products to suppliers via round-robin (seed=42 for reproducibility).
    /// In-memory only вЂ” no schema change.
    /// </summary>
    private Dictionary<int, List<Product>> AssignProductsToSuppliers(List<Product> products, List<Counterparty> suppliers)
    {
        var result = new Dictionary<int, List<Product>>();
        foreach (var s in suppliers)
            result[s.Id] = new List<Product>();

        // Shuffle products with seed for reproducibility
        var shuffled = products.OrderBy(_ => _rnd.Next()).ToList();
        for (int i = 0; i < shuffled.Count; i++)
        {
            var supplier = suppliers[i % suppliers.Count];
            result[supplier.Id].Add(shuffled[i]);
        }

        return result;
    }

    /// <summary>
    /// Rule 2+4+3: Generate inbound documents. Each creates batches (via DocumentService) 
    /// and stock (via trg_update_stock trigger on completion).
    /// </summary>
    private async Task<int> GenerateInboundDocumentsAsync(
        int adminUserId, List<Counterparty> suppliers,
        Dictionary<int, List<Product>> supplierProducts,
        List<Warehouse> warehouses, List<StorageCell> allCells, int count)
    {
        int docsAdded = 0;

        // Track pending volume per cell to avoid overloading
        var cellUsedVolume = new Dictionary<int, decimal>();
        foreach (var cell in allCells)
        {
            var currentStocks = await _context.Stocks
                .Include(s => s.Batch).ThenInclude(b => b.Product)
                .Where(s => s.CellId == cell.Id).ToListAsync();
            cellUsedVolume[cell.Id] = currentStocks.Sum(s => s.Quantity * s.Batch.Product.UnitVolume);
        }

        for (int i = 0; i < count; i++)
        {
            var supplier = suppliers[_rnd.Next(suppliers.Count)];
            var productsForSupplier = supplierProducts[supplier.Id];
            if (productsForSupplier.Count == 0) continue;

            var wDst = warehouses[_rnd.Next(warehouses.Count)];
            var warehouseCells = allCells.Where(c => c.WarehouseId == wDst.Id).ToList();
            if (warehouseCells.Count == 0) continue;

            var date = DateTime.UtcNow.AddDays(-_rnd.Next(1, 90));
            var validDetails = new List<InboundDetailRequest>();

            int linesCount = _rnd.Next(2, 7);
            for (int j = 0; j < linesCount; j++)
            {
                var product = productsForSupplier[_rnd.Next(productsForSupplier.Count)];
                int qty = _rnd.Next(5, 50);
                decimal price = product.CategoryId > 10 ? _rnd.Next(50, 500) : _rnd.Next(10, 100);
                decimal volNeeded = qty * product.UnitVolume;

                // Expiry distribution: 15% EXPIRED, 20% critical (1-30d), 30% near-term (30-90d), 35% normal
                int chance = _rnd.Next(100);
                int expDays = chance < 15 ? -_rnd.Next(1, 30) : (chance < 35 ? _rnd.Next(1, 30) : (chance < 65 ? _rnd.Next(30, 90) : _rnd.Next(90, 730)));

                // Find cell in destination warehouse with capacity
                StorageCell? targetCell = null;
                foreach (var c in warehouseCells.OrderBy(_ => _rnd.Next()))
                {
                    decimal used = cellUsedVolume.GetValueOrDefault(c.Id, 0m);
                    if (used + volNeeded <= c.MaxCapacity * 0.85m)
                    {
                        targetCell = c;
                        break;
                    }
                }

                if (targetCell == null) continue;

                cellUsedVolume[targetCell.Id] = cellUsedVolume.GetValueOrDefault(targetCell.Id, 0m) + volNeeded;

                validDetails.Add(new InboundDetailRequest(
                    product.Id,
                    price,
                    DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-_rnd.Next(30, 180))),
                    DateOnly.FromDateTime(DateTime.UtcNow.AddDays(expDays)),
                    targetCell.Id,
                    qty
                ));
            }

            if (validDetails.Count == 0) continue;

            var docReq = new CreateDocumentRequest(
                Type: "inbound",
                WarehouseSrcId: null,
                WarehouseDstId: wDst.Id,
                CounterpartyId: supplier.Id,
                Notes: $"Auto-generated inbound {Guid.NewGuid().ToString()[..4]}",
                Details: new List<CreateDetailRequest>(),
                InboundDetails: validDetails
            );

            try
            {
                var docId = await _documentService.CreateAsync(docReq, adminUserId);
                await _context.Database.ExecuteSqlRawAsync(
                    $"UPDATE document SET date_created = {{0}} WHERE id = {{1}}", date, docId);
                await _documentService.CompleteAsync(docId, adminUserId);
                docsAdded++;
            }
            catch (Exception)
            {
            }
            _context.ChangeTracker.Clear();
        }

        return docsAdded;
    }

    /// <summary>
    /// Rule 5: Outbound documents вЂ” check stock before each document.
    /// </summary>
    private async Task<int> GenerateOutboundDocumentsAsync(
        int adminUserId, List<Counterparty> customers,
        List<Warehouse> warehouses, int count)
    {
        int docsAdded = 0;

        for (int i = 0; i < count; i++)
        {
            // Query current stock with quantity > 5
            var stocks = await _context.Stocks
                .Include(s => s.Cell)
                .Include(s => s.Batch)
                .Where(s => s.Quantity > 5)
                .ToListAsync();
            if (stocks.Count == 0) break;

            var customer = customers[_rnd.Next(customers.Count)];

            // Group stocks by warehouse and pick one warehouse
            var stocksByWarehouse = stocks.GroupBy(s => s.Cell.WarehouseId).ToList();
            var warehouseGroup = stocksByWarehouse[_rnd.Next(stocksByWarehouse.Count)];
            int warehouseId = warehouseGroup.Key;
            var warehouseStocks = warehouseGroup.ToList();

            var date = DateTime.UtcNow.AddDays(-_rnd.Next(1, 45));
            var details = new List<CreateDetailRequest>();
            int linesCount = Math.Min(_rnd.Next(2, 6), warehouseStocks.Count);
            var selectedStocks = warehouseStocks.OrderBy(_ => _rnd.Next()).Take(linesCount).ToList();

            bool skipDoc = false;
            foreach (var s in selectedStocks)
            {
                // Re-check current stock to avoid race conditions
                var currentStock = await _context.Stocks
                    .FirstOrDefaultAsync(st => st.BatchId == s.BatchId && st.CellId == s.CellId);
                if (currentStock == null || currentStock.Quantity < 2) { skipDoc = true; break; }

                int qty = _rnd.Next(1, Math.Max(2, (int)Math.Min(currentStock.Quantity, 10)));
                if (qty > currentStock.Quantity) qty = (int)currentStock.Quantity;
                if (qty <= 0) { skipDoc = true; break; }

                details.Add(new CreateDetailRequest(
                    s.BatchId, s.CellId, null, qty, s.Batch.PurchasePrice * 1.3m
                ));
            }

            if (skipDoc || details.Count == 0) continue;

            var docReq = new CreateDocumentRequest(
                "outbound", warehouseId, null, customer.Id,
                $"Auto-generated outbound {Guid.NewGuid().ToString()[..4]}",
                details, null
            );

            try
            {
                var docId = await _documentService.CreateAsync(docReq, adminUserId);
                await _context.Database.ExecuteSqlRawAsync(
                    $"UPDATE document SET date_created = {{0}} WHERE id = {{1}}", date, docId);
                await _documentService.CompleteAsync(docId, adminUserId);
                docsAdded++;
            }
            catch (Exception)
            {
            }
            _context.ChangeTracker.Clear();
        }

        return docsAdded;
    }

    /// <summary>
    /// Rule 6: Transfer documents вЂ” warehouse_src != warehouse_dst, cells match warehouses.
    /// </summary>
    private async Task<int> GenerateTransferDocumentsAsync(
        int adminUserId, List<Warehouse> warehouses,
        List<StorageCell> allCells, int count)
    {
        int docsAdded = 0;

        for (int i = 0; i < count; i++)
        {
            var stocks = await _context.Stocks
                .Include(s => s.Cell)
                .Include(s => s.Batch).ThenInclude(b => b.Product)
                .Where(s => s.Quantity > 5)
                .ToListAsync();
            if (stocks.Count == 0) break;

            // Pick a random stock entry to determine source warehouse
            var selectedStocks = stocks.OrderBy(_ => _rnd.Next()).Take(_rnd.Next(2, 5)).ToList();
            var firstStock = selectedStocks.First();
            int srcWarehouseId = firstStock.Cell.WarehouseId;

            // Pick a different destination warehouse
            var dstWarehouse = warehouses.Where(w => w.Id != srcWarehouseId).OrderBy(_ => _rnd.Next()).FirstOrDefault();
            if (dstWarehouse == null) continue;

            var dstCells = allCells.Where(c => c.WarehouseId == dstWarehouse.Id).ToList();
            if (dstCells.Count == 0) continue;

            var date = DateTime.UtcNow.AddDays(-_rnd.Next(1, 45));
            var details = new List<CreateDetailRequest>();
            var pendingDstVolumes = new Dictionary<int, decimal>();
            bool skipDoc = false;

            foreach (var s in selectedStocks)
            {
                // Ensure source stock is from source warehouse
                if (s.Cell.WarehouseId != srcWarehouseId) continue;

                var currentStock = await _context.Stocks
                    .FirstOrDefaultAsync(st => st.BatchId == s.BatchId && st.CellId == s.CellId);
                if (currentStock == null || currentStock.Quantity < 2) { skipDoc = true; break; }

                int qty = _rnd.Next(1, Math.Max(2, (int)currentStock.Quantity / 2));
                if (qty > currentStock.Quantity) qty = (int)currentStock.Quantity;
                if (qty <= 0) { skipDoc = true; break; }

                decimal volNeeded = qty * s.Batch.Product.UnitVolume;

                // Find destination cell with capacity
                StorageCell? cDst = null;
                foreach (var c in dstCells.OrderBy(_ => _rnd.Next()))
                {
                    var existingStocksInCell = await _context.Stocks
                        .Include(st => st.Batch).ThenInclude(b => b.Product)
                        .Where(st => st.CellId == c.Id).ToListAsync();
                    decimal currentVol = existingStocksInCell.Sum(st => st.Quantity * st.Batch.Product.UnitVolume);
                    decimal pendingVol = pendingDstVolumes.GetValueOrDefault(c.Id, 0m);

                    if (currentVol + pendingVol + volNeeded <= c.MaxCapacity * 0.85m)
                    {
                        cDst = c;
                        break;
                    }
                }

                if (cDst == null) continue;

                pendingDstVolumes[cDst.Id] = pendingDstVolumes.GetValueOrDefault(cDst.Id, 0m) + volNeeded;
                details.Add(new CreateDetailRequest(s.BatchId, s.CellId, cDst.Id, qty, s.Batch.PurchasePrice));
            }

            if (skipDoc || details.Count == 0) continue;

            var docReq = new CreateDocumentRequest(
                "transfer", srcWarehouseId, dstWarehouse.Id, null,
                $"Auto-generated transfer {Guid.NewGuid().ToString()[..4]}",
                details, null
            );

            try
            {
                var docId = await _documentService.CreateAsync(docReq, adminUserId);
                await _context.Database.ExecuteSqlRawAsync(
                    $"UPDATE document SET date_created = {{0}} WHERE id = {{1}}", date, docId);
                await _documentService.CompleteAsync(docId, adminUserId);
                docsAdded++;
            }
            catch (Exception)
            {
            }
            _context.ChangeTracker.Clear();
        }

        return docsAdded;
    }

    /// <summary>
    /// Rule 7: Write-off documents with structured reason codes.
    /// 2x EXP (nearest expiry), 1x DMG, 1x INV, 1x DEF.
    /// </summary>
    private async Task<int> GenerateWriteOffDocumentsAsync(
        int adminUserId, List<Warehouse> warehouses, int count)
    {
        int docsAdded = 0;

        var writeOffSpecs = new[]
        {
            ("EXP: Прострочення", true),
            ("EXP: Прострочення", true),
            ("DMG: Пошкодження", false),
            ("INV: Інвентаризація", false),
            ("DEF: Брак", false)
        };

        foreach (var (reason, useNearestExpiry) in writeOffSpecs.Take(count))
        {
            List<Stock> stockCandidates;

            if (useNearestExpiry)
            {
                // For EXP: pick batches with nearest expiry dates
                stockCandidates = await _context.Stocks
                    .Include(s => s.Cell)
                    .Include(s => s.Batch)
                    .Where(s => s.Quantity > 2 && s.Batch.ExpiryDate != null)
                    .OrderBy(s => s.Batch.ExpiryDate)
                    .Take(10)
                    .ToListAsync();
            }
            else
            {
                stockCandidates = await _context.Stocks
                    .Include(s => s.Cell)
                    .Include(s => s.Batch)
                    .Where(s => s.Quantity > 2)
                    .OrderBy(_ => EF.Functions.Random())
                    .Take(10)
                    .ToListAsync();
            }

            if (stockCandidates.Count == 0) continue;

            // Group by warehouse, pick one
            var byWarehouse = stockCandidates.GroupBy(s => s.Cell.WarehouseId).First();
            int warehouseId = byWarehouse.Key;
            var selectedStocks = byWarehouse.Take(_rnd.Next(2, 5)).ToList();

            var date = DateTime.UtcNow.AddDays(-_rnd.Next(1, 15));
            var details = new List<CreateDetailRequest>();
            bool skipDoc = false;

            foreach (var s in selectedStocks)
            {
                var currentStock = await _context.Stocks
                    .FirstOrDefaultAsync(st => st.BatchId == s.BatchId && st.CellId == s.CellId);
                if (currentStock == null || currentStock.Quantity < 1) { skipDoc = true; break; }

                int qty = _rnd.Next(1, Math.Max(2, (int)currentStock.Quantity / 4));
                if (qty > currentStock.Quantity) qty = (int)currentStock.Quantity;
                if (qty <= 0) { skipDoc = true; break; }

                details.Add(new CreateDetailRequest(s.BatchId, s.CellId, null, qty, s.Batch.PurchasePrice));
            }

            if (skipDoc || details.Count == 0) continue;

            var docReq = new CreateDocumentRequest(
                "write_off", warehouseId, null, null,
                reason, details, null
            );

            try
            {
                var docId = await _documentService.CreateAsync(docReq, adminUserId);
                await _context.Database.ExecuteSqlRawAsync(
                    $"UPDATE document SET date_created = {{0}} WHERE id = {{1}}", date, docId);
                await _documentService.CompleteAsync(docId, adminUserId);
                docsAdded++;
            }
            catch (Exception)
            {
            }
            _context.ChangeTracker.Clear();
        }

        return docsAdded;
    }

    /// <summary>
    /// Generate draft inbound documents (not completed).
    /// </summary>
    private async Task<int> GenerateDraftDocumentsAsync(
        int adminUserId, List<Counterparty> suppliers,
        Dictionary<int, List<Product>> supplierProducts,
        List<Warehouse> warehouses, List<StorageCell> allCells, int count)
    {
        int docsAdded = 0;

        for (int i = 0; i < count; i++)
        {
            var supplier = suppliers[_rnd.Next(suppliers.Count)];
            var productsForSupplier = supplierProducts[supplier.Id];
            if (productsForSupplier.Count == 0) continue;

            var wDst = warehouses[_rnd.Next(warehouses.Count)];
            var warehouseCells = allCells.Where(c => c.WarehouseId == wDst.Id).ToList();
            if (warehouseCells.Count == 0) continue;

            var product = productsForSupplier[_rnd.Next(productsForSupplier.Count)];
            var cell = warehouseCells[_rnd.Next(warehouseCells.Count)];

            var draftReq = new CreateDocumentRequest(
                "inbound", null, wDst.Id, supplier.Id,
                $"Draft inbound {Guid.NewGuid().ToString()[..4]}",
                new List<CreateDetailRequest>(),
                new List<InboundDetailRequest>
                {
                    new InboundDetailRequest(product.Id, 100, null, null, cell.Id, 10)
                }
            );

            try
            {
                await _documentService.CreateAsync(draftReq, adminUserId);
                docsAdded++;
            }
            catch (Exception)
            {
            }
        }

        return docsAdded;
    }

    /// <summary>
    /// Rule 8: Inventories вЂ” completed ones have realistic discrepancies (В±5-15% on 20% of lines),
    /// in_progress ones have actual_qty = 0.
    /// </summary>
    private async Task<int> GenerateInventoriesAsync(int adminUserId)
    {
        int invAdded = 0;
        var warehouses = await _context.Warehouses.ToListAsync();
        if (warehouses.Count < 2) return 0;

        // 2 completed inventories
        for (int i = 0; i < 2; i++)
        {
            var w = warehouses[i % warehouses.Count];
            var inv = new Inventory
            {
                WarehouseId = w.Id,
                DateStarted = DateTime.UtcNow.AddDays(-10 - i),
                DateCompleted = DateTime.UtcNow.AddDays(-9 - i),
                Status = InventoryStatus.Completed,
                UserId = adminUserId,
                Notes = "Auto-generated completed inventory"
            };
            _context.Inventories.Add(inv);
            await _context.SaveChangesAsync();

            // Get ALL stock in this warehouse (not just Take(15))
            var warehouseStocks = await _context.Stocks
                .Include(s => s.Cell)
                .Where(s => s.Cell.WarehouseId == w.Id && s.Quantity > 0)
                .ToListAsync();

            foreach (var s in warehouseStocks)
            {
                var actualQty = s.Quantity;
                int r = _rnd.Next(100);
                if (r < 20) // 20% of lines have discrepancies
                {
                    // В±5-15% discrepancy
                    decimal discPct = (decimal)(_rnd.NextDouble() * 0.10 + 0.05); // 5% to 15%
                    if (_rnd.Next(2) == 0)
                        actualQty = Math.Max(0, s.Quantity - Math.Round(s.Quantity * discPct, 3));
                    else
                        actualQty = s.Quantity + Math.Round(s.Quantity * discPct, 3);
                }
                // 80% exact match

                _context.InventoryLines.Add(new InventoryLine
                {
                    InventoryId = inv.Id,
                    BatchId = s.BatchId,
                    CellId = s.CellId,
                    ExpectedQty = s.Quantity,
                    ActualQty = actualQty
                });
            }
            await _context.SaveChangesAsync();
            invAdded++;
        }

        // 1 in_progress inventory
        {
            var w = warehouses[2 % warehouses.Count];
            var inv = new Inventory
            {
                WarehouseId = w.Id,
                DateStarted = DateTime.UtcNow.AddDays(-1),
                Status = InventoryStatus.InProgress,
                UserId = adminUserId,
                Notes = "Auto-generated active inventory"
            };
            _context.Inventories.Add(inv);
            await _context.SaveChangesAsync();

            var warehouseStocks = await _context.Stocks
                .Include(s => s.Cell)
                .Where(s => s.Cell.WarehouseId == w.Id && s.Quantity > 0)
                .ToListAsync();

            foreach (var s in warehouseStocks)
            {
                _context.InventoryLines.Add(new InventoryLine
                {
                    InventoryId = inv.Id,
                    BatchId = s.BatchId,
                    CellId = s.CellId,
                    ExpectedQty = s.Quantity
                    // actual_qty left null (not yet counted)
                });
            }
            await _context.SaveChangesAsync();
            invAdded++;
        }

        return invAdded;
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
            SELECT 'Supplier with Outbound' as violation, c.name, d.id
            FROM document d
            JOIN counterparty c ON d.counterparty_id = c.id
            WHERE d.type = 'outbound' AND c.type = 'supplier'
            UNION ALL
            SELECT 'Customer with Inbound', c.name, d.id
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

    [GeneratedRegex(@"^\d+[\s/]")]
    private static partial Regex MyRegex();
}

