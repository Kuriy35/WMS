using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WarehouseSystem.Application.DTOs.Products;
using WarehouseSystem.Application.Interfaces;

namespace WarehouseSystem.API.Controllers;

[ApiController]
[Route("api/products")]
[Authorize]
public class ProductController(IProductService svc) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] int page = 1, [FromQuery] int pageSize = 20,
        [FromQuery] int? categoryId = null, [FromQuery] string? search = null, [FromQuery] string? status = null) =>
        Ok(await svc.GetAllAsync(page, pageSize, categoryId, search, status));

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id) => Ok(await svc.GetByIdAsync(id));

    [HttpGet("by-barcode/{barcode}")]
    public async Task<IActionResult> ByBarcode(string barcode)
    {
        var p = await svc.GetByBarcodeAsync(barcode);
        return p is null ? NotFound() : Ok(p);
    }

    [HttpGet("{id:int}/batches")]
    public async Task<IActionResult> GetBatches(int id) => Ok(await svc.GetBatchesAsync(id));

    [HttpGet("{id:int}/full")]
    [HttpGet("{id:int}/details")]
    public async Task<IActionResult> GetFull(int id) => Ok(await svc.GetFullDetailAsync(id));

    [HttpPost]
    [Authorize(Roles = "admin,accountant")]
    public async Task<IActionResult> Create([FromBody] CreateProductRequest request)
    {
        var id = await svc.CreateAsync(request);
        return CreatedAtAction(nameof(GetById), new { id }, new { id });
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "admin,accountant")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateProductRequest request)
    {
        await svc.UpdateAsync(id, request);
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "admin,accountant")]
    public async Task<IActionResult> Delete(int id)
    {
        await svc.DeleteAsync(id);
        return NoContent();
    }
}
