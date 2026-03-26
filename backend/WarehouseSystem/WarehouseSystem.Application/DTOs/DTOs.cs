namespace WarehouseSystem.Application.DTOs;

public record PagedResponse<T>(IEnumerable<T> Items, int TotalCount, int Page, int PageSize);

// Auth
public record LoginRequest(string Username, string Password);
public record LoginResponse(string AccessToken, string RefreshToken, string ExpiresAt, string CsrfToken);
public record RefreshResponse(string AccessToken, string RefreshToken, string ExpiresAt);
public record CurrentUserResponse(int Id, string Username, string FullName, string Email, string Role, bool IsSystem, string? Phone, IEnumerable<int>? WarehouseIds = null);

// Categories
public record CategoryResponse(int Id, string Name, string? Description, int ProductCount);
public record CategoryRequest(string Name, string? Description);

// Counterparties
public record CounterpartyResponse(int Id, string Name, string Type, string? ContactPerson, string? Phone, string? Email, string? Address);
public record CounterpartyRequest(string Name, string Type, string? ContactPerson, string? Phone, string? Email, string? Address);

// Batches
public record BatchDto(int Id, int ProductId, string ProductName, decimal PurchasePrice, DateOnly? ManufactureDate, DateOnly? ExpiryDate, DateTime CreatedAt, decimal? Quantity = null, decimal? ReservedQuantity = 0, decimal? AvailableQuantity = 0, int? CellId = null, string? CellName = null, string? Unit = null);
 public record CreateBatchRequest(int ProductId, decimal PurchasePrice, DateOnly? ManufactureDate, DateOnly? ExpiryDate);

// Products
public record ProductSummary(int Id, string Name, string Sku, string Unit, decimal MinStockLevel, string Category, int CategoryId, decimal UnitVolume, bool IsDeleted, bool IsLowStock, bool IsExpired);
public record ProductDetailResponse(int Id, string Name, string Sku, string? Barcode, string Unit, decimal UnitVolume, decimal MinStockLevel, CategoryRef Category, string? Description);
public record CategoryRef(int Id, string Name);
public record ProductRequest(string Name, string Sku, string? Barcode, string Unit, decimal UnitVolume, decimal MinStockLevel, int CategoryId, string? Description);
public record ProductStockDistributionDto(int WarehouseId, string WarehouseName, int CellId, string CellName, int BatchId, decimal Quantity, DateOnly? ExpiryDate);
public record ProductFullDetail(ProductDetailResponse Product, IEnumerable<ProductStockDistributionDto> Stock, IEnumerable<BatchDto> Batches);

// Warehouses
public record WarehouseSummary(int Id, string Name, string City, string Address, decimal TotalCapacity, string? ManagerName, int CellsCount, decimal TotalLoad, decimal OccupancyRate);
public record ManagerRef(int Id, string FullName);
public record StorageCellSummary(int Id, string Name, decimal MaxCapacity, int WarehouseId, decimal CurrentLoad = 0, decimal FreeCapacity = 0);
public record StorageCellDetailResponse(int Id, string Name, decimal MaxCapacity, WarehouseRef Warehouse, decimal CurrentLoad, decimal FreeCapacity);
public record WarehouseRef(int Id, string Name);
public record WarehouseDetailResponse(int Id, string Name, string Address, string City, decimal TotalCapacity, ManagerRef? Manager, IEnumerable<StorageCellSummary> Cells);
public record WarehouseRequest(string Name, string Address, string City, int? ManagerId, IEnumerable<StorageCellRequest>? Cells);
public record StorageCellRequest(string Name, decimal MaxCapacity);

// Documents
public record DocumentSummary(int Id, string Type, string Status, DateTime DateCreated, string? WarehouseSrc, int? WarehouseSrcId, string? WarehouseDst, int? WarehouseDstId, string? Counterparty, string CreatedBy, decimal TotalAmount);
public record DocumentDetailResponse(int Id, string Type, string Status, DateTime DateCreated, DateTime? ClosedAt, int? WarehouseSrcId, string? WarehouseSrc, int? WarehouseDstId, string? WarehouseDst, int? CounterpartyId, string? Counterparty, int UserId, string CreatedBy, string? Notes, decimal TotalAmount, IEnumerable<DocumentDetailDto> Details);
public record DocumentDetailDto(int Id, int BatchId, string ProductName, string Sku, string Unit, int? CellSrcId, string? CellSrc, int? CellDstId, string? CellDst, decimal Quantity, decimal PricePerUnit, decimal PhysicalQty = 0, decimal ReservedQty = 0, decimal AvailableQty = 0, decimal UnitVolume = 0, decimal CellDstFreeCapacity = 0);
public record DocumentFilter(string? Type, string? Status, int? WarehouseId, int? CounterpartyId, DateTime? DateFrom, DateTime? DateTo, int Page = 1, int PageSize = 20, string? Search = null);
public record CreateDocumentRequest(string Type, int? WarehouseSrcId, int? WarehouseDstId, int? CounterpartyId, string? Notes, IEnumerable<CreateDetailRequest> Details, IEnumerable<InboundDetailRequest>? InboundDetails = null);
public record CreateDetailRequest(int BatchId, int? CellSrcId, int? CellDstId, decimal Quantity, decimal PricePerUnit);
public record InboundDetailRequest(int ProductId, decimal PurchasePrice, DateOnly? ManufactureDate, DateOnly? ExpiryDate, int CellDstId, decimal Quantity);
public record UpdateDocumentRequest(int? WarehouseSrcId, int? WarehouseDstId, int? CounterpartyId, string? Notes);
public record CreateDocumentDetailRequest(int BatchId, int? CellSrcId, int? CellDstId, decimal Quantity, decimal PricePerUnit);
public record UpdateDocumentDetailRequest(int? CellSrcId, int? CellDstId, decimal Quantity, decimal PricePerUnit);

