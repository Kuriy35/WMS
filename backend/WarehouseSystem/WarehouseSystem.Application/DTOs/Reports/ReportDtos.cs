namespace WarehouseSystem.Application.DTOs.Reports;

public record StockSummaryDto(string ProductName, string Sku, string Unit, string WarehouseName, decimal TotalQty, decimal MinStockLevel, bool IsLowStock);
public record CellUtilizationDto(string CellName, string WarehouseName, decimal MaxCapacity, decimal CurrentLoad, decimal FreeCapacity, decimal UtilizationPct);
public record DocumentHistoryDto(int Id, string Type, string Status, DateTime DateCreated, DateTime? ClosedAt, string CreatedBy, decimal TotalValue, string? Notes);
public record InventoryDiscrepancyDto(string ProductName, string Sku, string CellName, decimal ExpectedQty, decimal ActualQty, decimal Discrepancy);
public record LowStockDto(string ProductName, string Sku, string Unit, string WarehouseName, decimal TotalQty, decimal MinStockLevel);
public record ExpiringBatchDto(int BatchId, string ProductName, string Sku, string Unit, DateOnly ExpiryDate, int DaysLeft, decimal TotalQty);
public record ExpiredBatchReportDto(int BatchId, string ProductName, string Sku, string Unit, string WarehouseName, string CellName, DateOnly ExpiryDate, decimal TotalQty);
