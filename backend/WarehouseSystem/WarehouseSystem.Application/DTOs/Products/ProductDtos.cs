namespace WarehouseSystem.Application.DTOs.Products;

public record ProductSummary(int Id, string Name, string Sku, string Unit, decimal MinStockLevel, string Category, int CategoryId, decimal UnitVolume, bool IsDeleted, bool IsLowStock, bool IsExpired);
public record ProductDetailResponse(int Id, string Name, string Sku, string? Barcode, string Unit, decimal UnitVolume, decimal MinStockLevel, CategoryRef Category, string? Description);
public record CategoryRef(int Id, string Name);
public record CreateProductRequest(string Name, string Sku, string? Barcode, string Unit, decimal UnitVolume, decimal MinStockLevel, int CategoryId, string? Description);
public record UpdateProductRequest(string Name, string Sku, string? Barcode, string Unit, decimal UnitVolume, decimal MinStockLevel, int CategoryId, string? Description);
public record BatchDto(int Id, int ProductId, string ProductName, decimal PurchasePrice, DateOnly? ManufactureDate, DateOnly? ExpiryDate, DateTime CreatedAt, decimal? StockQuantity = null);
public record ProductStockDistributionDto(int WarehouseId, string WarehouseName, int CellId, string CellName, int BatchId, decimal Quantity, DateOnly? ExpiryDate);
public record ProductFullDetail(ProductDetailResponse Product, IEnumerable<ProductStockDistributionDto> Stock, IEnumerable<BatchDto> Batches);
