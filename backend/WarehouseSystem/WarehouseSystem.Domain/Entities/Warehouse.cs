namespace WarehouseSystem.Domain.Entities;

public class Warehouse
{
    public int Id { get; set; }
    public string Name { get; set; } = default!;
    public string Address { get; set; } = default!;
    public string City { get; set; } = default!;
    public int? ManagerId { get; set; }
    public User? Manager { get; set; }
    public bool IsDeleted { get; set; } = false;

    public ICollection<StorageCell> Cells { get; set; } = [];
}
