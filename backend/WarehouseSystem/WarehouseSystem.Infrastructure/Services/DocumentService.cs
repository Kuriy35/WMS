using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using NpgsqlTypes;
using WarehouseSystem.Application.DTOs.Common;
using WarehouseSystem.Application.DTOs.Documents;
using WarehouseSystem.Application.Interfaces;
using WarehouseSystem.Domain.Entities;
using WarehouseSystem.Domain.Enums;
using WarehouseSystem.Infrastructure.Data;
using DocumentDetailEntity = WarehouseSystem.Domain.Entities.DocumentDetail;
using DocumentDetailDto = WarehouseSystem.Application.DTOs.Documents.DocumentDetailDto;

namespace WarehouseSystem.Infrastructure.Services;

public class DocumentService(AppDbContext db) : IDocumentService
{
    public async Task<PagedResponse<DocumentSummary>> GetListAsync(DocumentFilter filter)
    {
        var q = db.Documents
            .Include(d => d.WarehouseSrc)
            .Include(d => d.WarehouseDst)
            .Include(d => d.Counterparty)
            .Include(d => d.User)
            .AsQueryable();

        if (!string.IsNullOrEmpty(filter.Type) && Enum.TryParse<DocumentType>(filter.Type, true, out var parsedType))
            q = q.Where(d => d.Type == parsedType);
        if (!string.IsNullOrEmpty(filter.Status) && Enum.TryParse<DocumentStatus>(filter.Status, true, out var parsedStatus))
            q = q.Where(d => d.Status == parsedStatus);
        if (filter.WarehouseId.HasValue)
            q = q.Where(d => d.WarehouseSrcId == filter.WarehouseId || d.WarehouseDstId == filter.WarehouseId);
        if (filter.CounterpartyId.HasValue)
            q = q.Where(d => d.CounterpartyId == filter.CounterpartyId);
        if (filter.DateFrom.HasValue)
            q = q.Where(d => d.DateCreated >= filter.DateFrom);
        if (filter.DateTo.HasValue)
            q = q.Where(d => d.DateCreated <= filter.DateTo);

        if (!string.IsNullOrEmpty(filter.Search))
        {
            var s = filter.Search.ToLower();
            q = q.Where(d => (d.WarehouseSrc != null && d.WarehouseSrc.Name.ToLower().Contains(s)) || 
                             (d.WarehouseDst != null && d.WarehouseDst.Name.ToLower().Contains(s)) || 
                             (d.Counterparty != null && d.Counterparty.Name.ToLower().Contains(s)) || 
                             d.User.FullName.ToLower().Contains(s) ||
                             d.Id.ToString().Contains(s));
        }

        var total = await q.CountAsync();

        var page     = filter.Page     < 1 ? 1 : filter.Page;
        var pageSize = filter.PageSize < 1 ? 20 : filter.PageSize;

        var items = await q
            .OrderByDescending(d => d.DateCreated)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(d => new { d.Id, d.Type, d.Status, d.DateCreated, d.ClosedAt,
                Src = d.WarehouseSrc != null ? d.WarehouseSrc.Name : null,
                Dst = d.WarehouseDst != null ? d.WarehouseDst.Name : null,
                Cp  = d.Counterparty != null ? d.Counterparty.Name : null,
                User = d.User.FullName })
            .ToListAsync();

        var summaries = items.Select(d => new DocumentSummary(
                d.Id, d.Type.ToString().ToLower(), d.Status.ToString().ToLower(),
                d.DateCreated, d.ClosedAt, d.Src, d.Dst, d.Cp, d.User))
            .ToList();

        return new PagedResponse<DocumentSummary>(summaries, total, page, pageSize);
    }

    public async Task<DocumentDetailResponse> GetByIdAsync(int id)
    {
        var d = await db.Documents
            .Include(d => d.WarehouseSrc)
            .Include(d => d.WarehouseDst)
            .Include(d => d.Counterparty)
            .Include(d => d.User)
            .Include(d => d.Details)
                .ThenInclude(dd => dd.Batch).ThenInclude(b => b.Product)
            .Include(d => d.Details)
                .ThenInclude(dd => dd.CellSrc)
            .Include(d => d.Details)
                .ThenInclude(dd => dd.CellDst)
            .FirstOrDefaultAsync(d => d.Id == id)
            ?? throw new KeyNotFoundException($"Document {id} not found.");

        return MapDetail(d);
    }

