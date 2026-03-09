namespace WarehouseSystem.Domain.Entities;

public class StorageCell
{
    public int Id { get; set; }
    public int WarehouseId { get; set; }
    public Warehouse Warehouse { get; set; } = default!;
    public string Name { get; set; } = default!;
    public decimal MaxCapacity { get; set; }

    public ICollection<Stock> Stocks { get; set; } = [];
}
