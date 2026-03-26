using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Cryptography;
using WarehouseSystem.Application.Interfaces;
using WarehouseSystem.Application.DTOs;
using WarehouseSystem.Infrastructure.Services;
using static WarehouseSystem.Application.Common.AppConstants;

namespace WarehouseSystem.API.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(IAuthService auth, IUserService userService) : ControllerBase
{
    private void SetAuthCookies(string accessToken, string refreshToken, string csrfToken, string expiresAt)
    {
        var exp = DateTimeOffset.Parse(expiresAt); var secure = Request.IsHttps;
        Response.Cookies.Append("access_token", accessToken, new CookieOptions { HttpOnly = true, Secure = secure, SameSite = SameSiteMode.Strict, Expires = exp, Path = "/" });
        Response.Cookies.Append("refresh_token", refreshToken, new CookieOptions { HttpOnly = true, Secure = secure, SameSite = SameSiteMode.Strict, Expires = exp.AddDays(7), Path = "/api/auth" });
        if (!string.IsNullOrEmpty(csrfToken)) Response.Cookies.Append("XSRF-TOKEN", csrfToken, new CookieOptions { HttpOnly = false, Secure = secure, SameSite = SameSiteMode.Strict, Expires = exp.AddDays(7), Path = "/" });
    }
    [HttpPost("register")][Authorize(Roles = Roles.Admin)] public async Task<IActionResult> Register([FromBody] RegisterRequest r) { await userService.RegisterAsync(r); return Ok(new { message = "Registration successful" }); }
    [HttpPost("login")][AllowAnonymous] public async Task<IActionResult> Login([FromBody] LoginRequest r) { var res = await auth.LoginAsync(r, Request.Headers.UserAgent.ToString()); SetAuthCookies(res.AccessToken, res.RefreshToken, res.CsrfToken, res.ExpiresAt); return Ok(new { expiresAt = res.ExpiresAt }); }
    [HttpPost("logout")][Authorize] public async Task<IActionResult> Logout() { await auth.LogoutAsync(Request.Cookies["refresh_token"] ?? ""); Response.Cookies.Delete("access_token", new CookieOptions { Path = "/" }); Response.Cookies.Delete("refresh_token", new CookieOptions { Path = "/api/auth" }); Response.Cookies.Delete("XSRF-TOKEN", new CookieOptions { Path = "/" }); return NoContent(); }
    [HttpPost("refresh")][AllowAnonymous] public async Task<IActionResult> Refresh() { var token = Request.Cookies["refresh_token"] ?? throw new UnauthorizedAccessException(); var res = await auth.RefreshAsync(token); SetAuthCookies(res.AccessToken, res.RefreshToken, Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)), res.ExpiresAt); return Ok(new { expiresAt = res.ExpiresAt }); }
    [HttpGet("me")][Authorize] public async Task<IActionResult> Me([FromServices] ICurrentUserService me) { try { return Ok(await auth.GetCurrentUserAsync(me.UserId!.Value)); } catch (KeyNotFoundException) { return Unauthorized(); } }
}

