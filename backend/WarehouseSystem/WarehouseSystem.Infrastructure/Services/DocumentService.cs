using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using NpgsqlTypes;
using System.Data;
using WarehouseSystem.Application.Common;
using WarehouseSystem.Application.DTOs;
using WarehouseSystem.Application.Interfaces;
using WarehouseSystem.Domain.Entities;
using WarehouseSystem.Domain.Enums;
using WarehouseSystem.Infrastructure.Data;
using DocumentDetailEntity = WarehouseSystem.Domain.Entities.DocumentDetail;
using DocumentDetailDto = WarehouseSystem.Application.DTOs.DocumentDetailDto;

namespace WarehouseSystem.Infrastructure.Services;

public class DocumentService(AppDbContext db, ICurrentUserService currentUser) : IDocumentService
{
    public async Task<PagedResponse<DocumentSummary>> GetListAsync(DocumentFilter filter)
    {
        var q = db.Documents
            .Include(d => d.WarehouseSrc)
            .Include(d => d.WarehouseDst)
            .Include(d => d.Counterparty)
            .Include(d => d.User)
            .AsQueryable();

        if (!string.IsNullOrEmpty(filter.Type))
        {
            var filterType = filter.Type.ToLower().Replace("_", "");
            if (Enum.TryParse<DocumentType>(filterType, true, out var parsedType))
                q = q.Where(d => d.Type == parsedType);
        }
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

        var page = filter.Page < 1 ? 1 : filter.Page;
        var pageSize = filter.PageSize < 1 ? 20 : filter.PageSize;

        var items = await q.OrderByDescending(d => d.DateCreated)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(d => new DocumentSummary(
                d.Id, d.Type.ToString().ToLower(), d.Status.ToString().ToLower(), d.DateCreated,
                d.WarehouseSrc != null ? d.WarehouseSrc.Name : null, d.WarehouseSrcId,
                d.WarehouseDst != null ? d.WarehouseDst.Name : null, d.WarehouseDstId,
                d.Counterparty != null ? d.Counterparty.Name : null,
                d.User.FullName,
                db.DocumentDetails.Where(dd => dd.DocumentId == d.Id).Sum(dd => dd.Quantity * dd.PricePerUnit)))
            .ToListAsync();

        return new PagedResponse<DocumentSummary>(items, total, page, pageSize);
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

        var detailsDtoList = new List<DocumentDetailDto>();
        foreach (var dd in d.Details)
        {
            decimal physical = 0, reserved = 0, available = 0;
            decimal dstFreeCapacity = 0;

            if (dd.CellSrcId.HasValue && d.Status == DocumentStatus.Draft)
            {
                physical = await db.Stocks
                    .AsNoTracking()
                    .Where(s => s.BatchId == dd.BatchId && s.CellId == dd.CellSrcId.Value)
                    .Select(s => s.Quantity)
                    .FirstOrDefaultAsync();

                // Database-level atomic reservation field
                reserved = await db.Batches.Where(b => b.Id == dd.BatchId).Select(b => b.ReservedQuantity).FirstOrDefaultAsync();
                
                available = physical - reserved;
            }

            if (dd.CellDstId.HasValue && d.Status == DocumentStatus.Draft)
            {
                var load = await db.Stocks
                    .AsNoTracking()
                    .Where(s => s.CellId == dd.CellDstId.Value)
                    .SumAsync(s => (decimal?)s.Quantity * s.Batch.Product.UnitVolume) ?? 0;
                dstFreeCapacity = dd.CellDst!.MaxCapacity - load;
            }

            detailsDtoList.Add(new DocumentDetailDto(
                dd.Id, dd.BatchId, dd.Batch.Product.Name, dd.Batch.Product.Sku, dd.Batch.Product.Unit.ToString(),
                dd.CellSrcId, dd.CellSrc?.Name, dd.CellDstId, dd.CellDst?.Name,
                dd.Quantity, dd.PricePerUnit, physical, reserved, available, dd.Batch.Product.UnitVolume, dstFreeCapacity));
        }

        var totalAmount = d.Details.Sum(dd => dd.Quantity * dd.PricePerUnit);

        return new DocumentDetailResponse(
            d.Id, d.Type.ToString().ToLower(), d.Status.ToString().ToLower(),
            d.DateCreated, d.ClosedAt,
            d.WarehouseSrcId, d.WarehouseSrc?.Name,
            d.WarehouseDstId, d.WarehouseDst?.Name,
            d.CounterpartyId, d.Counterparty?.Name,
            d.UserId, d.User.FullName, d.Notes,
            totalAmount,
            detailsDtoList);
    }

