namespace WarehouseSystem.Application.DTOs.Inventory;

public record InventorySummary(int Id, string WarehouseName, DateTime DateStarted, DateTime? DateCompleted, string Status, string CreatedBy);

public record InventoryDetailResponse(int Id, int WarehouseId, string WarehouseName, DateTime DateStarted, DateTime? DateCompleted, string Status, string CreatedBy, string? Notes);

public record InventoryLineDto(int Id, int BatchId, string ProductName, string Sku, int CellId, string CellName, decimal ExpectedQty, decimal? ActualQty, decimal? Discrepancy);

public record InventoryFilter(int? WarehouseId, string? Status, DateTime? DateFrom, DateTime? DateTo, int Page = 1, int PageSize = 20, string? Search = null);

public record StartInventoryRequest(int WarehouseId, string? Notes, int[]? CellIds, int[]? CategoryIds, int[]? ProductIds);
