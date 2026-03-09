using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WarehouseSystem.Application.Interfaces;
using WarehouseSystem.Application.DTOs.Categories;
using WarehouseSystem.Application.DTOs.Counterparties;
using WarehouseSystem.Application.DTOs.Batches;

namespace WarehouseSystem.API.Controllers;

[ApiController]
[Route("api/categories")]
[Authorize]
public class CategoryController(ICategoryService svc) : ControllerBase
{
    [HttpGet] public async Task<IActionResult> GetAll([FromQuery] int page = 1, [FromQuery] int pageSize = 20, [FromQuery] string? search = null) => Ok(await svc.GetAllAsync(page, pageSize, search));
    [HttpGet("{id:int}")] public async Task<IActionResult> GetById(int id) => Ok(await svc.GetByIdAsync(id));
    [HttpPost] public async Task<IActionResult> Create([FromBody] CreateCategoryRequest r) { var id = await svc.CreateAsync(r); return CreatedAtAction(nameof(GetById), new { id }, new { id }); }
    [HttpPut("{id:int}")] public async Task<IActionResult> Update(int id, [FromBody] UpdateCategoryRequest r) { await svc.UpdateAsync(id, r); return NoContent(); }
    [HttpDelete("{id:int}")] public async Task<IActionResult> Delete(int id) { await svc.DeleteAsync(id); return NoContent(); }
}

[ApiController]
[Route("api/counterparties")]
[Authorize]
public class CounterpartyController(ICounterpartyService svc) : ControllerBase
{
    [HttpGet] public async Task<IActionResult> GetAll([FromQuery] int page = 1, [FromQuery] int pageSize = 20, [FromQuery] string? type = null, [FromQuery] string? search = null) => Ok(await svc.GetAllAsync(page, pageSize, type, search));
    [HttpGet("{id:int}")] public async Task<IActionResult> GetById(int id) => Ok(await svc.GetByIdAsync(id));
    [HttpPost] public async Task<IActionResult> Create([FromBody] CreateCounterpartyRequest r) { var id = await svc.CreateAsync(r); return CreatedAtAction(nameof(GetById), new { id }, new { id }); }
    [HttpPut("{id:int}")] public async Task<IActionResult> Update(int id, [FromBody] UpdateCounterpartyRequest r) { await svc.UpdateAsync(id, r); return NoContent(); }
    [HttpDelete("{id:int}")] [Authorize(Roles = "admin,accountant")] public async Task<IActionResult> Delete(int id) { await svc.DeleteAsync(id); return NoContent(); }
}

[ApiController]
[Route("api/batches")]
[Authorize]
public class BatchController(IBatchService svc) : ControllerBase
{
    [HttpGet] public async Task<IActionResult> GetAll([FromQuery] int? productId, [FromQuery] int? warehouseId, [FromQuery] int page = 1, [FromQuery] int pageSize = 20, [FromQuery] string? search = null) => Ok(await svc.GetAllAsync(productId, warehouseId, page, pageSize, search));
    [HttpGet("{id:int}")] public async Task<IActionResult> GetById(int id) => Ok(await svc.GetByIdAsync(id));
    [HttpPost] public async Task<IActionResult> Create([FromBody] CreateBatchRequest r) { var id = await svc.CreateAsync(r); return CreatedAtAction(nameof(GetById), new { id }, new { id }); }
    [HttpDelete("{id:int}")] [Authorize(Roles = "admin")] public async Task<IActionResult> Delete(int id) { await svc.DeleteAsync(id); return NoContent(); }
}

[ApiController]
[Route("api/stock")]
[Authorize]
public class StockController(IStockService svc) : ControllerBase
{
    [HttpGet] public async Task<IActionResult> GetStock([FromQuery] int? warehouseId, [FromQuery] int? productId, [FromQuery] int? cellId, [FromQuery] string? status, [FromQuery] int page = 1, [FromQuery] int pageSize = 20, [FromQuery] string? search = null) => Ok(await svc.GetStockAsync(warehouseId, productId, cellId, status, page, pageSize, search));
    [HttpGet("low")] public async Task<IActionResult> GetLow([FromQuery] int? warehouseId, [FromQuery] int page = 1, [FromQuery] int pageSize = 10) => Ok(await svc.GetLowStockAsync(warehouseId, page, pageSize));
}

