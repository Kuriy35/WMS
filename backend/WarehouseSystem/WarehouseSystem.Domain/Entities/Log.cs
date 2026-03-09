using WarehouseSystem.Domain.Enums;

namespace WarehouseSystem.Domain.Entities;

public class Log
{
    public int Id { get; set; }
    public int? UserId { get; set; }
    public User? User { get; set; }
    public ActionType ActionType { get; set; }
    public string TableName { get; set; } = default!;
    public string RecordId { get; set; } = default!;
    public DateTime ActionTime { get; set; } = DateTime.UtcNow;
    public string? Details { get; set; }  // JSONB stored as string
    public string? IpAddress { get; set; }
}
