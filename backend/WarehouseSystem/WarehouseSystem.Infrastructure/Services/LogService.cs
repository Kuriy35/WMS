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

        if (!string.IsNullOrEmpty(filter.ActionType) && Enum.TryParse<WarehouseSystem.Domain.Enums.ActionType>(filter.ActionType, true, out var type))
            q = q.Where(l => l.ActionType == type);

        if (!string.IsNullOrEmpty(filter.TableName))
        {
            var tn = filter.TableName.ToLower();
            q = q.Where(l => l.TableName.ToLower().Contains(tn));
        }

        if (filter.DateFrom.HasValue)
        {
            var df = filter.DateFrom.Value;
            if (df.Kind == DateTimeKind.Unspecified) df = DateTime.SpecifyKind(df, DateTimeKind.Utc);
            q = q.Where(l => l.ActionTime >= df);
        }
        if (filter.DateTo.HasValue)
        {
            var dt = filter.DateTo.Value;
            if (dt.Kind == DateTimeKind.Unspecified) dt = DateTime.SpecifyKind(dt, DateTimeKind.Utc);
            q = q.Where(l => l.ActionTime <= dt);
        }
        if (!string.IsNullOrEmpty(filter.SearchQuery))
        {
            var search = filter.SearchQuery.ToLower();
            // JSONB Details requires casting to text if we want to use string functions like Lower()/Contains()
            // Otherwise we just do a contains check if supported or skip lowering.
            q = q.Where(l => (l.Details != null && l.Details.Contains(search))
                          || (l.IpAddress != null && l.IpAddress.ToLower().Contains(search))
                          || (l.User != null && l.User.FullName.ToLower().Contains(search)));
        }

        var total = await q.CountAsync();
        var page     = filter.Page     < 1 ? 1 : filter.Page;
        var pageSize = filter.PageSize < 1 ? 50 : filter.PageSize;

        var rawItems = await q
            .OrderByDescending(l => l.ActionTime)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(l => new {
                l.Id,
                l.UserId,
                UserFullName = l.User != null ? l.User.FullName : null,
                l.ActionType,
                l.TableName,
                l.RecordId,
                l.ActionTime,
                l.IpAddress,
                l.Details
            })
            .ToListAsync();

        var items = rawItems.Select(l => new LogItemDto(
            l.Id,
            l.UserId,
            l.UserFullName,
            l.ActionType.ToString(),
            l.TableName,
            l.RecordId,
            l.ActionTime,
            l.IpAddress,
            l.Details)).ToList();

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
