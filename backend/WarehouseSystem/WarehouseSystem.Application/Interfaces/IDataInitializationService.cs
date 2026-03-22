using System.Text.Json;
using WarehouseSystem.Domain.Entities;

namespace WarehouseSystem.Application.Interfaces;

public interface IDataInitializationService
{
    Task<object> LoadInitialDataAsync(int adminUserId, string? source = null);
    Task<object> GenerateDemoDataAsync(int adminUserId);
    Task<object> ClearDatabaseAsync();
    Task<object> RunValidationQueriesAsync();
}