[ApiController]
[Route("api/products")]
[Authorize]
public class ProductController(IProductService svc) : ControllerBase
{
    [HttpGet] public async Task<IActionResult> GetAll([FromQuery] int page = 1, [FromQuery] int pageSize = 20, [FromQuery] int? categoryId = null, [FromQuery] string? search = null, [FromQuery] string? status = null) => Ok(await svc.GetAllAsync(page, pageSize, categoryId, search, status));
    [HttpGet("{id:int}")] public async Task<IActionResult> GetById(int id) => Ok(await svc.GetByIdAsync(id));
    [HttpGet("by-barcode/{barcode}")] public async Task<IActionResult> ByBarcode(string barcode) { var p = await svc.GetByBarcodeAsync(barcode); return p is null ? NotFound() : Ok(p); }
    [HttpGet("{id:int}/batches")] public async Task<IActionResult> GetBatches(int id) => Ok(await svc.GetBatchesAsync(id));
    [HttpGet("{id:int}/details")] public async Task<IActionResult> GetFull(int id) => Ok(await svc.GetFullDetailAsync(id));
    [HttpPost][Authorize(Roles = Roles.AdminAccountant)] public async Task<IActionResult> Create([FromBody] ProductRequest r) { var id = await svc.CreateAsync(r); return CreatedAtAction(nameof(GetById), new { id }, new { id }); }
    [HttpPut("{id:int}")][Authorize(Roles = Roles.AdminAccountant)] public async Task<IActionResult> Update(int id, [FromBody] ProductRequest r) { await svc.UpdateAsync(id, r); return NoContent(); }
    [HttpDelete("{id:int}")][Authorize(Roles = Roles.AdminAccountant)] public async Task<IActionResult> Delete(int id) { await svc.DeleteAsync(id); return NoContent(); }
}

[ApiController]
[Route("api/warehouses")]
[Authorize]
public class WarehouseController(IWarehouseService svc, IStockService stock) : ControllerBase
{
    [HttpGet] public async Task<IActionResult> GetAll([FromQuery] int page = 1, [FromQuery] int pageSize = 20, string? city = null, int? managerId = null, string? occupancy = null, string? search = null) => Ok(await svc.GetAllAsync(page, pageSize, city, managerId, occupancy, search));
    [HttpGet("cities")] public async Task<IActionResult> GetCities() => Ok(await svc.GetCitiesAsync());
    [HttpGet("storekeepers")] public async Task<IActionResult> GetStorekeepers() => Ok(await svc.GetStorekeepersAsync());
    [HttpGet("{id:int}")] public async Task<IActionResult> GetById(int id) => Ok(await svc.GetByIdAsync(id));
    [HttpGet("{id:int}/stock")] public async Task<IActionResult> GetStock(int id, [FromQuery] int page = 1, [FromQuery] int pageSize = 20, string? search = null, string? status = null) => Ok(await stock.GetStockAsync(id, null, null, status, page, pageSize, search));
    [HttpGet("{id:int}/cell-loads")] public async Task<IActionResult> GetCellLoads(int id) => Ok(await stock.GetCellLoadsAsync(id));
    [HttpGet("{id:int}/inventory")] public async Task<IActionResult> GetInventory(int id, [FromQuery] string? search = null) => Ok(await stock.GetCellInventoryAsync(id, search));
    [HttpPost][Authorize(Roles = Roles.AdminAccountant)] public async Task<IActionResult> Create([FromBody] WarehouseRequest r) { var id = await svc.CreateAsync(r); return CreatedAtAction(nameof(GetById), new { id }, new { id }); }
    [HttpPut("{id:int}")][Authorize(Roles = Roles.AdminAccountantStorekeeper)] public async Task<IActionResult> Update(int id, [FromBody] WarehouseRequest r) { await svc.UpdateAsync(id, r); return NoContent(); }
    [HttpDelete("{id:int}")][Authorize(Roles = Roles.AdminAccountant)] public async Task<IActionResult> Delete(int id) { await svc.DeleteAsync(id); return NoContent(); }
    [HttpPost("{id:int}/cells")][Authorize(Roles = Roles.AdminAccountantStorekeeper)] public async Task<IActionResult> AddCell(int id, [FromBody] StorageCellRequest r) { await svc.AddCellAsync(id, r); return NoContent(); }
    [HttpPut("cells/{cellId:int}")][Authorize(Roles = Roles.AdminAccountantStorekeeper)] public async Task<IActionResult> UpdateCell(int cellId, [FromBody] StorageCellRequest r) { await svc.UpdateCellAsync(cellId, r); return NoContent(); }
    [HttpDelete("cells/{cellId:int}")][Authorize(Roles = Roles.AdminAccountantStorekeeper)] public async Task<IActionResult> DeleteCell(int cellId) { await svc.DeleteCellAsync(cellId); return NoContent(); }
}

