using WarehouseSystem.Application.DTOs;

namespace WarehouseSystem.Application.Interfaces;

public interface ILogService
{
    Task<LogListResponse> GetLogsAsync(LogFilter filter);
    Task<byte[]> ExportCsvAsync(LogFilter filter);
}