    public async Task<int> CreateAsync(CreateDocumentRequest request, int userId)
    {
        var type = request.Type.ToLower();

        // ── INBOUND: create batches first, then call the stored proc ──────────
        if (type == "inbound")
        {
            var inboundLines = request.InboundDetails?.ToList();
            if (inboundLines == null || inboundLines.Count == 0)
                throw new InvalidOperationException("Inbound document requires at least one product line.");

            if (!request.WarehouseDstId.HasValue)
                throw new InvalidOperationException("Inbound document requires a destination warehouse.");
            if (!request.CounterpartyId.HasValue)
                throw new InvalidOperationException("Inbound document requires a counterparty (supplier).");

            // Create batches within a transaction, build the details list
            await using var tx = await db.Database.BeginTransactionAsync();
            try
            {
                // Insert the document header
                var doc = new Document
                {
                    Type            = DocumentType.Inbound,
                    Status          = DocumentStatus.Draft,
                    DateCreated     = DateTime.UtcNow,
                    WarehouseSrcId  = null,   // inbound: no source warehouse
                    WarehouseDstId  = request.WarehouseDstId,
                    CounterpartyId  = request.CounterpartyId,
                    UserId          = userId,
                    Notes           = request.Notes
                };
                db.Documents.Add(doc);
                await db.SaveChangesAsync();

                foreach (var line in inboundLines)
                {
                    // Create a new batch for each line
                    var batch = new Batch
                    {
                        ProductId      = line.ProductId,
                        PurchasePrice  = line.PurchasePrice,
                        ManufactureDate = line.ManufactureDate,
                        ExpiryDate     = line.ExpiryDate,
                        CreatedAt      = DateTime.UtcNow
                    };
                    db.Batches.Add(batch);
                    await db.SaveChangesAsync(); // get batch.Id

                    var detail = new DocumentDetailEntity
                    {
                        DocumentId   = doc.Id,
                        BatchId      = batch.Id,
                        CellSrcId    = null,
                        CellDstId    = line.CellDstId,
                        Quantity     = line.Quantity,
                        PricePerUnit = line.PurchasePrice
                    };
                    db.DocumentDetails.Add(detail);
                }

                await db.SaveChangesAsync();
                await tx.CommitAsync();
                return doc.Id;
            }
            catch
            {
                await tx.RollbackAsync();
                throw;
            }
        }

        // ── NON-INBOUND: delegate to stored proc ──────────────────────────────
        if (!request.Details.Any())
            throw new InvalidOperationException("Document must contain at least one detail line.");

        var detailsJson = JsonSerializer.Serialize(request.Details.Select(x => new
        {
            batchId      = x.BatchId,
            cellSrcId    = x.CellSrcId,
            cellDstId    = x.CellDstId,
            quantity     = x.Quantity,
            pricePerUnit = x.PricePerUnit
        }));

        var jsonParam = new NpgsqlParameter("p6", NpgsqlDbType.Jsonb) { Value = detailsJson };

        var result = await db.Database
            .SqlQueryRaw<int>(
                "SELECT sp_create_document(@p0::document_type, @p1, @p2, @p3, @p4, @p5, @p6) AS \"Value\"",
                type,
                (object?)request.WarehouseSrcId ?? DBNull.Value,
                (object?)request.WarehouseDstId ?? DBNull.Value,
                (object?)request.CounterpartyId ?? DBNull.Value,
                userId,
                (object?)request.Notes ?? DBNull.Value,
                jsonParam)
            .FirstAsync();

        return result;
    }

    public async Task UpdateAsync(int id, UpdateDocumentRequest request, int currentUserId)
    {
        var doc = await GetDraftOrThrowAsync(id);
        doc.WarehouseSrcId  = request.WarehouseSrcId;
        doc.WarehouseDstId  = request.WarehouseDstId;
        doc.CounterpartyId  = request.CounterpartyId;
        doc.Notes           = request.Notes;
        await db.SaveChangesAsync();
    }

    public async Task CompleteAsync(int id, int currentUserId)
    {
        // Validate the document has at least one detail line before completing
        var doc = await db.Documents
            .Include(d => d.Details)
            .FirstOrDefaultAsync(d => d.Id == id)
            ?? throw new KeyNotFoundException($"Document {id} not found.");

        if (doc.Status != DocumentStatus.Draft)
            throw new InvalidOperationException("Only draft documents can be completed.");

        if (!doc.Details.Any())
            throw new InvalidOperationException("Cannot complete a document with no line items.");

        // Type-specific pre-completion validation
        ValidateForCompletion(doc);

        doc.Status = DocumentStatus.Completed;
        await db.SaveChangesAsync();
        // trg_update_stock fires here via BEFORE UPDATE trigger - mutates stock atomically
        db.ChangeTracker.Clear();
    }

    public async Task CancelAsync(int id, int currentUserId)
    {
        var doc = await db.Documents.FirstOrDefaultAsync(d => d.Id == id)
            ?? throw new KeyNotFoundException($"Document {id} not found.");

        if (doc.Status != DocumentStatus.Completed)
            throw new InvalidOperationException("Only completed documents can be cancelled.");

        doc.Status = DocumentStatus.Cancelled;
        await db.SaveChangesAsync();
        // trg_update_stock fires here - reverses stock operations
        db.ChangeTracker.Clear();
    }

    public async Task DeleteAsync(int id, int currentUserId)
    {
        var doc = await GetDraftOrThrowAsync(id);
        db.Documents.Remove(doc);
        await db.SaveChangesAsync();
    }