[ApiController]
[Route("api/documents")]
[Authorize]
public class DocumentController(IDocumentService svc, ICurrentUserService me) : ControllerBase
{
    [HttpGet] public async Task<IActionResult> GetList([FromQuery] DocumentFilter f) => Ok(await svc.GetListAsync(f));
    [HttpGet("{id:int}")] public async Task<IActionResult> GetById(int id) => Ok(await svc.GetByIdAsync(id));
    [HttpPost] public async Task<IActionResult> Create([FromBody] CreateDocumentRequest r) { var id = await svc.CreateAsync(r, me.UserId!.Value); return CreatedAtAction(nameof(GetById), new { id }, new { id }); }
    [HttpPut("{id:int}")] public async Task<IActionResult> Update(int id, [FromBody] UpdateDocumentRequest r) { await svc.UpdateAsync(id, r, me.UserId!.Value); return NoContent(); }
    [HttpPatch("{id:int}/complete")] public async Task<IActionResult> Complete(int id) { await svc.CompleteAsync(id, me.UserId!.Value); return NoContent(); }
    [HttpPatch("{id:int}/cancel")] public async Task<IActionResult> Cancel(int id) { await svc.CancelAsync(id, me.UserId!.Value); return NoContent(); }
    [HttpDelete("{id:int}")] public async Task<IActionResult> Delete(int id) { await svc.DeleteAsync(id, me.UserId!.Value); return NoContent(); }
    [HttpPost("{id:int}/details")] public async Task<IActionResult> AddDetail(int id, [FromBody] CreateDocumentDetailRequest r) => Ok(await svc.AddDetailAsync(id, r, me.UserId!.Value));
    [HttpPut("{id:int}/details/{did:int}")] public async Task<IActionResult> UpdateDetail(int id, int did, [FromBody] UpdateDocumentDetailRequest r) { await svc.UpdateDetailAsync(id, did, r, me.UserId!.Value); return NoContent(); }
    [HttpDelete("{id:int}/details/{did:int}")] public async Task<IActionResult> DeleteDetail(int id, int did) { await svc.DeleteDetailAsync(id, did, me.UserId!.Value); return NoContent(); }
}

[ApiController] [Route("api/inventories")] [Authorize]
public class InventoryController(IInventoryService svc, ICurrentUserService me) : ControllerBase
{
    [HttpGet] public async Task<IActionResult> GetList([FromQuery] InventoryFilter f) => Ok(await svc.GetListAsync(f));
    [HttpGet("{id:int}")] public async Task<IActionResult> GetById(int id) => Ok(await svc.GetByIdAsync(id));
    [HttpPost] public async Task<IActionResult> Start([FromBody] StartInventoryRequest r) => Ok(await svc.StartAsync(r, me.UserId!.Value));
    [HttpPatch("{id:int}/complete")] public async Task<IActionResult> Complete(int id) { await svc.CompleteAsync(id, me.UserId!.Value); return NoContent(); }
    [HttpPatch("{id:int}/cancel")] public async Task<IActionResult> Cancel(int id) { await svc.CancelAsync(id, me.UserId!.Value); return NoContent(); }
    [HttpGet("{id:int}/lines")] public async Task<IActionResult> GetLines(int id, [FromQuery] int page = 1, [FromQuery] int pageSize = 50) => Ok(await svc.GetLinesAsync(id, page, pageSize));
    [HttpPut("{id:int}/lines/{lineId:int}")] public async Task<IActionResult> UpdateLine(int id, int lineId, [FromBody] UpdateInventoryLineRequest r) { await svc.UpdateLineAsync(id, lineId, r.ActualQty, me.UserId!.Value); return NoContent(); }
}

