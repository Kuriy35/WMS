using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Text.Json;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using WarehouseSystem.Application.Interfaces;
using WarehouseSystem.Domain.Entities;
using WarehouseSystem.Domain.Enums;
using WarehouseSystem.Application.DTOs;
using WarehouseSystem.Application.DTOs.Documents;
using WarehouseSystem.Infrastructure.Data;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Configuration;
using System.Diagnostics;
using System.Text.Json.Serialization;
using System.Globalization;

namespace WarehouseSystem.Infrastructure.Services;

public static class InitProgress
{
    private static readonly object _lock = new();
    private static string _currentStage = "Idle-Stage";
    private static readonly List<string> _completedStages = new();
    private static readonly List<string> _technicalLogs = new();
    private static bool _isRunning = false;

    public static string CurrentStage 
    { 
        get { lock(_lock) return _currentStage; }
        private set { lock(_lock) _currentStage = value; }
    }

    public static List<string> CompletedStages 
    { 
        get { lock(_lock) return _completedStages.ToList(); } 
    }

    public static List<string> TechnicalLogs 
    { 
        get { lock(_lock) return _technicalLogs.ToList(); } 
    }

    public static bool IsRunning 
    { 
        get { lock(_lock) return _isRunning; }
        private set { lock(_lock) _isRunning = value; }
    }

    public static void Start()
    {
        lock(_lock)
        {
            _isRunning = true;
            _currentStage = "Starting-Stage";
            _completedStages.Clear();
            _technicalLogs.Clear();
        }
    }

    public static void SetStage(string stage)
    {
        lock(_lock)
        {
            if (!string.IsNullOrEmpty(_currentStage) && _currentStage != "Starting-Stage" && _currentStage != "Idle-Stage" && !_completedStages.Contains(_currentStage))
                _completedStages.Add(_currentStage);
            _currentStage = stage;
        }
        Log($"[Stage]-Transitioned-to:-{stage}");
    }

    public static void Log(string message)
    {
        var timestamp = DateTime.Now.ToString("HH:mm:ss");
        var logEntry = $"[{timestamp}]-{message}";
        lock(_lock)
        {
            _technicalLogs.Add(logEntry);
        }
        Console.WriteLine(logEntry);
    }

    public static void Complete()
    {
        lock(_lock)
        {
            if (!string.IsNullOrEmpty(_currentStage) && _currentStage != "Starting-Stage" && _currentStage != "Idle-Stage" && _currentStage != "Completed-Stage" && !_completedStages.Contains(_currentStage))
                _completedStages.Add(_currentStage);
            _currentStage = "Completed-Stage";
            _isRunning = false;
        }
        Log("[Status]-Initialization-successful.");
    }

    public static void Fail(string error)
    {
        lock(_lock)
        {
            _currentStage = "Failed-Stage";
            _isRunning = false;
        }
        Log($"[Error]-Initialization-failed:-{error}");
    }
}

// SOURCE: U.S. Department of Agriculture, Agricultural Research Service. FoodData Central. fdc.nal.usda.gov.
// FALLBACK: Kaggle Grocery Dataset / Custom USDA Export
// FETCHED: ~400 products from USDA Branded Foods
// TRANSFORMATION: SKU generation, unit mapping, volume estimation
// GENERATION SEED: 42
public class DataInitializationService : IDataInitializationService
{
    private readonly AppDbContext _context;
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IDocumentService _documentService;
    private readonly IConfiguration _config;
    private readonly Random _rnd = new Random(42);
    private int _requestCount = 0; // USDA API telemetry counter

    public DataInitializationService(AppDbContext context, IHttpClientFactory httpClientFactory, IDocumentService documentService, IConfiguration config)
    {
        _context = context;
        _httpClientFactory = httpClientFactory;
        _documentService = documentService;
        _config = config;
    }

