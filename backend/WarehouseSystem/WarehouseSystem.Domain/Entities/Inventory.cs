using WarehouseSystem.Domain.Enums;

namespace WarehouseSystem.Domain.Entities;

public class Inventory
{
    public int Id { get; set; }
    public int WarehouseId { get; set; }
    public Warehouse Warehouse { get; set; } = default!;
    public DateTime DateStarted { get; set; }
    public DateTime? DateCompleted { get; set; }
    public InventoryStatus Status { get; set; } = InventoryStatus.InProgress;
    public int UserId { get; set; }
    public User User { get; set; } = default!;
    public string? Notes { get; set; }

    public ICollection<InventoryLine> Lines { get; set; } = [];
}