[ApiController]
[Route("api/logs")]
[Authorize(Roles = Roles.Admin)]
public class LogController(ILogService svc) : ControllerBase
{
    [HttpGet] public async Task<IActionResult> GetLogs([FromQuery] LogFilter f) => Ok(await svc.GetLogsAsync(f));
    [HttpGet("export")] public async Task<IActionResult> Export([FromQuery] LogFilter f) { var b = await svc.ExportCsvAsync(f); return File(b, "text/csv", $"logs_{DateTime.UtcNow:yyyyMMdd}.csv"); }
}

[ApiController]
[Route("api/users")]
[Authorize]
public class UserController(IUserService svc, ICurrentUserService me) : ControllerBase
{
    [HttpGet][Authorize(Roles = Roles.Admin)] public async Task<IActionResult> GetAll([FromQuery] int page = 1, [FromQuery] int pageSize = 20, string? role = null, string? search = null) => Ok(await svc.GetAllAsync(page, pageSize, role, search));
    [HttpGet("{id:int}")][Authorize(Roles = Roles.Admin)] public async Task<IActionResult> GetById(int id) => Ok(await svc.GetByIdAsync(id));
    [HttpPost][Authorize(Roles = Roles.Admin)] public async Task<IActionResult> Create([FromBody] CreateUserRequest r) => Ok(await svc.CreateAsync(r));
    [HttpPut("{id:int}")][Authorize(Roles = Roles.Admin)] public async Task<IActionResult> Update(int id, [FromBody] UpdateUserRequest r) { await svc.UpdateAsync(id, r); return NoContent(); }
    [HttpDelete("{id:int}")][Authorize(Roles = Roles.Admin)] public async Task<IActionResult> Delete(int id) { await svc.DeleteAsync(id); return NoContent(); }
    [HttpPut("profile")] public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileRequest r) { await svc.UpdateProfileAsync(me.UserId!.Value, r); return NoContent(); }
    [HttpPost("change-password")] public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordRequest r) { await svc.ChangePasswordAsync(me.UserId!.Value, r); return NoContent(); }
}

[ApiController]
[Route("api/admin")]
[Authorize(Roles = Roles.Admin)]
public class AdminController(IDataInitializationService svc) : ControllerBase
{
    [HttpPost("load-initial-data")] public async Task<IActionResult> LoadInitialData([FromQuery] string? source) => Ok(await svc.LoadInitialDataAsync(1, source));
    [HttpPost("generate-demo-data")] public async Task<IActionResult> GenerateDemoData() { var r = await svc.GenerateDemoDataAsync(1); var v = await svc.RunValidationQueriesAsync(); return Ok(new { generated = r, validationResults = v }); }
    [HttpPost("clear-db")] public async Task<IActionResult> ClearDb() => Ok(await svc.ClearDatabaseAsync());
}

[ApiController]
[Route("api/categories")]
[Authorize]
public class CategoryController(ICategoryService svc) : ControllerBase
{
    [HttpGet] public async Task<IActionResult> GetAll([FromQuery] int page = 1, [FromQuery] int pageSize = 1000, string? search = null) => Ok(await svc.GetAllAsync(page, pageSize, search));
    [HttpGet("{id:int}")] public async Task<IActionResult> GetById(int id) => Ok(await svc.GetByIdAsync(id));
    [HttpPost][Authorize(Roles = Roles.AdminAccountant)] public async Task<IActionResult> Create([FromBody] CategoryRequest r) { var id = await svc.CreateAsync(r); return CreatedAtAction(nameof(GetById), new { id }, new { id }); }
    [HttpPut("{id:int}")][Authorize(Roles = Roles.AdminAccountant)] public async Task<IActionResult> Update(int id, [FromBody] CategoryRequest r) { await svc.UpdateAsync(id, r); return NoContent(); }
    [HttpDelete("{id:int}")][Authorize(Roles = Roles.AdminAccountant)] public async Task<IActionResult> Delete(int id) { await svc.DeleteAsync(id); return NoContent(); }
}

