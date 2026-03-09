using WarehouseSystem.Application.DTOs.Dashboard;

namespace WarehouseSystem.Application.Interfaces;

public interface IDashboardService
{
    Task<DashboardSummary> GetSummaryAsync(int? warehouseId);
}
