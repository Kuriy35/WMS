namespace WarehouseSystem.Application.DTOs.Documents;

public record DocumentSummary(
    int Id, string Type, string Status, DateTime DateCreated, DateTime? ClosedAt,
    string? WarehouseSrc, string? WarehouseDst, string? Counterparty, string CreatedBy, bool HasShortage = false);

public record DocumentDetailResponse(
    int Id, string Type, string Status, DateTime DateCreated, DateTime? ClosedAt,
    int? WarehouseSrcId, string? WarehouseSrc,
    int? WarehouseDstId, string? WarehouseDst,
    int? CounterpartyId, string? Counterparty,
    int UserId, string CreatedBy, string? Notes,
    decimal TotalAmount,
    IEnumerable<DocumentDetailDto> Details);

public record DocumentDetailDto(
    int Id, int BatchId, string ProductName, string Sku, string Unit,
    int? CellSrcId, string? CellSrc, int? CellDstId, string? CellDst,
    decimal Quantity, decimal PricePerUnit, decimal AvailableQty = 0);

public record DocumentFilter(
    string? Type, string? Status, int? WarehouseId, int? CounterpartyId,
    DateTime? DateFrom, DateTime? DateTo, int Page = 1, int PageSize = 20, string? Search = null);

public record CreateDocumentRequest(
    string Type,
    int? WarehouseSrcId,
    int? WarehouseDstId,
    int? CounterpartyId,
    string? Notes,
    IEnumerable<CreateDetailRequest> Details,
    IEnumerable<InboundDetailRequest>? InboundDetails = null);

public record CreateDetailRequest(
    int BatchId, int? CellSrcId, int? CellDstId, decimal Quantity, decimal PricePerUnit);

public record InboundDetailRequest(
    int ProductId,
    decimal PurchasePrice,
    DateOnly? ManufactureDate,
    DateOnly? ExpiryDate,
    int CellDstId,
    decimal Quantity);

public record UpdateDocumentRequest(
    int? WarehouseSrcId, int? WarehouseDstId, int? CounterpartyId, string? Notes);

public record CreateDocumentDetailRequest(
    int BatchId, int? CellSrcId, int? CellDstId, decimal Quantity, decimal PricePerUnit);

public record UpdateDocumentDetailRequest(
    int? CellSrcId, int? CellDstId, decimal Quantity, decimal PricePerUnit);
