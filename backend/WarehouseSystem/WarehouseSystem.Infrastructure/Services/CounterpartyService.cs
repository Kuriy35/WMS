using Microsoft.EntityFrameworkCore;
using WarehouseSystem.Application.DTOs.Common;
using WarehouseSystem.Application.DTOs.Counterparties;
using WarehouseSystem.Application.Interfaces;
using WarehouseSystem.Domain.Entities;
using WarehouseSystem.Domain.Enums;
using WarehouseSystem.Infrastructure.Data;

namespace WarehouseSystem.Infrastructure.Services;

public class CounterpartyService(AppDbContext db) : ICounterpartyService
{
    public async Task<PagedResponse<CounterpartyResponse>> GetAllAsync(int page, int pageSize, string? type, string? search = null)
    {
        var q = db.Counterparties.AsQueryable();
        if (type is not null && Enum.TryParse<CounterpartyType>(type, true, out var parsedType))
            q = q.Where(c => c.Type == parsedType);

        if (!string.IsNullOrEmpty(search))
        {
            var s = search.ToLower();
            q = q.Where(c => c.Name.ToLower().Contains(s) || 
                             (c.ContactPerson != null && c.ContactPerson.ToLower().Contains(s)) ||
                             (c.Email != null && c.Email.ToLower().Contains(s)));
        }

        var totalCount = await q.CountAsync();
        var dbItems = await q.OrderBy(c => c.Name).Skip((page - 1) * pageSize).Take(pageSize)
            .Select(c => new { c.Id, c.Name, c.Type, c.ContactPerson, c.Phone, c.Email, c.Address })
            .ToListAsync();
        
        var items = dbItems.Select(c => new CounterpartyResponse(c.Id, c.Name, c.Type.ToString().ToLower(), c.ContactPerson, c.Phone, c.Email, c.Address));
        
        return new PagedResponse<CounterpartyResponse>(items, totalCount, page, pageSize);
    }

    public async Task<CounterpartyResponse> GetByIdAsync(int id)
    {
        var c = await db.Counterparties.FindAsync(id) ?? throw new KeyNotFoundException($"Counterparty {id} not found.");
        return new CounterpartyResponse(c.Id, c.Name, c.Type.ToString().ToLower(), c.ContactPerson, c.Phone, c.Email, c.Address);
    }

    public async Task<int> CreateAsync(CreateCounterpartyRequest request)
    {
        var c = new Counterparty
        {
            Name = request.Name, Type = Enum.Parse<CounterpartyType>(request.Type, true),
            ContactPerson = request.ContactPerson, Phone = request.Phone,
            Email = request.Email, Address = request.Address
        };
        db.Counterparties.Add(c);
        await db.SaveChangesAsync();
        return c.Id;
    }

    public async Task UpdateAsync(int id, UpdateCounterpartyRequest request)
    {
        var c = await db.Counterparties.FindAsync(id) ?? throw new KeyNotFoundException($"Counterparty {id} not found.");
        c.Name = request.Name; c.Type = Enum.Parse<CounterpartyType>(request.Type, true);
        c.ContactPerson = request.ContactPerson; c.Phone = request.Phone;
        c.Email = request.Email; c.Address = request.Address;
        await db.SaveChangesAsync();
    }

    public async Task DeleteAsync(int id)
    {
        var c = await db.Counterparties.FindAsync(id) ?? throw new KeyNotFoundException($"Counterparty {id} not found.");
        c.IsDeleted = true;
        await db.SaveChangesAsync();
    }
}
