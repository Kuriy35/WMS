using WarehouseSystem.Application.DTOs.Logs;

namespace WarehouseSystem.Application.Interfaces;

public interface ILogService
{
    Task<LogListResponse> GetLogsAsync(LogFilter filter);
    Task<byte[]> ExportCsvAsync(LogFilter filter);
}
