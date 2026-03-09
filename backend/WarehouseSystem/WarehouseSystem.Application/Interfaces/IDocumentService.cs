using WarehouseSystem.Application.DTOs.Common;
using WarehouseSystem.Application.DTOs.Documents;

namespace WarehouseSystem.Application.Interfaces;

public interface IDocumentService
{
    Task<PagedResponse<DocumentSummary>> GetListAsync(DocumentFilter filter);
    Task<DocumentDetailResponse> GetByIdAsync(int id);
    Task<int> CreateAsync(CreateDocumentRequest request, int userId);
    Task UpdateAsync(int id, UpdateDocumentRequest request, int currentUserId);
    Task CompleteAsync(int id, int currentUserId);
    Task CancelAsync(int id, int currentUserId);
    Task DeleteAsync(int id, int currentUserId);
    Task<int> AddDetailAsync(int docId, CreateDocumentDetailRequest request, int currentUserId);
    Task UpdateDetailAsync(int docId, int detailId, UpdateDocumentDetailRequest request, int currentUserId);
    Task DeleteDetailAsync(int docId, int detailId, int currentUserId);
}
