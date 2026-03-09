namespace WarehouseSystem.Application.DTOs.Warehouses;

public record WarehouseSummary(int Id, string Name, string City, string Address, decimal TotalCapacity, string? ManagerName, int CellsCount, decimal TotalLoad, decimal OccupancyRate);
public record ManagerRef(int Id, string FullName);
public record StorageCellSummary(int Id, string Name, decimal MaxCapacity, int WarehouseId);
public record StorageCellDetailResponse(int Id, string Name, decimal MaxCapacity, WarehouseRef Warehouse, decimal CurrentLoad, decimal FreeCapacity);
public record WarehouseRef(int Id, string Name);
public record WarehouseDetailResponse(int Id, string Name, string Address, string City, decimal TotalCapacity, ManagerRef? Manager, IEnumerable<StorageCellSummary> Cells);
public record CreateWarehouseRequest(string Name, string Address, string City, int? ManagerId, IEnumerable<CreateStorageCellRequest>? Cells);
public record UpdateWarehouseRequest(string Name, string Address, string City, int? ManagerId, IEnumerable<CreateStorageCellRequest>? Cells);
public record CreateStorageCellRequest(string Name, decimal MaxCapacity);
public record UpdateStorageCellRequest(string Name, decimal MaxCapacity);
