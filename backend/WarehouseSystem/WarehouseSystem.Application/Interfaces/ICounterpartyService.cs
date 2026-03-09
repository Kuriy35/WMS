using WarehouseSystem.Application.DTOs.Common;
using WarehouseSystem.Application.DTOs.Counterparties;

namespace WarehouseSystem.Application.Interfaces;

public interface ICounterpartyService
{
    Task<PagedResponse<CounterpartyResponse>> GetAllAsync(int page, int pageSize, string? type, string? search = null);
    Task<CounterpartyResponse> GetByIdAsync(int id);
    Task<int> CreateAsync(CreateCounterpartyRequest request);
    Task UpdateAsync(int id, UpdateCounterpartyRequest request);
    Task DeleteAsync(int id);
}