[ApiController]
[Route("api/dashboard")]
[Authorize]
public class DashboardController(IDashboardService svc) : ControllerBase
{
    [HttpGet("summary")]
    public async Task<IActionResult> Summary([FromQuery] int? warehouseId) =>
        Ok(await svc.GetSummaryAsync(warehouseId));
}

[ApiController]
[Route("api/roles")]
[Authorize]
public class RoleController : ControllerBase
{
    [HttpGet]
    public IActionResult GetAll([FromServices] WarehouseSystem.Infrastructure.Data.AppDbContext db) =>
        Ok(db.Roles.Select(r => new { r.Id, r.Name, r.Description }).ToList());
}

[ApiController]
[Route("api/users")]
[Authorize]
public class UserController(
    IUserService svc, 
    ICurrentUserService me) : ControllerBase
{
    [HttpGet] [Authorize(Roles = "admin")] 
    public async Task<IActionResult> GetAll([FromQuery] int page = 1, [FromQuery] int pageSize = 20, [FromQuery] string? role = null, [FromQuery] string? search = null) => Ok(await svc.GetAllAsync(page, pageSize, role, search));
    
    [HttpGet("{id:int}")] [Authorize(Roles = "admin")] 
    public async Task<IActionResult> GetById(int id) => Ok(await svc.GetByIdAsync(id));
    
    [HttpPost] [Authorize(Roles = "admin")] 
    public async Task<IActionResult> Create([FromBody] WarehouseSystem.Application.DTOs.Users.CreateUserRequest r) { var id = await svc.CreateAsync(r); return CreatedAtAction(nameof(GetById), new { id }, new { id }); }
    
    [HttpPut("{id:int}")] [Authorize(Roles = "admin")] 
    public async Task<IActionResult> Update(int id, [FromBody] WarehouseSystem.Application.DTOs.Users.UpdateUserRequest r) { await svc.UpdateAsync(id, r); return NoContent(); }
    
    [HttpDelete("{id:int}")] [Authorize(Roles = "admin")] 
    public async Task<IActionResult> Delete(int id) { await svc.DeleteAsync(id); return NoContent(); }

    [HttpPut("profile")]
    public async Task<IActionResult> UpdateProfile([FromBody] WarehouseSystem.Application.DTOs.Users.UpdateProfileRequest r)
    {
        var userId = me.UserId!.Value;
        await svc.UpdateProfileAsync(userId, r);

        return NoContent();
    }

    [HttpPost("change-password")]
    public async Task<IActionResult> ChangePassword([FromBody] WarehouseSystem.Application.DTOs.Users.ChangePasswordRequest r)
    {
        await svc.ChangePasswordAsync(me.UserId!.Value, r);
        return NoContent();
    }
}

