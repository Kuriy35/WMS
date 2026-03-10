namespace WarehouseSystem.Application.DTOs.Batches;

public record BatchDto(int Id, int ProductId, string ProductName, decimal PurchasePrice, DateOnly? ManufactureDate, DateOnly? ExpiryDate, DateTime CreatedAt, decimal? Quantity = null, int? CellId = null, string? CellName = null, string? Unit = null);
public record CreateBatchRequest(int ProductId, decimal PurchasePrice, DateOnly? ManufactureDate, DateOnly? ExpiryDate);
