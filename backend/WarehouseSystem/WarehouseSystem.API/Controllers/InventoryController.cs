using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WarehouseSystem.Application.DTOs.Inventory;
using WarehouseSystem.Application.Interfaces;

namespace WarehouseSystem.API.Controllers;

[ApiController]
[Route("api/inventories")]
[Authorize]
public class InventoryController(IInventoryService svc, ICurrentUserService me) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetList([FromQuery] InventoryFilter filter) =>
        Ok(await svc.GetListAsync(filter));

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id) => Ok(await svc.GetByIdAsync(id));

    [HttpPost]
    public async Task<IActionResult> Start([FromBody] StartInventoryRequest request)
    {
        var id = await svc.StartAsync(request, me.UserId!.Value);
        return CreatedAtAction(nameof(GetById), new { id }, new { id });
    }

    [HttpPatch("{id:int}/complete")]
    public async Task<IActionResult> Complete(int id)
    {
        await svc.CompleteAsync(id, me.UserId!.Value);
        return NoContent();
    }

    [HttpPatch("{id:int}/cancel")]
    public async Task<IActionResult> Cancel(int id)
    {
        await svc.CancelAsync(id, me.UserId!.Value);
        return NoContent();
    }

    [HttpGet("{id:int}/lines")]
    public async Task<IActionResult> GetLines(int id, [FromQuery] int page = 1, [FromQuery] int pageSize = 50) =>
        Ok(await svc.GetLinesAsync(id, page, pageSize));

    [HttpPut("{id:int}/lines/{lid:int}")]
    public async Task<IActionResult> UpdateLine(int id, int lid, [FromBody] UpdateLineRequest request)
    {
        await svc.UpdateLineAsync(id, lid, request.ActualQty, me.UserId!.Value);
        return NoContent();
    }
}

public record UpdateLineRequest(decimal ActualQty);
