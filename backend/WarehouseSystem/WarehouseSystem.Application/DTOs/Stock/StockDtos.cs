namespace WarehouseSystem.Application.DTOs.Stock;

public record ProductStockDto(int ProductId, string ProductName, string Sku, string Unit, decimal MinStockLevel, int WarehouseId, string WarehouseName, decimal TotalQty, bool IsLowStock, bool IsExpired);

public record CellLoadDto(int CellId, int WarehouseId, string CellName, decimal MaxCapacity, decimal CurrentLoad, decimal FreeCapacity);

public record CellInventoryRecord(int CellId, int ProductId, string ProductName, int BatchId, decimal Quantity, decimal Volume);

public record CellInventoryDto(
    int CellId, string CellName, decimal MaxCapacity, 
    decimal CurrentLoad, decimal FreeCapacity, 
    IEnumerable<CellInventoryRecord> Products);
