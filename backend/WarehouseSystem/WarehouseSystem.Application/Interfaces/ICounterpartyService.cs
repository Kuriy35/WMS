using WarehouseSystem.Application.DTOs;

namespace WarehouseSystem.Application.Interfaces;

public interface ICounterpartyService
{
    Task<PagedResponse<CounterpartyResponse>> GetAllAsync(int page, int pageSize, string? type, string? search = null);
    Task<CounterpartyResponse> GetByIdAsync(int id);
    Task<int> CreateAsync(CounterpartyRequest request);
    Task UpdateAsync(int id, CounterpartyRequest request);
    Task DeleteAsync(int id);
}