[ApiController]
[Route("api/counterparties")]
[Authorize]
public class CounterpartyController(ICounterpartyService svc) : ControllerBase
{
    [HttpGet] public async Task<IActionResult> GetAll([FromQuery] int page = 1, [FromQuery] int pageSize = 20, string? type = null, string? search = null) => Ok(await svc.GetAllAsync(page, pageSize, type, search));
    [HttpGet("{id:int}")] public async Task<IActionResult> GetById(int id) => Ok(await svc.GetByIdAsync(id));
    [HttpPost][Authorize(Roles = Roles.AdminAccountant)] public async Task<IActionResult> Create([FromBody] CounterpartyRequest r) { var id = await svc.CreateAsync(r); return CreatedAtAction(nameof(GetById), new { id }, new { id }); }
    [HttpPut("{id:int}")][Authorize(Roles = Roles.AdminAccountant)] public async Task<IActionResult> Update(int id, [FromBody] CounterpartyRequest r) { await svc.UpdateAsync(id, r); return NoContent(); }
    [HttpDelete("{id:int}")][Authorize(Roles = Roles.AdminAccountant)] public async Task<IActionResult> Delete(int id) { await svc.DeleteAsync(id); return NoContent(); }
}

[ApiController]
[Route("api/batches")]
[Authorize]
public class BatchController(IBatchService svc) : ControllerBase
{
    [HttpGet] public async Task<IActionResult> GetAll([FromQuery] int? productId, [FromQuery] int? warehouseId, [FromQuery] int page = 1, [FromQuery] int pageSize = 20, [FromQuery] string? search = null) => Ok(await svc.GetAllAsync(productId, warehouseId, page, pageSize, search));
    [HttpGet("{id:int}")] public async Task<IActionResult> GetById(int id) => Ok(await svc.GetByIdAsync(id));
    [HttpPost] public async Task<IActionResult> Create([FromBody] CreateBatchRequest r) => Ok(await svc.CreateAsync(r));
    [HttpDelete("{id:int}")][Authorize(Roles = Roles.Admin)] public async Task<IActionResult> Delete(int id) { await svc.DeleteAsync(id); return NoContent(); }
}

[ApiController]
[Route("api/stock")]
[Authorize]
public class StockController(IStockService svc) : ControllerBase
{
    [HttpGet] public async Task<IActionResult> GetStock([FromQuery] int? warehouseId, [FromQuery] int? productId, [FromQuery] int? cellId, [FromQuery] string? status, [FromQuery] int page = 1, [FromQuery] int pageSize = 20, string? search = null) => Ok(await svc.GetStockAsync(warehouseId, productId, cellId, status, page, pageSize, search));
    [HttpGet("low")] public async Task<IActionResult> GetLow([FromQuery] int? warehouseId, [FromQuery] int page = 1, [FromQuery] int pageSize = 10) => Ok(await svc.GetLowStockAsync(warehouseId, page, pageSize));
}

[ApiController]
[Route("api/dashboard")]
[Authorize]
public class DashboardController(IDashboardService svc) : ControllerBase
{
    [HttpGet("summary")] public async Task<IActionResult> Summary([FromQuery] int? warehouseId) => Ok(await svc.GetSummaryAsync(warehouseId));
}

[ApiController]
[Route("api/roles")]
[Authorize]
public class RoleController : ControllerBase
{
    [HttpGet] public IActionResult GetAll([FromServices] WarehouseSystem.Infrastructure.Data.AppDbContext db) => Ok(db.Roles.Select(r => new { r.Id, r.Name, r.Description }).ToList());
}