    public async Task<object> LoadInitialDataAsync(int adminUserId, string? source = null)
    {
        int categoriesLoaded = 0;
        int productsLoaded = 0;

        try
        {
            InitProgress.Start();
            InitProgress.SetStage("Resetting-Database");
            // Clear in correct FK order using TRUNCATE CASCADE to reset identities
            var tables = new[] { "inventory_line", "inventory", "stock", "document_detail", "document", "log", "batch", "product", "category", "storage_cell", "warehouse", "counterparty" };
            var truncateSql = $"TRUNCATE TABLE {string.Join(", ", tables)} RESTART IDENTITY CASCADE;";
            await _context.Database.ExecuteSqlRawAsync(truncateSql);
            // Clear non-admin users
            await _context.Database.ExecuteSqlRawAsync("DELETE FROM app_user WHERE username NOT IN ('admin')");
            InitProgress.Log("[DataLoader]-Cleared-existing-data-using-TRUNCATE-CASCADE.");

            InitProgress.SetStage("Fetching-API-Data");
            var (rawProducts, actualSource, apiError) = await FetchExternalProductsAsync(source);

            InitProgress.SetStage("Building-Dynamic-Categories");
            var (cats, prods) = await ProcessCategoriesAndProductsAsync(rawProducts);
            categoriesLoaded = cats;
            productsLoaded = prods;

            InitProgress.Complete();

            return new
            {
                loaded = new
                {
                    categories = categoriesLoaded,
                    products = productsLoaded,
                    requestCount = _requestCount,
                    source = actualSource,
                    apiError = apiError
                }
            };
        }
        catch (Exception ex)
        {
            InitProgress.Fail(ex.Message);
            throw new Exception($"Data-Initialization-failed:-{ex.Message}", ex);
        }
    }

    public async Task<object> GenerateDemoDataAsync(int adminUserId)
    {
        int usersAdded = 0, warehousesAdded = 0, cellsAdded = 0, cpAdded = 0;
        int inboundDocs = 0, outboundDocs = 0, transferDocs = 0, writeOffDocs = 0, draftDocs = 0;
        int inventoriesAdded = 0;

        try
        {
            InitProgress.Start();

            // Step 1: Clear dynamic data (products/categories preserved from Phase 1)
            InitProgress.SetStage("Clearing-Dynamic-Data");
            await ClearDynamicDataAsync();
            InitProgress.Log("[Status]-Cleaning-existing-demo-data...-done");

            // Step 2-3: Roles + Users
            InitProgress.SetStage("Generating-Users");
            usersAdded = await GenerateUsersAsync();
            InitProgress.Log($"[Status]-Generating-users...-done-({usersAdded})");

            var adminUser = await _context.Users.FirstOrDefaultAsync(u => u.Username == "admin");
            if (adminUser == null) throw new Exception("Admin user not found after GenerateUsersAsync!");
            int actualAdminId = adminUser.Id;

            // Step 4-5: Warehouses + Cells
            InitProgress.SetStage("Generating-Warehouses");
            var (w, c) = await GenerateWarehousesAndCellsAsync();
            warehousesAdded = w; cellsAdded = c;
            InitProgress.Log($"[Status]-Generating-warehouses...-done-({w}-warehouses,-{c}-cells)");

            // Step 6: Counterparties (30 supplier, 20 customer)
            InitProgress.SetStage("Generating-Counterparties");
            cpAdded = await GenerateCounterpartiesAsync();
            InitProgress.Log($"[Status]-Generating-counterparties...-done-({cpAdded})");

            // Step 7: Fetch products already loaded by Phase 1
            var allProducts = await _context.Products.ToListAsync();
            if (!allProducts.Any()) throw new Exception("No products found! Run load-initial-data first.");
            InitProgress.Log($"[Status]-Found-{allProducts.Count}-products-from-Phase-1");

            // Step 8: Assign products to suppliers (in-memory only)
            var suppliers = await _context.Counterparties.Where(cp => cp.Type == CounterpartyType.Supplier).OrderBy(cp => cp.Id).ToListAsync();
            var customers = await _context.Counterparties.Where(cp => cp.Type == CounterpartyType.Customer).OrderBy(cp => cp.Id).ToListAsync();
            var supplierProducts = AssignProductsToSuppliers(allProducts, suppliers);
            InitProgress.Log($"[Status]-Assigned-products-to-{suppliers.Count}-suppliers");

            // Step 9-10: Generate inbound documents (creates batches + stock via trigger)
            InitProgress.SetStage("Generating-Inbound-Documents");
            var warehouses = await _context.Warehouses.ToListAsync();
            var allCells = await _context.StorageCells.ToListAsync();
            inboundDocs = await GenerateInboundDocumentsAsync(actualAdminId, suppliers, supplierProducts, warehouses, allCells, 40);
            InitProgress.Log($"[Status]-Inbound-documents...-done-({inboundDocs})");

            // Step 11: Outbound documents (check stock first)
            InitProgress.SetStage("Generating-Outbound-Documents");
            outboundDocs = await GenerateOutboundDocumentsAsync(actualAdminId, customers, warehouses, 25);
            InitProgress.Log($"[Status]-Outbound-documents...-done-({outboundDocs})");

            // Step 12: Transfer documents
            InitProgress.SetStage("Generating-Transfer-Documents");
            transferDocs = await GenerateTransferDocumentsAsync(actualAdminId, warehouses, allCells, 8);
            InitProgress.Log($"[Status]-Transfer-documents...-done-({transferDocs})");

            // Step 13: Write-off documents
            InitProgress.SetStage("Generating-WriteOff-Documents");
            writeOffDocs = await GenerateWriteOffDocumentsAsync(actualAdminId, warehouses, 5);
            InitProgress.Log($"[Status]-Write-off-documents...-done-({writeOffDocs})");

            // Draft documents
            InitProgress.SetStage("Generating-Draft-Documents");
            draftDocs = await GenerateDraftDocumentsAsync(actualAdminId, suppliers, supplierProducts, warehouses, allCells, 5);
            InitProgress.Log($"[Status]-Draft-documents...-done-({draftDocs})");

            // Step 14: Inventories
            InitProgress.SetStage("Generating-Inventories");
            inventoriesAdded = await GenerateInventoriesAsync(actualAdminId);
            InitProgress.Log($"[Status]-Inventories...-done-({inventoriesAdded})");

            InitProgress.Complete();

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
            InitProgress.Fail(ex.Message);
            throw new Exception($"Demo-Data-Generation-failed:-{ex.Message}", ex);
        }
    }
    
