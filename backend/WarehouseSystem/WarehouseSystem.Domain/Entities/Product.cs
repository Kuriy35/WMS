using WarehouseSystem.Domain.Enums;

namespace WarehouseSystem.Domain.Entities;

public class Product
{
    public int Id { get; set; }
    public string Name { get; set; } = default!;
    public string Sku { get; set; } = default!;
    public string? Barcode { get; set; }
    public ProductUnit Unit { get; set; }
    public decimal UnitVolume { get; set; }
    public decimal MinStockLevel { get; set; }
    public int CategoryId { get; set; }
    public Category Category { get; set; } = default!;
    public string? Description { get; set; }
    public bool IsDeleted { get; set; } = false;

    public ICollection<Batch> Batches { get; set; } = [];
}
