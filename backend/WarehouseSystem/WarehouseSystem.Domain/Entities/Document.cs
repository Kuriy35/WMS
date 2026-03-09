using WarehouseSystem.Domain.Enums;

namespace WarehouseSystem.Domain.Entities;

/// <summary>
/// 10-field constraint: closed_at replaces completed_at + cancelled_at; no updated_at; no write_off_reason (use Notes).
/// </summary>
public class Document
{
    public int Id { get; set; }
    public DocumentType Type { get; set; }
    public DocumentStatus Status { get; set; } = DocumentStatus.Draft;
    public DateTime DateCreated { get; set; } = DateTime.UtcNow;
    public DateTime? ClosedAt { get; set; }
    public int? WarehouseSrcId { get; set; }
    public Warehouse? WarehouseSrc { get; set; }
    public int? WarehouseDstId { get; set; }
    public Warehouse? WarehouseDst { get; set; }
    public int? CounterpartyId { get; set; }
    public Counterparty? Counterparty { get; set; }
    public int UserId { get; set; }
    public User User { get; set; } = default!;
    public string? Notes { get; set; }

    public ICollection<DocumentDetail> Details { get; set; } = [];
}
