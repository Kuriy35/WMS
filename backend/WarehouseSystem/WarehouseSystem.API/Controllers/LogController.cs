using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WarehouseSystem.Application.DTOs.Logs;
using WarehouseSystem.Application.Interfaces;

namespace WarehouseSystem.API.Controllers;

[ApiController]
[Route("api/logs")]
[Authorize(Roles = "admin")]
public class LogController(ILogService svc) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetLogs([FromQuery] LogFilter filter) =>
        Ok(await svc.GetLogsAsync(filter));

    [HttpGet("export")]
    public async Task<IActionResult> Export([FromQuery] LogFilter filter)
    {
        var bytes = await svc.ExportCsvAsync(filter);
        return File(bytes, "text/csv; charset=utf-8", $"audit_log_{DateTime.UtcNow:yyyyMMdd_HHmm}.csv");
    }
}
