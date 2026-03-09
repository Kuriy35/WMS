using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WarehouseSystem.Application.DTOs.Documents;
using WarehouseSystem.Application.Interfaces;

namespace WarehouseSystem.API.Controllers;

[ApiController]
[Route("api/documents")]
[Authorize]
public class DocumentController(IDocumentService svc, ICurrentUserService me) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetList([FromQuery] DocumentFilter filter) =>
        Ok(await svc.GetListAsync(filter));

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id) =>
        Ok(await svc.GetByIdAsync(id));

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateDocumentRequest request)
    {
        var id = await svc.CreateAsync(request, me.UserId!.Value);
        return CreatedAtAction(nameof(GetById), new { id }, new { id });
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateDocumentRequest request)
    {
        await svc.UpdateAsync(id, request, me.UserId!.Value);
        return NoContent();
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

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        await svc.DeleteAsync(id, me.UserId!.Value);
        return NoContent();
    }

    [HttpPost("{id:int}/details")]
    public async Task<IActionResult> AddDetail(int id, [FromBody] CreateDocumentDetailRequest request)
    {
        var detailId = await svc.AddDetailAsync(id, request, me.UserId!.Value);
        return CreatedAtAction(nameof(GetById), new { id }, new { id = detailId });
    }

    [HttpPut("{id:int}/details/{did:int}")]
    public async Task<IActionResult> UpdateDetail(int id, int did, [FromBody] UpdateDocumentDetailRequest request)
    {
        await svc.UpdateDetailAsync(id, did, request, me.UserId!.Value);
        return NoContent();
    }

    [HttpDelete("{id:int}/details/{did:int}")]
    public async Task<IActionResult> DeleteDetail(int id, int did)
    {
        await svc.DeleteDetailAsync(id, did, me.UserId!.Value);
        return NoContent();
    }
}
