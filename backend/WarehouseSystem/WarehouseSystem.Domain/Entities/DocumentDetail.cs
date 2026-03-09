namespace WarehouseSystem.Domain.Entities;

public class DocumentDetail
{
    public int Id { get; set; }
    public int DocumentId { get; set; }
    public Document Document { get; set; } = default!;
    public int BatchId { get; set; }
    public Batch Batch { get; set; } = default!;
    public int? CellSrcId { get; set; }
    public StorageCell? CellSrc { get; set; }
    public int? CellDstId { get; set; }
    public StorageCell? CellDst { get; set; }
    public decimal Quantity { get; set; }
    public decimal PricePerUnit { get; set; }
}