    public async Task<int> CreateAsync(CreateDocumentRequest request, int userId)
    {
        var type = request.Type.ToLower();

        if (currentUser.Role == AppConstants.Roles.Storekeeper)
        {
            var wids = currentUser.WarehouseIds ?? Enumerable.Empty<int>();
            bool srcMatch = !request.WarehouseSrcId.HasValue || wids.Contains(request.WarehouseSrcId.Value);
            bool dstMatch = !request.WarehouseDstId.HasValue || wids.Contains(request.WarehouseDstId.Value);
            if (!srcMatch && !dstMatch)
                throw new ForbiddenException("Доступ заборонено: ви не можете створювати документи для цього складу");
        }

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
                    Type = DocumentType.Inbound,
                    Status = DocumentStatus.Draft,
                    DateCreated = DateTime.UtcNow,
                    WarehouseSrcId = null,   // inbound: no source warehouse
                    WarehouseDstId = request.WarehouseDstId,
                    CounterpartyId = request.CounterpartyId,
                    UserId = userId,
                    Notes = request.Notes
                };
                db.Documents.Add(doc);
                await db.SaveChangesAsync();

                foreach (var line in inboundLines)
                {
                    // Create a new batch for each line
                    var batch = new Batch
                    {
                        ProductId = line.ProductId,
                        PurchasePrice = line.PurchasePrice,
                        ManufactureDate = line.ManufactureDate,
                        ExpiryDate = line.ExpiryDate,
                        CreatedAt = DateTime.UtcNow
                    };
                    db.Batches.Add(batch);
                    await db.SaveChangesAsync(); // get batch.Id

                    var detail = new DocumentDetailEntity
                    {
                        DocumentId = doc.Id,
                        BatchId = batch.Id,
                        CellSrcId = null,
                        CellDstId = line.CellDstId,
                        Quantity = line.Quantity,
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

        if (!request.Details.Any())
            throw new InvalidOperationException("Документ повинен містити хоча б один рядок специфікації");

        foreach (var det in request.Details)
        {
            if (det.BatchId <= 0)
                throw new InvalidOperationException("Невірно вибрана партія товару (ID 0) - Оберіть серійний номер або партію");
            if (det.Quantity <= 0)
                throw new InvalidOperationException("Кількість товару в рядку повинна бути більшою за 0");
                
        }

        var detailsJson = JsonSerializer.Serialize(request.Details.Select(x => new
        {
            batchId = x.BatchId,
            cellSrcId = x.CellSrcId,
            cellDstId = x.CellDstId,
            quantity = x.Quantity,
            pricePerUnit = x.PricePerUnit
        }));

        var jsonParam = new NpgsqlParameter("p6", NpgsqlDbType.Jsonb) { Value = detailsJson };

        var conn = db.Database.GetDbConnection();
        if (conn.State != ConnectionState.Open) await conn.OpenAsync();

        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT sp_create_document(@p0::document_type, @p1, @p2, @p3, @p4, @p5, @p6)";

        var p0 = cmd.CreateParameter(); p0.ParameterName = "p0"; p0.Value = type; cmd.Parameters.Add(p0);
        var p1 = cmd.CreateParameter(); p1.ParameterName = "p1"; p1.Value = (object?)request.WarehouseSrcId ?? DBNull.Value; cmd.Parameters.Add(p1);
        var p2 = cmd.CreateParameter(); p2.ParameterName = "p2"; p2.Value = (object?)request.WarehouseDstId ?? DBNull.Value; cmd.Parameters.Add(p2);
        var p3 = cmd.CreateParameter(); p3.ParameterName = "p3"; p3.Value = (object?)request.CounterpartyId ?? DBNull.Value; cmd.Parameters.Add(p3);
        var p4 = cmd.CreateParameter(); p4.ParameterName = "p4"; p4.Value = userId; cmd.Parameters.Add(p4);
        var p5 = cmd.CreateParameter(); p5.ParameterName = "p5"; p5.Value = (object?)request.Notes ?? DBNull.Value; cmd.Parameters.Add(p5);

        var p6_param = new NpgsqlParameter("p6", NpgsqlDbType.Jsonb) { Value = detailsJson };
        cmd.Parameters.Add(p6_param);

        try
        {
            var scalarResult = await cmd.ExecuteScalarAsync();
            return Convert.ToInt32(scalarResult);
        }
        catch (NpgsqlException ex) when (ex.Message?.Contains("Batch") == true && ex.Message.Contains("does not exist"))
        {
            var match = Regex.Match(ex.Message, @"Batch (\d+) does not exist");
            if (match.Success) throw new InvalidOperationException($"Партія {match.Groups[1].Value} не існує");
            throw;
        }
    }

    public async Task UpdateAsync(int id, UpdateDocumentRequest request, int currentUserId)
    {
        var doc = await GetDraftOrThrowAsync(id);

        if (currentUser.Role == AppConstants.Roles.Storekeeper)
        {
            var wids = currentUser.WarehouseIds ?? Enumerable.Empty<int>();
            bool srcMatch = !request.WarehouseSrcId.HasValue || wids.Contains(request.WarehouseSrcId.Value);
            bool dstMatch = !request.WarehouseDstId.HasValue || wids.Contains(request.WarehouseDstId.Value);
            if (!srcMatch && !dstMatch)
                throw new ForbiddenException("Доступ заборонено: ви не можете редагувати документи цього складу");
        }

        doc.WarehouseSrcId = request.WarehouseSrcId;
        doc.WarehouseDstId = request.WarehouseDstId;
        doc.CounterpartyId = request.CounterpartyId;
        doc.Notes = request.Notes;
        await db.SaveChangesAsync();
    }

    public async Task CompleteAsync(int id, int currentUserId)
    {
        var doc = await db.Documents
            .IgnoreQueryFilters()
            .Include(d => d.Details)
                .ThenInclude(dd => dd.Batch).ThenInclude(b => b.Product)
            .Include(d => d.Details)
                .ThenInclude(dd => dd.CellSrc)
            .Include(d => d.Details)
                .ThenInclude(dd => dd.CellDst)
            .FirstOrDefaultAsync(d => d.Id == id)
            ?? throw new KeyNotFoundException($"Document {id} not found.");

        if (currentUser.Role == AppConstants.Roles.Accountant)
            throw new ForbiddenException("Доступ заборонено: проведення документів доступне лише комірнику або адміністратору");

        if (currentUser.Role == AppConstants.Roles.Storekeeper)
        {
            var wids = currentUser.WarehouseIds ?? Enumerable.Empty<int>();
            if (doc.WarehouseSrcId.HasValue && !wids.Contains(doc.WarehouseSrcId.Value) || 
                doc.WarehouseDstId.HasValue && !wids.Contains(doc.WarehouseDstId.Value))
                throw new ForbiddenException("Доступ заборонено: операція стосується іншого складу");
        }

        if (doc.Status != DocumentStatus.Draft)
            throw new InvalidOperationException("Only draft documents can be completed.");

        if (doc.Details.Count == 0)
            throw new InvalidOperationException("Cannot complete a document with no line items.");

        ValidateForCompletion(doc);

        if (doc.Type == DocumentType.Inbound || doc.Type == DocumentType.Transfer)
        {
            var dstCellIds = doc.Details.Where(d => d.CellDstId.HasValue).Select(d => d.CellDstId!.Value).Distinct().ToList();
            foreach (var cellId in dstCellIds)
            {
                var cell = await db.StorageCells.FindAsync(cellId);
                if (cell == null) continue;

                var load = await db.Stocks
                    .Where(s => s.CellId == cellId)
                    .SumAsync(s => (decimal?)s.Quantity * s.Batch.Product.UnitVolume) ?? 0;
                
                var requiredForThisDoc = doc.Details
                    .Where(d => d.CellDstId == cellId)
                    .Sum(d => d.Quantity * (d.Batch?.Product?.UnitVolume ?? 0));
                
                if (load + requiredForThisDoc > cell.MaxCapacity)
                {
                    throw new InvalidOperationException($"Прихід: недостатньо вільного місця в комірці #{cellId} (потрібно: {requiredForThisDoc:F2}, доступно: {cell.MaxCapacity - load:F2})");
                }
            }
        }

        if (doc.Type != DocumentType.Inbound)
        {
            foreach (var det in doc.Details)
            {
                if (det.CellSrcId == null) continue;
                var available = await db.Stocks
                    .Where(s => s.BatchId == det.BatchId && s.CellId == det.CellSrcId)
                    .SumAsync(s => s.Quantity);

                if (available < det.Quantity)
                {
                    throw new InvalidOperationException($"Недостатньо товару '{det.BatchId}' у комірці '{det.CellSrcId}' (Потрібно: {det.Quantity}, Доступно: {available}). Операцію відхилено.");
                }
            }
        }

        doc.Status = DocumentStatus.Completed;
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();
    }

    public async Task CancelAsync(int id, int currentUserId)
    {
        var doc = await db.Documents.FirstOrDefaultAsync(d => d.Id == id)
            ?? throw new KeyNotFoundException($"Document {id} not found.");

        if (currentUser.Role == AppConstants.Roles.Accountant)
            throw new ForbiddenException("Доступ заборонено: проведення документів доступне лише комірнику або адміністратору");

        if (currentUser.Role == AppConstants.Roles.Storekeeper)
        {
            var wids = currentUser.WarehouseIds ?? Enumerable.Empty<int>();
            if (doc.WarehouseSrcId.HasValue && !wids.Contains(doc.WarehouseSrcId.Value) || 
                doc.WarehouseDstId.HasValue && !wids.Contains(doc.WarehouseDstId.Value))
                throw new ForbiddenException("Доступ заборонено: операція стосується іншого складу");
        }

        if (doc.Status != DocumentStatus.Completed && doc.Status != DocumentStatus.Draft)
            throw new InvalidOperationException("Only completed or draft documents can be cancelled.");

        doc.Status = DocumentStatus.Cancelled;
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();
    }

    public async Task DeleteAsync(int id, int currentUserId)
    {
        var doc = await db.Documents.FirstOrDefaultAsync(d => d.Id == id)
            ?? throw new KeyNotFoundException($"Документ {id} не знайдено.");
        
        if (doc.Status != DocumentStatus.Draft && doc.Status != DocumentStatus.Cancelled)
            throw new InvalidOperationException("Видалення дозволено лише для чернеток або скасованих документів");

        db.Documents.Remove(doc);
        await db.SaveChangesAsync();
    }

    public async Task<int> AddDetailAsync(int docId, CreateDocumentDetailRequest request, int currentUserId)
    {
        await GetDraftOrThrowAsync(docId);
        
        var detail = new DocumentDetailEntity
        {
            DocumentId = docId,
            BatchId = request.BatchId,
            CellSrcId = request.CellSrcId,
            CellDstId = request.CellDstId,
            Quantity = request.Quantity,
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
            ?? throw new KeyNotFoundException($"Line {detailId} not found in document {docId}.");
            
        detail.CellSrcId = request.CellSrcId;
        detail.CellDstId = request.CellDstId;
        detail.Quantity = request.Quantity;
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
                    throw new InvalidOperationException("Прихідний документ потребує вибору складу-отримувача");
                if (doc.Details.Any(d => !d.CellDstId.HasValue))
                    throw new InvalidOperationException("Один або декілька рядків у прихідному документі не мають вказаної комірки призначення");
                break;

            case DocumentType.Outbound:
                if (!doc.WarehouseSrcId.HasValue)
                    throw new InvalidOperationException("Документ відвантаження потребує вибору складу-відправника");
                if (doc.Details.Any(d => !d.CellSrcId.HasValue))
                    throw new InvalidOperationException("Один або декілька рядків у документі відвантаження не мають вказаної комірки відправлення");
                break;

            case DocumentType.Transfer:
                if (!doc.WarehouseSrcId.HasValue || !doc.WarehouseDstId.HasValue)
                    throw new InvalidOperationException("Документ переміщення потребує вибору обох складів (відправника та отримувача)");
                if (doc.Details.Any(d => !d.CellSrcId.HasValue || !d.CellDstId.HasValue))
                    throw new InvalidOperationException("Один або декілька рядків у документі переміщення не мають вказаної комірки");

                if (doc.WarehouseSrcId == doc.WarehouseDstId)
                {
                    if (doc.Details.Any(d => d.CellSrcId == d.CellDstId))
                        throw new InvalidOperationException("Для внутрішніх переміщень у межах одного складу комірки відправлення та призначення повинні бути різними");
                }
                break;

            case DocumentType.WriteOff:
                if (!doc.WarehouseSrcId.HasValue)
                    throw new InvalidOperationException("Документ списання потребує вибору складу");
                if (doc.WarehouseDstId.HasValue)
                    throw new InvalidOperationException("Документ списання не може мати складу-отримувача");
                if (doc.CounterpartyId.HasValue)
                    throw new InvalidOperationException("Документ списання не може мати контрагента");

                if (string.IsNullOrWhiteSpace(doc.Notes))
                    throw new InvalidOperationException("Документ списання потребує вказання причини у полі 'Примітки'");

                var validPrefixes = new[] { "EXP:", "DMG:", "INV:", "DEF:" };
                if (!validPrefixes.Any(p => doc.Notes.StartsWith(p)))
                    throw new InvalidOperationException("Код причини списання у примітках недійсний або відсутній (EXP|DMG|INV|DEF)");

                if (doc.Details.Any(d => !d.CellSrcId.HasValue))
                    throw new InvalidOperationException("Один або декілька рядків у документі списання не мають вказаної комірки");
                break;
        }
    }

    private async Task<Document> GetDraftOrThrowAsync(int id)
    {
        var doc = await db.Documents.FirstOrDefaultAsync(d => d.Id == id)
            ?? throw new KeyNotFoundException($"Документ {id} не знайдено.");
        if (doc.Status != DocumentStatus.Draft)
            throw new InvalidOperationException("Ця операція дозволена лише для чернеток");
        return doc;
    }
}
