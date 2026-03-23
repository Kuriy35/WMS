using System.IO;
using System.Text.RegularExpressions;

var files = Directory.GetFiles(".", "*.cs", SearchOption.AllDirectories);

foreach (var file in files)
{
    var text = File.ReadAllText(file);
    var original = text;

    // Categories
    text = Regex.Replace(text, @"public record CreateCategoryRequest.*?\n", "public record CategoryRequest(string Name, string? Description);\n");
    text = Regex.Replace(text, @"public record UpdateCategoryRequest.*?\n", "");
    text = text.Replace("CreateCategoryRequest", "CategoryRequest");
    text = text.Replace("UpdateCategoryRequest", "CategoryRequest");

    // Counterparties
    text = Regex.Replace(text, @"public record CreateCounterpartyRequest.*?\n", "public record CounterpartyRequest(string Name, string Type, string? ContactPerson, string? Phone, string? Email, string? Address);\n");
    text = Regex.Replace(text, @"public record UpdateCounterpartyRequest.*?\n", "");
    text = text.Replace("CreateCounterpartyRequest", "CounterpartyRequest");
    text = text.Replace("UpdateCounterpartyRequest", "CounterpartyRequest");

    // Warehouses
    text = Regex.Replace(text, @"public record CreateWarehouseRequest.*?\n", "public record WarehouseRequest(string Name, string Address, string City, int? ManagerId, IEnumerable<StorageCellRequest>? Cells);\n");
    text = Regex.Replace(text, @"public record UpdateWarehouseRequest.*?\n", "");
    text = text.Replace("CreateWarehouseRequest", "WarehouseRequest");
    text = text.Replace("UpdateWarehouseRequest", "WarehouseRequest");

    text = Regex.Replace(text, @"public record CreateStorageCellRequest.*?\n", "public record StorageCellRequest(string Name, decimal MaxCapacity);\n");
    text = Regex.Replace(text, @"public record UpdateStorageCellRequest.*?\n", "");
    text = text.Replace("CreateStorageCellRequest", "StorageCellRequest");
    text = text.Replace("UpdateStorageCellRequest", "StorageCellRequest");

    // Products
    text = Regex.Replace(text, @"public record CreateProductRequest.*?\n", "public record ProductRequest(string Name, string Sku, string? Barcode, string Unit, decimal UnitVolume, decimal MinStockLevel, int CategoryId, string? Description);\n");
    text = Regex.Replace(text, @"public record UpdateProductRequest.*?\n", "");
    text = text.Replace("CreateProductRequest", "ProductRequest");
    text = text.Replace("UpdateProductRequest", "ProductRequest");

    if (text != original)
    {
        File.WriteAllText(file, text);
    }
}
