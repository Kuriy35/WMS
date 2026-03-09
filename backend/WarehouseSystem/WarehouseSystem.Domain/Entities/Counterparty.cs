using WarehouseSystem.Domain.Enums;

namespace WarehouseSystem.Domain.Entities;

public class Counterparty
{
    public int Id { get; set; }
    public string Name { get; set; } = default!;
    public CounterpartyType Type { get; set; }
    public string? ContactPerson { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Address { get; set; }
    public bool IsDeleted { get; set; } = false;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
