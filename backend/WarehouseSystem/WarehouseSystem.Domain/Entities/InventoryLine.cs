namespace WarehouseSystem.Domain.Entities;

public class InventoryLine
{
    public int Id { get; set; }
    public int InventoryId { get; set; }
    public Inventory Inventory { get; set; } = default!;
    public int BatchId { get; set; }
    public Batch Batch { get; set; } = default!;
    public int CellId { get; set; }
    public StorageCell Cell { get; set; } = default!;
    public decimal ExpectedQty { get; set; }
    public decimal? ActualQty { get; set; }
    /// <summary>
    /// GENERATED ALWAYS AS (actual_qty - expected_qty) STORED in PostgreSQL.
    /// Never set this manually — EF is configured with HasComputedColumnSql.
    /// </summary>
    public decimal? Discrepancy { get; set; }
}