[ApiController]
[Route("api/reports")]
[Authorize]
public class ReportController(IReportService svc) : ControllerBase
{
    [HttpGet("stock-summary")] public async Task<IActionResult> StockSummary([FromQuery] int? warehouseId, [FromQuery] string? search, [FromQuery] int? categoryId, [FromQuery] string? status, [FromQuery] int page = 1, [FromQuery] int pageSize = 20) => Ok(await svc.GetStockSummaryAsync(warehouseId, search, categoryId, status, page, pageSize));
    [HttpGet("cell-utilization")] public async Task<IActionResult> CellUtilization([FromQuery] int? warehouseId) => Ok(await svc.GetCellUtilizationAsync(warehouseId));
    [HttpGet("document-history")] public async Task<IActionResult> DocumentHistory([FromQuery] int? warehouseId, [FromQuery] DateTime? dateFrom, [FromQuery] DateTime? dateTo, [FromQuery] int page = 1, [FromQuery] int pageSize = 20) => Ok(await svc.GetDocumentHistoryAsync(warehouseId, dateFrom, dateTo, page, pageSize));
    [HttpGet("inventory-discrepancy")] public async Task<IActionResult> InventoryDiscrepancy([FromQuery] int inventoryId) => Ok(await svc.GetInventoryDiscrepancyAsync(inventoryId));
    [HttpGet("low-stock")] public async Task<IActionResult> LowStock([FromQuery] int? warehouseId, [FromQuery] int page = 1, [FromQuery] int pageSize = 10) => Ok(await svc.GetLowStockAsync(warehouseId, page, pageSize));
    [HttpGet("expiring-batches")] public async Task<IActionResult> ExpiringBatches([FromQuery] int? warehouseId, [FromQuery] string? search, [FromQuery] int? categoryId, [FromQuery] int daysAhead = 30, [FromQuery] int page = 1, [FromQuery] int pageSize = 20) => Ok(await svc.GetExpiringBatchesAsync(daysAhead, warehouseId, search, categoryId, page, pageSize));
    [HttpGet("expired-batches")] public async Task<IActionResult> ExpiredBatches([FromQuery] int? warehouseId, [FromQuery] string? search, [FromQuery] int? categoryId, [FromQuery] int page = 1, [FromQuery] int pageSize = 20) => Ok(await svc.GetExpiredBatchesReportAsync(warehouseId, search, categoryId, page, pageSize));

    // ── CSV exports ──────────────────────────────────────────────────────────
    [HttpGet("stock-summary/export")]
    public async Task<IActionResult> ExportStockSummary([FromQuery] int? warehouseId, [FromQuery] string? search, [FromQuery] int? categoryId)
    {
        var bytes = await svc.ExportStockSummaryCsvAsync(warehouseId, search, categoryId);
        return File(bytes, "text/csv; charset=utf-8", $"stock_summary_{DateTime.UtcNow:yyyyMMdd_HHmm}.csv");
    }

    [HttpGet("document-history/export")]
    public async Task<IActionResult> ExportDocumentHistory([FromQuery] int? warehouseId, [FromQuery] DateTime? dateFrom, [FromQuery] DateTime? dateTo)
    {
        var bytes = await svc.ExportDocumentHistoryCsvAsync(warehouseId, dateFrom, dateTo);
        return File(bytes, "text/csv; charset=utf-8", $"document_history_{DateTime.UtcNow:yyyyMMdd_HHmm}.csv");
    }

    [HttpGet("inventory-discrepancy/export")]
    public async Task<IActionResult> ExportInventoryDiscrepancy([FromQuery] int inventoryId)
    {
        var bytes = await svc.ExportInventoryDiscrepancyCsvAsync(inventoryId);
        return File(bytes, "text/csv; charset=utf-8", $"inventory_discrepancy_{inventoryId}_{DateTime.UtcNow:yyyyMMdd_HHmm}.csv");
    }

    [HttpGet("expiring-batches/export")]
    public async Task<IActionResult> ExportExpiringBatches([FromQuery] int? warehouseId, [FromQuery] string? search, [FromQuery] int? categoryId, [FromQuery] int daysAhead = 30)
    {
        var bytes = await svc.ExportExpiringBatchesCsvAsync(daysAhead, warehouseId, search, categoryId);
        return File(bytes, "text/csv; charset=utf-8", $"expiring_batches_{DateTime.UtcNow:yyyyMMdd_HHmm}.csv");
    }

    [HttpGet("expired-batches/export")]
    public async Task<IActionResult> ExportExpiredBatches([FromQuery] int? warehouseId, [FromQuery] string? search, [FromQuery] int? categoryId)
    {
        var bytes = await svc.ExportExpiredBatchesCsvAsync(warehouseId, search, categoryId);
        return File(bytes, "text/csv; charset=utf-8", $"expired_batches_{DateTime.UtcNow:yyyyMMdd_HHmm}.csv");
    }
}
