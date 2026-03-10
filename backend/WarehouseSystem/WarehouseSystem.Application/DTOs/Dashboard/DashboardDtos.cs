using WarehouseSystem.Application.DTOs.Common;
using WarehouseSystem.Application.DTOs.Reports;

namespace WarehouseSystem.Application.DTOs.Dashboard;

public record DashboardSummary(
    int TotalWarehouses,
    int TotalProducts,
    int TotalDraftDocuments,
    int LowStockCount,
    int ExpiringSoonCount,
    int ExpiredCount,
    IEnumerable<WarehouseLoadItem> WarehouseLoads,
    IEnumerable<RecentDocumentItem> RecentDocuments,
    IEnumerable<LowStockDto> LowStockItems,
    PagedResponse<ExpiringBatchDto> ExpiringSoonBatches,
    PagedResponse<ExpiringBatchDto> ExpiredBatches);

public record WarehouseLoadItem(string WarehouseName, decimal Utilization);
public record RecentDocumentItem(int Id, string Type, string Status, DateTime DateCreated, string CreatedBy, bool HasShortage = false);
