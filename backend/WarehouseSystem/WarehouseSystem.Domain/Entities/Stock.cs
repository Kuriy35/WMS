namespace WarehouseSystem.Domain.Entities;

/// <summary>
/// Composite PK: (BatchId, CellId). Configured in EF via HasKey(s => new { s.BatchId, s.CellId }).
/// </summary>
public class Stock
{
    public int BatchId { get; set; }
    public Batch Batch { get; set; } = default!;
    public int CellId { get; set; }
    public StorageCell Cell { get; set; } = default!;
    public decimal Quantity { get; set; }
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