[ApiController]
[Route("api/reports")]
[Authorize(Roles = Roles.AdminAccountantStorekeeper)]
public class ReportController(IReportService svc) : ControllerBase
{
    [HttpGet("stock-summary")] public async Task<IActionResult> GetStockSummary([FromQuery] int? warehouseId, [FromQuery] string? search, [FromQuery] int? categoryId, [FromQuery] string? status, [FromQuery] int page = 1, [FromQuery] int pageSize = 20) => Ok(await svc.GetStockSummaryAsync(warehouseId, search, categoryId, status, page, pageSize));
    [HttpGet("cell-utilization")] public async Task<IActionResult> GetCellUtilization([FromQuery] int? warehouseId) => Ok(await svc.GetCellUtilizationAsync(warehouseId));
    [HttpGet("document-history")] public async Task<IActionResult> GetDocumentHistory([FromQuery] int? warehouseId, [FromQuery] DateTime? from, [FromQuery] DateTime? to, [FromQuery] int page = 1, [FromQuery] int pageSize = 20) => Ok(await svc.GetDocumentHistoryAsync(warehouseId, from, to, page, pageSize));
    [HttpGet("inventory-discrepancy/{inventoryId:int}")] public async Task<IActionResult> GetInventoryDiscrepancy(int inventoryId) => Ok(await svc.GetInventoryDiscrepancyAsync(inventoryId));
    [HttpGet("expiring-batches")] public async Task<IActionResult> GetExpiringBatches([FromQuery] int daysAhead = 30, [FromQuery] int? warehouseId = null, [FromQuery] string? search = null, [FromQuery] int? categoryId = null, [FromQuery] int page = 1, [FromQuery] int pageSize = 20) => Ok(await svc.GetExpiringBatchesAsync(daysAhead, warehouseId, search, categoryId, page, pageSize));
    [HttpGet("expired-batches")] public async Task<IActionResult> GetExpiredBatches([FromQuery] int? warehouseId = null, [FromQuery] string? search = null, [FromQuery] int? categoryId = null, [FromQuery] int page = 1, [FromQuery] int pageSize = 20) => Ok(await svc.GetExpiredBatchesReportAsync(warehouseId, search, categoryId, page, pageSize));

    [HttpGet("stock-summary/export")] public async Task<IActionResult> ExportStockSummary([FromQuery] int? warehouseId, [FromQuery] string? search, [FromQuery] int? categoryId) { var b = await svc.ExportStockSummaryCsvAsync(warehouseId, search, categoryId); return File(b, "text/csv", $"stock_{DateTime.UtcNow:yyyyMMdd}.csv"); }
    [HttpGet("document-history/export")] public async Task<IActionResult> ExportDocumentHistory([FromQuery] int? warehouseId, [FromQuery] DateTime? from, [FromQuery] DateTime? to) { var b = await svc.ExportDocumentHistoryCsvAsync(warehouseId, from, to); return File(b, "text/csv", $"history_{DateTime.UtcNow:yyyyMMdd}.csv"); }
    [HttpGet("inventory-discrepancy/{inventoryId:int}/export")] public async Task<IActionResult> ExportInventoryDiscrepancy(int inventoryId) { var b = await svc.ExportInventoryDiscrepancyCsvAsync(inventoryId); return File(b, "text/csv", $"discrepancy_{inventoryId}_{DateTime.UtcNow:yyyyMMdd}.csv"); }
    [HttpGet("expiring-batches/export")] public async Task<IActionResult> ExportExpiringBatches([FromQuery] int daysAhead = 30, [FromQuery] int? warehouseId = null, [FromQuery] string? search = null, [FromQuery] int? categoryId = null) { var b = await svc.ExportExpiringBatchesCsvAsync(daysAhead, warehouseId, search, categoryId); return File(b, "text/csv", $"expiring_{DateTime.UtcNow:yyyyMMdd}.csv"); }
    [HttpGet("expired-batches/export")] public async Task<IActionResult> ExportExpiredBatches([FromQuery] int? warehouseId = null, [FromQuery] string? search = null, [FromQuery] int? categoryId = null) { var b = await svc.ExportExpiredBatchesCsvAsync(warehouseId, search, categoryId); return File(b, "text/csv", $"expired_{DateTime.UtcNow:yyyyMMdd}.csv"); }
}
