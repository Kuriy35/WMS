using System;
using System.IO;

class Program
{
    static void Main()
    {
        var path = @"C:\Users\Kuriy\Desktop\Бази_Даних_Курсова\backend\WarehouseSystem\WarehouseSystem.Infrastructure\Services\DataInitializationService.cs";
        var txt = File.ReadAllText(path);

        txt = txt.Replace("using WarehouseSystem.Domain.Entities;\r\nusing WarehouseSystem.Infrastructure.Data;", 
                          "using WarehouseSystem.Domain.Entities;\r\nusing WarehouseSystem.Domain.Enums;\r\nusing WarehouseSystem.Application.DTOs;\r\nusing WarehouseSystem.Infrastructure.Data;");

        txt = txt.Replace("IsActive = true, IsDeleted = false", "IsDeleted = false"); // Warehouse
        txt = txt.Replace(", IsActive = true", ""); // Cat, Prod, Counterparty, User, Cell
        
        txt = txt.Replace("Address = l", "Address = l, City = \"Київ\"");

        txt = txt.Replace("string unitStr = \"pcs\";\r\n            if (exp.QuantityStr != null) {\r\n                var q = exp.QuantityStr.ToLower();\r\n                if (q.Contains(\"kg\") || q.Contains(\"g\")) unitStr = \"kg\";\r\n                if (q.Contains(\"l\") || q.Contains(\"ml\")) unitStr = \"l\";\r\n            }", 
                          "ProductUnit pUnit = ProductUnit.Pcs;\r\n            if (exp.QuantityStr != null) {\r\n                var q = exp.QuantityStr.ToLower();\r\n                if (q.Contains(\"kg\") || q.Contains(\"g\")) pUnit = ProductUnit.Kg;\r\n                if (q.Contains(\"l\") || q.Contains(\"ml\")) pUnit = ProductUnit.L;\r\n            }");

        txt = txt.Replace("Unit = unitStr,", "Unit = pUnit,");
        txt = txt.Replace("CreatedAt = DateTime.UtcNow,\r\n                UpdatedAt = DateTime.UtcNow", ""); // Product has neither

        txt = txt.Replace("Type = \"supplier\",", "Type = CounterpartyType.Supplier,");
        txt = txt.Replace("Type = \"customer\",", "Type = CounterpartyType.Customer,");

        txt = txt.Replace("BatchNumber = $\"BN-{p.Sku}-{DateTime.UtcNow:yyyyMMdd}-{_rnd.Next(10,99)}\",\r\n                ", "");
        txt = txt.Replace("BatchNumber = $\"BN-{p.Sku}-{DateTime.UtcNow:yyyyMMdd}-{_rnd.Next(100,999)}\",\r\n                    ", "");
        
        txt = txt.Replace("ManufactureDate = DateTime.UtcNow.AddDays(-_rnd.Next(30, 180)).Date", "ManufactureDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-_rnd.Next(30, 180)))");
        txt = txt.Replace("ExpiryDate = DateTime.UtcNow.AddDays(_rnd.Next(180, 730)).Date", "ExpiryDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(_rnd.Next(180, 730)))");
        txt = txt.Replace("ExpiryDate = expiry.Date", "ExpiryDate = DateOnly.FromDateTime(expiry)");

        txt = txt.Replace("public string Name { get; set; }", "public string Name { get; set; } = default!;");
        txt = txt.Replace("public string Category { get; set; }", "public string Category { get; set; } = default!;");
        txt = txt.Replace("public string Code { get; set; }", "public string? Code { get; set; }");
        txt = txt.Replace("public string QuantityStr { get; set; }", "public string? QuantityStr { get; set; }");

        txt = txt.Replace("MaxCapacityVol =", "MaxCapacity =");
        txt = txt.Replace("s.StorageCell.WarehouseId", "s.Cell.WarehouseId");

        // Document enums
        txt = txt.Replace("Type = \"inbound\",", "Type = DocumentType.Inbound,");
        txt = txt.Replace("Type = \"outbound\",", "Type = DocumentType.Outbound,");
        txt = txt.Replace("Type = \"transfer\",", "Type = DocumentType.Transfer,");
        txt = txt.Replace("Type = \"write_off\",", "Type = DocumentType.WriteOff,");

        // Inventory enums
        txt = txt.Replace("Status = \"completed\",", "Status = InventoryStatus.Completed,");
        txt = txt.Replace("Status = \"in_progress\",", "Status = InventoryStatus.InProgress,");

        // ExecuteSql => interpolated string warning fix
        txt = txt.Replace("ExecuteSqlRawAsync($\"UPDATE document SET date_created = '{date:yyyy-MM-dd HH:mm:ss}' WHERE id = {docId}\")", 
                          "ExecuteSqlAsync($$\"UPDATE document SET date_created = {date} WHERE id = {docId}\")");

        File.WriteAllText(path, txt);
        Console.WriteLine("DataInitializationService patched.");
    }
}