// Inventory
public record InventorySummary(int Id, string WarehouseName, int WarehouseId, DateTime DateStarted, DateTime? DateCompleted, string Status, string CreatedBy);
public record InventoryDetailResponse(int Id, int WarehouseId, string WarehouseName, DateTime DateStarted, DateTime? DateCompleted, string Status, string CreatedBy, string? Notes, int TotalLinesCount = 0, int CheckedLinesCount = 0, int DiscrepancyCount = 0);
public record InventoryLineDto(int Id, int BatchId, string ProductName, string Sku, int CellId, string CellName, decimal ExpectedQty, decimal? ActualQty, decimal? Discrepancy);
public record InventoryFilter(int? WarehouseId, string? Status, DateTime? DateFrom, DateTime? DateTo, int Page = 1, int PageSize = 20, string? Search = null);
public record StartInventoryRequest(int WarehouseId, string? Notes, int[]? CellIds, int[]? CategoryIds, int[]? ProductIds);
public record UpdateInventoryLineRequest(decimal ActualQty);

// Logs
public record LogItemDto(int Id, int? UserId, string? UserFullName, string ActionType, string TableName, string? RecordId, DateTime ActionTime, string? IpAddress, string? Details);
public record LogFilter(int? UserId, string? ActionType, string? TableName, DateTime? DateFrom, DateTime? DateTo, int Page = 1, int PageSize = 20, string? SearchQuery = null);
public record LogListResponse(IEnumerable<LogItemDto> Items, int TotalCount, int Page, int PageSize);

// Stock
public record ProductStockDto(int ProductId, string ProductName, string Sku, string Unit, decimal MinStockLevel, int WarehouseId, string WarehouseName, decimal TotalQty, bool IsLowStock, bool IsExpired);
public record CellLoadDto(int CellId, int WarehouseId, string CellName, decimal MaxCapacity, decimal CurrentLoad, decimal FreeCapacity);
public record CellInventoryRecord(int CellId, int ProductId, string ProductName, int BatchId, decimal Quantity, decimal Volume);
public record CellInventoryDto(int CellId, string CellName, decimal MaxCapacity, decimal CurrentLoad, decimal FreeCapacity, IEnumerable<CellInventoryRecord> Products);

// Dashboard
public record RecentDocumentItem(int Id, string Type, string Status, DateTime DateCreated, DateTime? ClosedAt, string CreatedBy);
public record WarehouseLoadItem(string WarehouseName, decimal Utilization);
public record DashboardSummary(int WarehouseCount, int ProductCount, int TotalDocsCount, int LowStockCount, int ExpiringCount, int ExpiredCount, IEnumerable<WarehouseLoadItem> WarehouseLoads, IEnumerable<RecentDocumentItem> RecentDocs, IEnumerable<LowStockDto> LowStockItems, PagedResponse<ExpiringBatchDto> ExpiringBatches, PagedResponse<ExpiringBatchDto> ExpiredBatches);

// Reports
public record StockSummaryDto(string ProductName, string Sku, string Unit, string WarehouseName, decimal TotalQty, decimal MinStockLevel, bool IsLowStock);
public record CellUtilizationDto(string CellName, string WarehouseName, decimal MaxCapacity, decimal CurrentLoad, decimal FreeCapacity, decimal UtilizationPct);
public record DocumentHistoryDto(int Id, string Type, string Status, DateTime DateCreated, DateTime? ClosedAt, string CreatedBy, decimal TotalValue, string? Notes);
public record InventoryDiscrepancyDto(string ProductName, string Sku, string CellName, decimal ExpectedQty, decimal ActualQty, decimal Discrepancy);
public record LowStockDto(string ProductName, string Sku, string Unit, string WarehouseName, decimal TotalQty, decimal MinStockLevel);
public record ExpiringBatchDto(int BatchId, string ProductName, string Sku, string Unit, DateOnly ExpiryDate, int DaysLeft, decimal TotalQty);
public record ExpiredBatchReportDto(int BatchId, string ProductName, string Sku, string Unit, string WarehouseName, string CellName, DateOnly ExpiryDate, decimal TotalQty);

// Users
public record UserSummary(int Id, string Username, string FullName, string Email, string? Phone, string Role, bool IsSystem, DateTime CreatedAt);
public record UserDetailResponse(int Id, string Username, string FullName, string Email, RoleRef Role, bool IsSystem, string? Phone, DateTime CreatedAt);
public record RoleRef(int Id, string Name);
public record CreateUserRequest(string Username, string Password, string FullName, string Email, int RoleId, string? Phone);
public record UpdateUserRequest(string FullName, string Email, int RoleId, string? Phone);
public record UpdateProfileRequest(string FullName, string Email, string? Phone);
public record ChangePasswordRequest(string CurrentPassword, string NewPassword);
public record RegisterRequest(string Username, string Password, string FullName, string Email, string? Phone);