    public async Task<int> AddDetailAsync(int docId, CreateDocumentDetailRequest request, int currentUserId)
    {
        await GetDraftOrThrowAsync(docId);
        var detail = new DocumentDetailEntity
        {
            DocumentId   = docId,
            BatchId      = request.BatchId,
            CellSrcId    = request.CellSrcId,
            CellDstId    = request.CellDstId,
            Quantity     = request.Quantity,
            PricePerUnit = request.PricePerUnit
        };
        db.DocumentDetails.Add(detail);
        await db.SaveChangesAsync();
        return detail.Id;
    }

    public async Task UpdateDetailAsync(int docId, int detailId, UpdateDocumentDetailRequest request, int currentUserId)
    {
        await GetDraftOrThrowAsync(docId);
        var detail = await db.DocumentDetails.FirstOrDefaultAsync(dd => dd.Id == detailId && dd.DocumentId == docId)
            ?? throw new KeyNotFoundException($"Detail {detailId} not found.");
        detail.CellSrcId    = request.CellSrcId;
        detail.CellDstId    = request.CellDstId;
        detail.Quantity     = request.Quantity;
        detail.PricePerUnit = request.PricePerUnit;
        await db.SaveChangesAsync();
    }

    public async Task DeleteDetailAsync(int docId, int detailId, int currentUserId)
    {
        await GetDraftOrThrowAsync(docId);
        var detail = await db.DocumentDetails.FirstOrDefaultAsync(dd => dd.Id == detailId && dd.DocumentId == docId)
            ?? throw new KeyNotFoundException($"Detail {detailId} not found.");
        db.DocumentDetails.Remove(detail);
        await db.SaveChangesAsync();
    }

    // ── Helpers ─────────────────────────────────────────────────────────────────

    private static void ValidateForCompletion(Document doc)
    {
        switch (doc.Type)
        {
            case DocumentType.Inbound:
                if (!doc.WarehouseDstId.HasValue)
                    throw new InvalidOperationException("Inbound document requires a destination warehouse.");
                if (doc.Details.Any(d => !d.CellDstId.HasValue))
                    throw new InvalidOperationException("One or more lines in the Inbound document are missing a destination cell.");
                break;

            case DocumentType.Outbound:
                if (!doc.WarehouseSrcId.HasValue)
                    throw new InvalidOperationException("Outbound document requires a source warehouse.");
                if (doc.Details.Any(d => !d.CellSrcId.HasValue))
                    throw new InvalidOperationException("One or more lines in the Outbound document are missing a source cell.");
                break;

            case DocumentType.Transfer:
                if (!doc.WarehouseSrcId.HasValue || !doc.WarehouseDstId.HasValue)
                    throw new InvalidOperationException("Transfer document requires both source and destination warehouses.");
                if (doc.Details.Any(d => !d.CellSrcId.HasValue || !d.CellDstId.HasValue))
                    throw new InvalidOperationException("One or more lines in the Transfer document are missing source or destination cells.");
                
                if (doc.WarehouseSrcId == doc.WarehouseDstId)
                {
                    if (doc.Details.Any(d => d.CellSrcId == d.CellDstId))
                        throw new InvalidOperationException("For internal transfers within the same warehouse, source and destination cells must be different.");
                }
                break;

            case DocumentType.WriteOff:
                if (!doc.WarehouseSrcId.HasValue)
                    throw new InvalidOperationException("Write-off document requires a source warehouse.");
                if (string.IsNullOrWhiteSpace(doc.Notes))
                    throw new InvalidOperationException("Write-off document requires a reason in the Notes field.");
                if (doc.Details.Any(d => !d.CellSrcId.HasValue))
                    throw new InvalidOperationException("One or more lines in the Write-off document are missing a source cell.");
                break;
        }
    }

    private async Task<Document> GetDraftOrThrowAsync(int id)
    {
        var doc = await db.Documents.FirstOrDefaultAsync(d => d.Id == id)
            ?? throw new KeyNotFoundException($"Document {id} not found.");
        if (doc.Status != DocumentStatus.Draft)
            throw new InvalidOperationException("This operation is allowed only on draft documents.");
        return doc;
    }

    private static DocumentDetailResponse MapDetail(Document d)
    {
        var totalAmount = d.Details.Sum(dd => dd.Quantity * dd.PricePerUnit);
        
        return new DocumentDetailResponse(
            d.Id, d.Type.ToString().ToLower(), d.Status.ToString().ToLower(),
            d.DateCreated, d.ClosedAt,
            d.WarehouseSrcId, d.WarehouseSrc?.Name,
            d.WarehouseDstId, d.WarehouseDst?.Name,
            d.CounterpartyId, d.Counterparty?.Name,
            d.UserId, d.User.FullName, d.Notes,
            totalAmount,
            d.Details.Select(dd => new DocumentDetailDto(
                dd.Id, dd.BatchId, dd.Batch.Product.Name, dd.Batch.Product.Sku, dd.Batch.Product.Unit.ToString(),
                dd.CellSrcId, dd.CellSrc?.Name, dd.CellDstId, dd.CellDst?.Name,
                dd.Quantity, dd.PricePerUnit)));
    }
}