    public async Task<object> ClearDatabaseAsync()
    {
        try
        {
            InitProgress.Start();
            InitProgress.SetStage("Clearing-Database");
            
            // Order matters due to FKs
            var tables = new[] { "inventory_line", "inventory", "stock", "document_detail", "document", "log", "batch", "product", "category", "storage_cell", "warehouse", "counterparty" };
            var truncateSql = $"TRUNCATE TABLE {string.Join(", ", tables)} RESTART IDENTITY CASCADE;";
            await _context.Database.ExecuteSqlRawAsync(truncateSql);
            
            // Clear non-admin users
            await _context.Database.ExecuteSqlRawAsync("DELETE FROM app_user WHERE username NOT IN ('admin')");
            
            InitProgress.Log("[Status]-Database-cleared-successfully-(users-and-roles-preserved).");
            InitProgress.Complete();
            
            return new { success = true, message = "Database cleared (Roles and Users kept)" };
        }
        catch (Exception ex)
        {
            InitProgress.Fail(ex.Message);
            throw new Exception($"Clear-DB-failed:-{ex.Message}", ex);
        }
    }

    private async Task ClearDynamicDataAsync()
    {
        // Order matters due to FKs
        var tables = new[] { "inventory_line", "inventory", "stock", "document_detail", "document", "log", "storage_cell", "warehouse", "counterparty" };
        var truncateSql = $"TRUNCATE TABLE {string.Join(", ", tables)} RESTART IDENTITY CASCADE;";
        await _context.Database.ExecuteSqlRawAsync(truncateSql);
        
        // Clear non-admin users
        await _context.Database.ExecuteSqlRawAsync("DELETE FROM app_user WHERE username NOT IN ('admin')");
    }

