using WarehouseSystem.Application.DTOs.Common;
using WarehouseSystem.Application.DTOs.Reports;

namespace WarehouseSystem.Application.Interfaces;

public interface IReportService
{
    Task<PagedResponse<StockSummaryDto>> GetStockSummaryAsync(int? warehouseId, string? search = null, int? categoryId = null, string? status = null, int page = 1, int pageSize = 20);
    Task<IEnumerable<CellUtilizationDto>> GetCellUtilizationAsync(int? warehouseId);
    Task<PagedResponse<DocumentHistoryDto>> GetDocumentHistoryAsync(int? warehouseId, DateTime? from, DateTime? to, int page = 1, int pageSize = 20);
    Task<IEnumerable<InventoryDiscrepancyDto>> GetInventoryDiscrepancyAsync(int inventoryId);
    Task<PagedResponse<LowStockDto>> GetLowStockAsync(int? warehouseId, int page = 1, int pageSize = 10);
    Task<PagedResponse<ExpiringBatchDto>> GetExpiringBatchesAsync(int daysAhead, int? warehouseId = null, string? search = null, int? categoryId = null, int page = 1, int pageSize = 20);
    Task<IEnumerable<ExpiringBatchDto>> GetExpiredBatchesAsync();
    Task<PagedResponse<ExpiredBatchReportDto>> GetExpiredBatchesReportAsync(int? warehouseId = null, string? search = null, int? categoryId = null, int page = 1, int pageSize = 20);

    // CSV exports — UTF-8 with BOM
    Task<byte[]> ExportStockSummaryCsvAsync(int? warehouseId, string? search = null, int? categoryId = null);
    Task<byte[]> ExportDocumentHistoryCsvAsync(int? warehouseId, DateTime? from, DateTime? to);
    Task<byte[]> ExportInventoryDiscrepancyCsvAsync(int inventoryId);
    Task<byte[]> ExportExpiringBatchesCsvAsync(int daysAhead, int? warehouseId = null, string? search = null, int? categoryId = null);
    Task<byte[]> ExportExpiredBatchesCsvAsync(int? warehouseId = null, string? search = null, int? categoryId = null);
}
