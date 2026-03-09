using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WarehouseSystem.Application.DTOs.Warehouses;
using WarehouseSystem.Application.Interfaces;

namespace WarehouseSystem.API.Controllers;

[ApiController]
[Route("api/warehouses")]
[Authorize]
public class WarehouseController(IWarehouseService svc, IStockService stock) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] int page = 1, 
        [FromQuery] int pageSize = 20,
        [FromQuery] string? city = null,
        [FromQuery] int? managerId = null,
        [FromQuery] string? occupancy = null,
        [FromQuery] string? search = null) =>
        Ok(await svc.GetAllAsync(page, pageSize, city, managerId, occupancy, search));

    [HttpGet("cities")]
    public async Task<IActionResult> GetCities() => Ok(await svc.GetCitiesAsync());

    [HttpGet("storekeepers")]
    public async Task<IActionResult> GetStorekeepers() => Ok(await svc.GetStorekeepersAsync());

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id) => Ok(await svc.GetByIdAsync(id));

    [HttpGet("{id:int}/stock")]
    public async Task<IActionResult> GetStock(int id, [FromQuery] int page = 1, [FromQuery] int pageSize = 20, [FromQuery] string? search = null, [FromQuery] string? status = null) =>
        Ok(await stock.GetStockAsync(id, null, null, status, page, pageSize, search));

    [HttpGet("{id:int}/cell-loads")]
    public async Task<IActionResult> GetCellLoads(int id) =>
        Ok(await stock.GetCellLoadsAsync(id));

    [HttpGet("{id:int}/inventory")]
    public async Task<IActionResult> GetInventory(int id, [FromQuery] string? search = null) =>
        Ok(await stock.GetCellInventoryAsync(id, search));

    [HttpPost]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> Create([FromBody] CreateWarehouseRequest request)
    {
        var id = await svc.CreateAsync(request);
        return CreatedAtAction(nameof(GetById), new { id }, new { id });
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateWarehouseRequest request)
    {
        await svc.UpdateAsync(id, request);
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> Delete(int id)
    {
        await svc.DeleteAsync(id);
        return NoContent();
    }

    // Cell Management
    [HttpPost("{id:int}/cells")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> AddCell(int id, [FromBody] CreateStorageCellRequest request)
    {
        await svc.AddCellAsync(id, request);
        return NoContent();
    }

    [HttpPut("cells/{cellId:int}")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> UpdateCell(int cellId, [FromBody] UpdateStorageCellRequest request)
    {
        await svc.UpdateCellAsync(cellId, request);
        return NoContent();
    }

    [HttpDelete("cells/{cellId:int}")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> DeleteCell(int cellId)
    {
        await svc.DeleteCellAsync(cellId);
        return NoContent();
    }
}