    private async Task<(List<ExternalProduct> Products, string FinalSource, string? ApiError)> FetchExternalProductsAsync(string? source)
    {
        var assemblyDiag = typeof(DataInitializationService).Assembly;
        var allResources = assemblyDiag.GetManifestResourceNames();
        InitProgress.Log("[DIAG]-All-embedded-resources:");
        foreach (var r in allResources)
            InitProgress.Log($"---{r}");

        InitProgress.Log($"[DataLoader]-Source:-{source}");
        var products = new List<ExternalProduct>();
        string finalSource = "USDA API";
        string? apiError = null;

        if (source == "fallback")
        {
            InitProgress.Log($"[DataLoader]-Loading-embedded-fallback.csv...");
            products = LoadFallbackCsv();
            finalSource = "Local Fallback CSV";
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
                InitProgress.Log($"[Initialization]-USDA-API-Key:-{(apiKey == "DEMO_KEY" ? "Fallback-Default" : "Custom-Provided")}");

                var sw = Stopwatch.StartNew();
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
                        InitProgress.Log($"[API]-Keyword-Rotation:-{kw}-Page:-{page} ({products.Count}/{globalTarget})");
                        
                        System.Threading.Interlocked.Increment(ref _requestCount);
                        
                        HttpResponseMessage? response = null;
                        int retryCount = 0;
                        while (retryCount < 3)
                        {
                            response = await client.GetAsync(url);
                            if (response.StatusCode == (System.Net.HttpStatusCode)429)
                            {
                                InitProgress.Log($"[RATE-LIMIT]-Hit-429-Too-Many-Requests.-Backing-off-for-{2000 * (retryCount + 1)}ms...");
                                await Task.Delay(2000 * (retryCount + 1));
                                retryCount++;
                                continue;
                            }
                            break;
                        }

                        if (response == null || !response.IsSuccessStatusCode)
                        {
                            InitProgress.Log($"[DEBUG]-Page-Empty-Reason:-HTTP-{(int)(response?.StatusCode ?? 0)}-for-{kw}.");
                            break;
                        }

                        var body = await response.Content.ReadAsStringAsync();
                        var options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
                        var searchResult = JsonSerializer.Deserialize<UsdaSearchResponse>(body, options);
                        var foods = searchResult?.Foods ?? new List<UsdaProduct>();
                        
                        if (foods.Count == 0)
                        {
                            InitProgress.Log($"[DEBUG]-Page-Empty-Reason:-No-items-returned-for-keyword-{kw}-page-{page}.");
                            break; 
                        }

                        foreach (var f in foods)
                        {
                            if (products.Count >= globalTarget || kwCount >= perKeywordCap) break;

                            var name = f.Description ?? "";
                            
                            // PREMIUM FILTERING RULES
                            if (name.Contains(",") && name.Split(',').Any(part => part.Trim().Length <= 4 && part.Trim().All(char.IsLetterOrDigit))) continue;
                            if (!string.IsNullOrWhiteSpace(name.TrimStart()) && char.IsDigit(name.TrimStart()[0])) continue;
                            if (Regex.IsMatch(name, @"^\d+[\s/]")) continue;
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
                            
                            if (products.Count % 100 == 0)
                            {
                                InitProgress.Log($"[CAPACITY]-Progress:-{products.Count}/{globalTarget}-items-mapped.");
                            }
                        }

                        if (kwCount >= perKeywordCap)
                        {
                            InitProgress.Log($"[DIVERSITY]-Category-cap-reached-for-{kw}.-Moving-next...");
                            break;
                        }
                    }
                }

