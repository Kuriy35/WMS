using System.Text.Json;

namespace WarehouseSystem.Application.DTOs.Logs;

public record LogItemDto(
    int Id,
    int? UserId,
    string? UserFullName,
    string ActionType,
    string TableName,
    string RecordId,
    DateTime ActionTime,
    string? IpAddress,
    string? Details);

public record LogListResponse(
    IEnumerable<LogItemDto> Items,
    int TotalCount,
    int Page,
    int PageSize);

public record LogFilter(
    int? UserId,
    string? ActionType,
    string? TableName,
    DateTime? DateFrom,
    DateTime? DateTo,
    string? SearchQuery,
    int Page = 1,
    int PageSize = 50);
