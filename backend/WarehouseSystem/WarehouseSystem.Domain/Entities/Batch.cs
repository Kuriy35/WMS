namespace WarehouseSystem.Domain.Entities;

public class Batch
{
    public int Id { get; set; }
    public int ProductId { get; set; }
    public Product Product { get; set; } = default!;
    public decimal PurchasePrice { get; set; }
    public DateOnly? ManufactureDate { get; set; }
    public DateOnly? ExpiryDate { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public decimal ReservedQuantity { get; set; } = 0;

    public ICollection<Stock> Stocks { get; set; } = [];
}