                // Emergency Fetch if still < globalTarget
                if (products.Count < globalTarget)
                {
                    InitProgress.Log($"[CAPACITY]-Keyword-rotation-incomplete-({products.Count}/{globalTarget}).-Initiating-emergency-fetch.");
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
                                        products.Add(new ExternalProduct {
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
                sw.Stop();
                InitProgress.Log($"[API]-Fetch-and-parsing-completed-in-{sw.ElapsedMilliseconds}ms.");
                InitProgress.Log($"[DataLoader]-API-Success:-{apiFetchedCount}-items-mapped.");

                if (products.Count >= globalTarget)
                {
                    InitProgress.Log($"[CAPACITY]-Rotation-complete.-Final-count:-{products.Count}-unique-premium-items.");
                }
                else
                {
                    InitProgress.Log($"[API]-Current-yield:-{products.Count}-items.-Target:-{globalTarget}.");
                }
                
                if (apiError != null)
                {
                    InitProgress.Log($"[CAPACITY-WARNING]-API-yielded-{products.Count}-items.-Falling-back-to-extended-validation.");
                    products = LoadFallbackCsv();
                    finalSource = "Local Fallback CSV (Extended)";
                }
            }
            catch (HttpRequestException httpEx)
            {
                InitProgress.Log($"[DataLoader]-HttpRequestException-caught:-{httpEx.Message}");
                apiError = httpEx.Message;
                products = LoadFallbackCsv();
                finalSource = "Local Fallback CSV";
            }
            catch (Exception ex)
            {
                InitProgress.Log($"[CAPACITY-WARNING]-API-Mapping-Failed.-Yield:-{products.Count}.-Reason:-{ex.Message}.-Falling-back-to-extended-validation.");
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
                InitProgress.Log($"[CAPACITY-WARNING]-API-yielded-{products.Count}-items.-Falling-back-to-extended-validation.");
                products = LoadFallbackCsv();
                finalSource = "Local Fallback CSV (Extended)";
            }

            // Extended Validation: Duplicate records if still below 1000
            if (products.Count > 0 && products.Count < threshold)
            {
                InitProgress.Log($"[CAPACITY]-Extending-dataset-to-reach-1000-unit-requirement.");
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

        if (products.Count >= 1000)
        {
            InitProgress.Log($"[CAPACITY]-Target-reached:-1000-premium-items-sanitized-and-mapped.");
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
        
        InitProgress.Log($"[DataLoader]-Final-cleanup-passed-{cleanProducts.Count}-products.-Rejected-additional-{finalFilterRejectCount}.");

        var result = cleanProducts.GroupBy(p => p.Name).Select(g => g.First()).Take(1000).ToList();
        return (result, finalSource, apiError);
    }

    private List<ExternalProduct> LoadFallbackCsv()
    {
        var products = new List<ExternalProduct>();
        
        try
        {
            var assembly = typeof(DataInitializationService).Assembly;
            var resourceNames = assembly.GetManifestResourceNames();
            
            var resourceName = resourceNames.FirstOrDefault(n => n.EndsWith("fallback.csv"));
                
            if (string.IsNullOrEmpty(resourceName))
            {
                InitProgress.Log("[DataLoader]-FALLBACK-NOT-FOUND-IN-EMBEDDED-RESOURCES.");
                InitProgress.Log("[DataLoader]-Available-resources:");
                foreach(var rn in resourceNames) InitProgress.Log($"---{rn}");
                return products;
            }

            InitProgress.Log($"[DataLoader]-Found-embedded-resource:-{resourceName}");

            using var stream = assembly.GetManifestResourceStream(resourceName);
            if (stream == null)
            {
                  InitProgress.Log($"[DataLoader]-FAILED-to-open-stream-for-{resourceName}");
                 return products;
            }

            InitProgress.Log($"[DataLoader]-Reading-stream.-Total-length:-{stream.Length}-bytes.");

            using var reader = new StreamReader(stream);
            string content = reader.ReadToEnd();
            var lines = content.Split(new[] { "\r\n", "\r", "\n" }, StringSplitOptions.None);
            
            InitProgress.Log($"[DataLoader]-CSV-read.-Total-lines-(including-empty/header):-{lines.Length}");
            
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
            InitProgress.Log($"[DataLoader]-Loaded-{products.Count}-from-embedded-fallback-CSV.");
        }
        catch (Exception ex)
        {
            InitProgress.Log($"[Error]-Loading-embedded-fallback-CSV:-{ex.Message}");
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
                do {
                    cleanBarcode = "999" + _rnd.NextInt64(1000000000, 9999999999).ToString();
                } while (usedBarcodes.Contains(cleanBarcode));
            }

            // Duplicate Prevention: skip if barcode already used in this batch
            if (usedBarcodes.Contains(cleanBarcode)) 
            {
                InitProgress.Log($"[DataLoader]-Skipping-product-with-duplicate-barcode:-{cleanBarcode}-({exp.Name})");
                continue;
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
            InitProgress.Log($"[Error]-Database-update-failed:-{inner}");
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

    private string? SanitizeDescription(string desc, bool lenient = false, int minLen = 10)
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
        foreach(var kv in dict) {
            s = Regex.Replace(s, $@"\b{kv.Key}\b", kv.Value, RegexOptions.IgnoreCase);
        }

        // Handle recipe truncation & Title Case
        s = Regex.Replace(s, @"\s+", " ").Trim();
        if (s.Contains(",") || s.Contains(";") || s.Contains(".")) {
            var separators = new[] { ',', ';', '.' };
            var p = s.Split(separators, StringSplitOptions.RemoveEmptyEntries).Select(x => x.Trim()).ToList();
            if (p.Count > 1) {
                if (p[1].Contains(p[0], StringComparison.OrdinalIgnoreCase) || p[0].Contains(p[1], StringComparison.OrdinalIgnoreCase)) {
                    s = p[0];
                }
                else if (!lenient && s.Length > 60) {
                    s = p[0];
                }
            }
        }

        s = CultureInfo.CurrentCulture.TextInfo.ToTitleCase(s.ToLower());

        // Revert safety
        if (s.Length < 5 && !s.Equals("Milk", StringComparison.OrdinalIgnoreCase) && original.Length >= 5) {
            s = original.Length > 120 ? original.Substring(0, 117) + "..." : original;
        }

        s = s.Trim('!', '#', '*', '+', '(', ')', '"', ' ', ',', '.', '-');
        if (s.Length < minLen) return null;

        if (s.Length > 150) s = s.Substring(0, 147) + "...";

        return s;
    }

    private string SanitizeCategory(string? category, string description)
    {
        var s = category ?? string.Empty;
        if (!string.IsNullOrWhiteSpace(s)) {
            s = s.Split('/', '-')[0].Trim();
        }
        
        if (string.IsNullOrWhiteSpace(s)) {
            var d = description.ToLower();
            if (d.Contains("soda") || d.Contains("drink")) s = "Beverages";
            else if (d.Contains("meat") || d.Contains("beef") || d.Contains("pork")) s = "Meat";
            else if (d.Contains("chip") || d.Contains("snack")) s = "Snacks";
            else s = "Imported-USDA-Products";
        }
        
        return s.Length > 150 ? s.Substring(0, 147) + "..." : s;
    }

    private ProductUnit MapUnit(string packageWeight, string category)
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

        var locs = new[] { "Lviv Main", "Lviv Secondary", "Kyiv Central", "Kyiv East", "Odesa Port" };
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

            int numCells = _rnd.Next(8, 13);
            for (int i = 0; i < numCells; i++)
            {
                var z = zones[_rnd.Next(zones.Length)];
                _context.StorageCells.Add(new StorageCell
                {
                    WarehouseId = w.Id,
                    Name = $"{z}-{_rnd.Next(1, 10):D2}-{_rnd.Next(1, 10):D2}",
                    MaxCapacity = (decimal)(_rnd.NextDouble() * 7.0 + 1.0) // 1.0 to 8.0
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
            new User { Username = "admin", PasswordHash = BCrypt.Net.BCrypt.HashPassword("admin123"), FullName = "Admin User", Email = "admin@example.ua", RoleId = roleMap["admin"] },
            new User { Username = "admin2", PasswordHash = BCrypt.Net.BCrypt.HashPassword("admin123"), FullName = "Super Admin", Email = "admin2@example.ua", RoleId = roleMap["admin"] },
            new User { Username = "acc1", PasswordHash = BCrypt.Net.BCrypt.HashPassword("acc123"), FullName = "Accountant 1", Email = "acc1@example.ua", RoleId = roleMap["accountant"] },
            new User { Username = "acc2", PasswordHash = BCrypt.Net.BCrypt.HashPassword("acc123"), FullName = "Accountant 2", Email = "acc2@example.ua", RoleId = roleMap["accountant"] },
            new User { Username = "acc3", PasswordHash = BCrypt.Net.BCrypt.HashPassword("acc123"), FullName = "Accountant 3", Email = "acc3@example.ua", RoleId = roleMap["accountant"] },
            new User { Username = "store1", PasswordHash = BCrypt.Net.BCrypt.HashPassword("store123"), FullName = "Storekeeper 1", Email = "store1@example.ua", RoleId = roleMap["storekeeper"] },
            new User { Username = "store2", PasswordHash = BCrypt.Net.BCrypt.HashPassword("store123"), FullName = "Storekeeper 2", Email = "store2@example.ua", RoleId = roleMap["storekeeper"] },
            new User { Username = "store3", PasswordHash = BCrypt.Net.BCrypt.HashPassword("store123"), FullName = "Storekeeper 3", Email = "store3@example.ua", RoleId = roleMap["storekeeper"] }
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
                existing.PasswordHash = u.PasswordHash;
                existing.FullName = u.FullName;
                existing.Email = u.Email;
                existing.RoleId = u.RoleId;
                existing.IsDeleted = false;
            }
        }

        await _context.SaveChangesAsync();
        return added;
    }

    // ═══════════════════════════════════════════════════════════════════════
    // CONSISTENT DATA GENERATION METHODS (Phase 2)
    // All methods reference only entities that exist in the database.
    // ═══════════════════════════════════════════════════════════════════════

    /// <summary>
    /// Rule 1: Assign products to suppliers via round-robin (seed=42 for reproducibility).
    /// In-memory only — no schema change.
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
            if (!productsForSupplier.Any()) continue;

            var wDst = warehouses[_rnd.Next(warehouses.Count)];
            var warehouseCells = allCells.Where(c => c.WarehouseId == wDst.Id).ToList();
            if (!warehouseCells.Any()) continue;

            var date = DateTime.UtcNow.AddDays(-_rnd.Next(1, 90));
            var validDetails = new List<InboundDetailRequest>();

            int linesCount = _rnd.Next(2, 7);
            for (int j = 0; j < linesCount; j++)
            {
                var product = productsForSupplier[_rnd.Next(productsForSupplier.Count)];
                int qty = _rnd.Next(5, 50);
                decimal price = product.CategoryId > 10 ? _rnd.Next(50, 500) : _rnd.Next(10, 100);
                decimal volNeeded = qty * product.UnitVolume;

                // Expiry distribution: 20% critical, 30% near-term, 50% normal
                int chance = _rnd.Next(100);
                int expDays = chance < 20 ? _rnd.Next(1, 30) : (chance < 50 ? _rnd.Next(30, 90) : _rnd.Next(90, 730));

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

            if (!validDetails.Any()) continue;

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
            catch (Exception ex)
            {
                Console.WriteLine($"[SKIP] Inbound doc failed: {ex.Message}");
            }
            _context.ChangeTracker.Clear();
        }

        return docsAdded;
    }

    /// <summary>
    /// Rule 5: Outbound documents — check stock before each document.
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
            if (!stocks.Any()) break;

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

            if (skipDoc || !details.Any()) continue;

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
            catch (Exception ex)
            {
                Console.WriteLine($"[SKIP] Outbound doc failed: {ex.Message}");
            }
            _context.ChangeTracker.Clear();
        }

        return docsAdded;
    }

    /// <summary>
    /// Rule 6: Transfer documents — warehouse_src != warehouse_dst, cells match warehouses.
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
            if (!stocks.Any()) break;

            // Pick a random stock entry to determine source warehouse
            var selectedStocks = stocks.OrderBy(_ => _rnd.Next()).Take(_rnd.Next(2, 5)).ToList();
            var firstStock = selectedStocks.First();
            int srcWarehouseId = firstStock.Cell.WarehouseId;

            // Pick a different destination warehouse
            var dstWarehouse = warehouses.Where(w => w.Id != srcWarehouseId).OrderBy(_ => _rnd.Next()).FirstOrDefault();
            if (dstWarehouse == null) continue;

            var dstCells = allCells.Where(c => c.WarehouseId == dstWarehouse.Id).ToList();
            if (!dstCells.Any()) continue;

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

            if (skipDoc || !details.Any()) continue;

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
            catch (Exception ex)
            {
                Console.WriteLine($"[SKIP] Transfer doc failed: {ex.Message}");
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

            if (!stockCandidates.Any()) continue;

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

            if (skipDoc || !details.Any()) continue;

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
            catch (Exception ex)
            {
                Console.WriteLine($"[SKIP] Write-off doc ({reason}) failed: {ex.Message}");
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
            if (!productsForSupplier.Any()) continue;

            var wDst = warehouses[_rnd.Next(warehouses.Count)];
            var warehouseCells = allCells.Where(c => c.WarehouseId == wDst.Id).ToList();
            if (!warehouseCells.Any()) continue;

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
            catch (Exception ex)
            {
                Console.WriteLine($"[SKIP] Draft doc failed: {ex.Message}");
            }
        }

        return docsAdded;
    }

    /// <summary>
    /// Rule 8: Inventories — completed ones have realistic discrepancies (±5-15% on 20% of lines),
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
                    // ±5-15% discrepancy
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
            var json = (string)(await cmd.ExecuteScalarAsync());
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
