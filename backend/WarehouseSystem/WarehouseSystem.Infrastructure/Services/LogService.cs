using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using WarehouseSystem.Application.DTOs.Logs;
using WarehouseSystem.Application.Interfaces;
using WarehouseSystem.Infrastructure.Data;

namespace WarehouseSystem.Infrastructure.Services;

public class LogService(AppDbContext db) : ILogService
{
    public async Task<LogListResponse> GetLogsAsync(LogFilter filter)
    {
        var q = db.Logs.Include(l => l.User).AsQueryable();

        if (filter.UserId.HasValue)
            q = q.Where(l => l.UserId == filter.UserId);
        if (!string.IsNullOrEmpty(filter.ActionType))
            q = q.Where(l => l.ActionType.ToString().ToLower() == filter.ActionType.ToLower());
        if (!string.IsNullOrEmpty(filter.TableName))
            q = q.Where(l => l.TableName.ToLower().Contains(filter.TableName.ToLower()));
        if (filter.DateFrom.HasValue)
            q = q.Where(l => l.ActionTime >= filter.DateFrom);
        if (filter.DateTo.HasValue)
            q = q.Where(l => l.ActionTime <= filter.DateTo);
        if (!string.IsNullOrEmpty(filter.SearchQuery))
        {
            var search = filter.SearchQuery.ToLower();
            q = q.Where(l => (l.User != null && l.User.FullName.ToLower().Contains(search))
                          || (l.Details != null && l.Details.ToLower().Contains(search)));
        }

        var total = await q.CountAsync();
        var page     = filter.Page     < 1 ? 1 : filter.Page;
        var pageSize = filter.PageSize < 1 ? 50 : filter.PageSize;

        var items = await q
            .OrderByDescending(l => l.ActionTime)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(l => new LogItemDto(
                l.Id,
                l.UserId,
                l.User != null ? l.User.FullName : null,
                l.ActionType.ToString(),
                l.TableName,
                l.RecordId,
                l.ActionTime,
                l.IpAddress,
                l.Details))
            .ToListAsync();

        return new LogListResponse(items, total, page, pageSize);
    }

    public async Task<byte[]> ExportCsvAsync(LogFilter filter)
    {
        // Fetch without paging for export
        var noPageFilter = filter with { Page = 1, PageSize = int.MaxValue };
        var result = await GetLogsAsync(noPageFilter);

        var sb = new StringBuilder();
        sb.AppendLine("ID,Time,User,Action,Table,RecordID,IP");
        foreach (var l in result.Items)
        {
            sb.AppendLine($"{l.Id},{l.ActionTime:yyyy-MM-dd HH:mm:ss}," +
                          $"\"{EscapeCsv(l.UserFullName ?? "system")}\"," +
                          $"{l.ActionType},{l.TableName},{l.RecordId}," +
                          $"\"{EscapeCsv(l.IpAddress ?? "")}\"");
        }

        // UTF-8 BOM
        return Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
    }

    private static string EscapeCsv(string s) => s.Replace("\"", "\"\"");
}
