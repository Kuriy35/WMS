using Microsoft.EntityFrameworkCore;
using WarehouseSystem.Domain.Entities;
using WarehouseSystem.Domain.Enums;
using WarehouseSystem.Application.DTOs;

namespace WarehouseSystem.Infrastructure.Services;

public partial class DataInitializationService
{
    private async Task<int> GenerateCounterpartiesAsync()
    {
        int added = 0;
        var existingSuppliers = await _context.Counterparties.CountAsync(c => c.Type == CounterpartyType.Supplier);
        var existingCustomers = await _context.Counterparties.CountAsync(c => c.Type == CounterpartyType.Customer);

        if (existingSuppliers >= 30 && existingCustomers >= 20) return 0;

        var names = new[] { "Оболонь", "Рошен", "Світоч", "Чумак", "Сандора", "Галичина", "Яготинське", "Корона", "Рудь", "Ласунка", "Моршинська", "Миргородська", "Біла Лінія", "Ферма", "Добряна", "Глобино", "М'ясна Гільдія", "Вінницька птахофабрика", "Наша Ряба", "Верес", "Торчин", "Щедро", "Оліс", "Хуторок", "Жменька", "Козуб", "Roshen", "Карпатська Джерельна", "АВК", "Конті" };

        for (int i = existingSuppliers; i < 30; i++)
        {
            var baseName = names[_rnd.Next(names.Length)];
            _context.Counterparties.Add(new Counterparty
            {
                Type = CounterpartyType.Supplier,
                Name = $"ТОВ «{baseName} {Guid.NewGuid().ToString().Substring(0, 4)}»",
                ContactPerson = $"Іван Іваненко {i}",
                Phone = $"+38050{_rnd.Next(1000000, 9999999)}",
                Email = $"supplier{i}@example.ua",
                Address = $"Київ, вул. Промислова {i}"
            });
            added++;
        }

        for (int i = existingCustomers; i < 20; i++)
        {
            var baseName = names[_rnd.Next(names.Length)];
            _context.Counterparties.Add(new Counterparty
            {
                Type = CounterpartyType.Customer,
                Name = $"ФОП «{baseName} {Guid.NewGuid().ToString().Substring(0, 4)}»",
                ContactPerson = $"Петро Петренко {i}",
                Phone = $"+38067{_rnd.Next(1000000, 9999999)}",
                Email = $"customer{i}@example.ua",
                Address = $"Львів, вул. Торгова {i}"
            });
            added++;
        }

        await _context.SaveChangesAsync();
        return added;
    }
    private async Task<(int warehouses, int cells)> GenerateWarehousesAndCellsAsync()
    {
        int wCount = 0;
        int cCount = 0;

        var locs = new[] { "Головний Склад Львів", "Другий Склад Львів", "Київський Центральний", "Східний Київ", "Порт Одеса" };
        var zones = new[] { "A", "B", "C" };

        var storekeepers = await _context.Users.Include(u => u.Role).Where(u => u.Role.Name == "storekeeper").ToListAsync();
        int skIdx = 0;

        foreach (var l in locs)
        {
            var w = new Warehouse { Name = l, Address = l, City = l.Split(' ')[0], IsDeleted = false };

            if (skIdx < storekeepers.Count)
            {
                w.ManagerId = storekeepers[skIdx].Id;
                skIdx++;
            }

            _context.Warehouses.Add(w);
            await _context.SaveChangesAsync();
            wCount++;

            int numCells = _rnd.Next(15, 25);
            var seenCellNames = new HashSet<string>();
            for (int i = 0; i < numCells; i++)
            {
                string cellName;
                do {
                    var z = zones[_rnd.Next(zones.Length)];
                    cellName = $"{z}-{_rnd.Next(1, 15):D2}-{_rnd.Next(1, 15):D2}";
                } while (seenCellNames.Contains(cellName));

                seenCellNames.Add(cellName);
                _context.StorageCells.Add(new StorageCell
                {
                    WarehouseId = w.Id,
                    Name = cellName,
                    MaxCapacity = (decimal)(_rnd.NextDouble() * 15.0 + 5.0)
                });
                cCount++;
            }
            await _context.SaveChangesAsync();
        }
        return (wCount, cCount);
    }

    private async Task<int> GenerateUsersAsync()
    {
        int added = 0;
        var roleNames = new[] { "admin", "accountant", "storekeeper" };
        var roleMap = new Dictionary<string, int>();

        foreach (var rName in roleNames)
        {
            var role = await _context.Roles.FirstOrDefaultAsync(r => r.Name == rName);
            if (role == null)
            {
                role = new Role { Name = rName };
                _context.Roles.Add(role);
                await _context.SaveChangesAsync();
            }
            roleMap[rName] = role.Id;
        }

        var usersToCreate = new List<User>
        {
            new User { Username = "admin", Password = "admin123", FullName = "Юрій Курій", Email = "admin@example.ua", RoleId = roleMap["admin"] },
            new User { Username = "admin2", Password = "admin123", FullName = "Вікторія Головна", Email = "admin2@example.ua", RoleId = roleMap["admin"] },
            new User { Username = "acc1", Password = "acc123", FullName = "Олена Бухгалтер", Email = "acc1@example.ua", RoleId = roleMap["accountant"] },
            new User { Username = "acc2", Password = "acc123", FullName = "Михайло Рахуба", Email = "acc2@example.ua", RoleId = roleMap["accountant"] },
            new User { Username = "acc3", Password = "acc123", FullName = "Наталія Облік", Email = "acc3@example.ua", RoleId = roleMap["accountant"] },
            new User { Username = "store1", Password = "store123", FullName = "Андрій Склад", Email = "store1@example.ua", RoleId = roleMap["storekeeper"] },
            new User { Username = "store2", Password = "store123", FullName = "Іван Комір", Email = "store2@example.ua", RoleId = roleMap["storekeeper"] },
            new User { Username = "store3", Password = "store123", FullName = "Сергій Завсклад", Email = "store3@example.ua", RoleId = roleMap["storekeeper"] }
        };

        var existingUsernames = await _context.Users.Select(u => u.Username).ToListAsync();

        foreach (var u in usersToCreate)
        {
            var existing = await _context.Users.FirstOrDefaultAsync(x => x.Username == u.Username);
            if (existing == null)
            {
                _context.Users.Add(u);
                added++;
            }
            else
            {
                existing.Password = u.Password;
                existing.FullName = u.FullName;
                existing.Email = u.Email;
                existing.RoleId = u.RoleId;
                existing.IsDeleted = false;
            }
        }

        await _context.SaveChangesAsync();
        return added;
    }

    private Dictionary<int, List<Product>> AssignProductsToSuppliers(List<Product> products, List<Counterparty> suppliers)
    {
        var result = new Dictionary<int, List<Product>>();
        foreach (var s in suppliers)
            result[s.Id] = new List<Product>();

        var shuffled = products.OrderBy(_ => _rnd.Next()).ToList();
        for (int i = 0; i < shuffled.Count; i++)
        {
            var supplier = suppliers[i % suppliers.Count];
            result[supplier.Id].Add(shuffled[i]);
        }

        return result;
    }

    private async Task<int> GenerateInboundDocumentsAsync(
        int adminUserId, List<Counterparty> suppliers,
        Dictionary<int, List<Product>> supplierProducts,
        List<Warehouse> warehouses, List<StorageCell> allCells, int count)
    {
        int docsAdded = 0;

        var cellUsedVolume = new Dictionary<int, decimal>();
        foreach (var cell in allCells)
        {
            var currentStocks = await _context.Stocks
                .Include(s => s.Batch).ThenInclude(b => b.Product)
                .Where(s => s.CellId == cell.Id).ToListAsync();
            cellUsedVolume[cell.Id] = currentStocks.Sum(s => s.Quantity * s.Batch.Product.UnitVolume);
        }

        for (int i = 0; i < count; i++)
        {
            var supplier = suppliers[_rnd.Next(suppliers.Count)];
            var productsForSupplier = supplierProducts[supplier.Id];
            if (productsForSupplier.Count == 0) continue;

            var wDst = warehouses[_rnd.Next(warehouses.Count)];
            var warehouseCells = allCells.Where(c => c.WarehouseId == wDst.Id).ToList();
            if (warehouseCells.Count == 0) continue;

            var date = DateTime.UtcNow.AddDays(-_rnd.Next(1, 90));
            var validDetails = new List<InboundDetailRequest>();

            int linesCount = _rnd.Next(2, 7);
            for (int j = 0; j < linesCount; j++)
            {
                var product = productsForSupplier[_rnd.Next(productsForSupplier.Count)];
                int qty = _rnd.Next(5, 50);
                decimal price = product.CategoryId > 10 ? _rnd.Next(50, 500) : _rnd.Next(10, 100);
                decimal volNeeded = qty * product.UnitVolume;

                int chance = _rnd.Next(100);
                int expDays = chance < 15 ? -_rnd.Next(1, 30) : (chance < 35 ? _rnd.Next(1, 30) : (chance < 65 ? _rnd.Next(30, 90) : _rnd.Next(90, 730)));

                StorageCell? targetCell = null;
                foreach (var c in warehouseCells.OrderBy(_ => _rnd.Next()))
                {
                    decimal used = cellUsedVolume.GetValueOrDefault(c.Id, 0m);
                    if (used + volNeeded <= c.MaxCapacity * 0.85m)
                    {
                        targetCell = c;
                        break;
                    }
                }

                if (targetCell == null) continue;

                cellUsedVolume[targetCell.Id] = cellUsedVolume.GetValueOrDefault(targetCell.Id, 0m) + volNeeded;

                validDetails.Add(new InboundDetailRequest(
                    product.Id,
                    price,
                    DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-_rnd.Next(30, 180))),
                    DateOnly.FromDateTime(DateTime.UtcNow.AddDays(expDays)),
                    targetCell.Id,
                    qty
                ));
            }

            if (validDetails.Count == 0) continue;

            var docReq = new CreateDocumentRequest(
                Type: "inbound",
                WarehouseSrcId: null,
                WarehouseDstId: wDst.Id,
                CounterpartyId: supplier.Id,
                Notes: $"Автоматично згенерований вхідний документ {Guid.NewGuid().ToString()[..4]}",
                Details: new List<CreateDetailRequest>(),
                InboundDetails: validDetails
            );

            try
            {
                var docId = await _documentService.CreateAsync(docReq, adminUserId);
                await _context.Database.ExecuteSqlRawAsync(
                    $"UPDATE document SET date_created = {{0}} WHERE id = {{1}}", date, docId);
                await _documentService.CompleteAsync(docId, adminUserId);
                docsAdded++;
            }
            catch (Exception)
            {
            }
            _context.ChangeTracker.Clear();
        }

        return docsAdded;
    }

    private async Task<int> GenerateOutboundDocumentsAsync(
        int adminUserId, List<Counterparty> customers,
        List<Warehouse> warehouses, int count)
    {
        int docsAdded = 0;

        for (int i = 0; i < count; i++)
        {
            var stocks = await _context.Stocks
                .Include(s => s.Cell)
                .Include(s => s.Batch)
                .Where(s => s.Quantity > 5)
                .ToListAsync();
            if (stocks.Count == 0) break;

            var customer = customers[_rnd.Next(customers.Count)];

            var stocksByWarehouse = stocks.GroupBy(s => s.Cell.WarehouseId).ToList();
            var warehouseGroup = stocksByWarehouse[_rnd.Next(stocksByWarehouse.Count)];
            int warehouseId = warehouseGroup.Key;
            var warehouseStocks = warehouseGroup.ToList();

            var date = DateTime.UtcNow.AddDays(-_rnd.Next(1, 45));
            var details = new List<CreateDetailRequest>();
            int linesCount = Math.Min(_rnd.Next(2, 6), warehouseStocks.Count);
            var selectedStocks = warehouseStocks.OrderBy(_ => _rnd.Next()).Take(linesCount).ToList();

            bool skipDoc = false;
            foreach (var s in selectedStocks)
            {
                var currentStock = await _context.Stocks
                    .FirstOrDefaultAsync(st => st.BatchId == s.BatchId && st.CellId == s.CellId);
                if (currentStock == null || currentStock.Quantity < 2) { skipDoc = true; break; }

                int qty = _rnd.Next(1, Math.Max(2, (int)Math.Min(currentStock.Quantity, 10)));
                if (qty > currentStock.Quantity) qty = (int)currentStock.Quantity;
                if (qty <= 0) { skipDoc = true; break; }

                details.Add(new CreateDetailRequest(
                    s.BatchId, s.CellId, null, qty, s.Batch.PurchasePrice * 1.3m
                ));
            }

            if (skipDoc || details.Count == 0) continue;

            var docReq = new CreateDocumentRequest(
                "outbound", warehouseId, null, customer.Id,
                $"Автоматично згенерований вихідний документ {Guid.NewGuid().ToString()[..4]}",
                details, null
            );

            try
            {
                var docId = await _documentService.CreateAsync(docReq, adminUserId);
                await _context.Database.ExecuteSqlRawAsync(
                    $"UPDATE document SET date_created = {{0}} WHERE id = {{1}}", date, docId);
                await _documentService.CompleteAsync(docId, adminUserId);
                docsAdded++;
            }
            catch (Exception)
            {
            }
            _context.ChangeTracker.Clear();
        }

        return docsAdded;
    }

    private async Task<int> GenerateTransferDocumentsAsync(
        int adminUserId, List<Warehouse> warehouses,
        List<StorageCell> allCells, int count)
    {
        int docsAdded = 0;

        for (int i = 0; i < count; i++)
        {
            var stocks = await _context.Stocks
                .Include(s => s.Cell)
                .Include(s => s.Batch).ThenInclude(b => b.Product)
                .Where(s => s.Quantity > 5)
                .ToListAsync();
            if (stocks.Count == 0) break;

            var selectedStocks = stocks.OrderBy(_ => _rnd.Next()).Take(_rnd.Next(2, 5)).ToList();
            var firstStock = selectedStocks.First();
            int srcWarehouseId = firstStock.Cell.WarehouseId;

            var dstWarehouse = warehouses.Where(w => w.Id != srcWarehouseId).OrderBy(_ => _rnd.Next()).FirstOrDefault();
            if (dstWarehouse == null) continue;

            var dstCells = allCells.Where(c => c.WarehouseId == dstWarehouse.Id).ToList();
            if (dstCells.Count == 0) continue;

            var date = DateTime.UtcNow.AddDays(-_rnd.Next(1, 45));
            var details = new List<CreateDetailRequest>();
            var pendingDstVolumes = new Dictionary<int, decimal>();
            bool skipDoc = false;

            foreach (var s in selectedStocks)
            {
                if (s.Cell.WarehouseId != srcWarehouseId) continue;

                var currentStock = await _context.Stocks
                    .FirstOrDefaultAsync(st => st.BatchId == s.BatchId && st.CellId == s.CellId);
                if (currentStock == null || currentStock.Quantity < 2) { skipDoc = true; break; }

                int qty = _rnd.Next(1, Math.Max(2, (int)currentStock.Quantity / 2));
                if (qty > currentStock.Quantity) qty = (int)currentStock.Quantity;
                if (qty <= 0) { skipDoc = true; break; }

                decimal volNeeded = qty * s.Batch.Product.UnitVolume;

                StorageCell? cDst = null;
                foreach (var c in dstCells.OrderBy(_ => _rnd.Next()))
                {
                    var existingStocksInCell = await _context.Stocks
                        .Include(st => st.Batch).ThenInclude(b => b.Product)
                        .Where(st => st.CellId == c.Id).ToListAsync();
                    decimal currentVol = existingStocksInCell.Sum(st => st.Quantity * st.Batch.Product.UnitVolume);
                    decimal pendingVol = pendingDstVolumes.GetValueOrDefault(c.Id, 0m);

                    if (currentVol + pendingVol + volNeeded <= c.MaxCapacity * 0.85m)
                    {
                        cDst = c;
                        break;
                    }
                }

                if (cDst == null) continue;

                pendingDstVolumes[cDst.Id] = pendingDstVolumes.GetValueOrDefault(cDst.Id, 0m) + volNeeded;
                details.Add(new CreateDetailRequest(s.BatchId, s.CellId, cDst.Id, qty, s.Batch.PurchasePrice));
            }

            if (skipDoc || details.Count == 0) continue;

            var docReq = new CreateDocumentRequest(
                "transfer", srcWarehouseId, dstWarehouse.Id, null,
                $"Автоматично згенероване переміщення {Guid.NewGuid().ToString()[..4]}",
                details, null
            );

            try
            {
                var docId = await _documentService.CreateAsync(docReq, adminUserId);
                await _context.Database.ExecuteSqlRawAsync(
                    $"UPDATE document SET date_created = {{0}} WHERE id = {{1}}", date, docId);
                await _documentService.CompleteAsync(docId, adminUserId);
                docsAdded++;
            }
            catch (Exception)
            {
            }
            _context.ChangeTracker.Clear();
        }

        return docsAdded;
    }

    private async Task<int> GenerateWriteOffDocumentsAsync(
        int adminUserId, List<Warehouse> warehouses, int count)
    {
        int docsAdded = 0;

        var writeOffSpecs = new[]
        {
            ("EXP: Прострочення", true),
            ("EXP: Прострочення", true),
            ("DMG: Пошкодження", false),
            ("INV: Інвентаризація", false),
            ("DEF: Брак", false)
        };

        foreach (var (reason, useNearestExpiry) in writeOffSpecs.Take(count))
        {
            List<Stock> stockCandidates;

            if (useNearestExpiry)
            {
                stockCandidates = await _context.Stocks
                    .Include(s => s.Cell)
                    .Include(s => s.Batch)
                    .Where(s => s.Quantity > 2 && s.Batch.ExpiryDate != null)
                    .OrderBy(s => s.Batch.ExpiryDate)
                    .Take(10)
                    .ToListAsync();
            }
            else
            {
                stockCandidates = await _context.Stocks
                    .Include(s => s.Cell)
                    .Include(s => s.Batch)
                    .Where(s => s.Quantity > 2)
                    .OrderBy(_ => EF.Functions.Random())
                    .Take(10)
                    .ToListAsync();
            }

            if (stockCandidates.Count == 0) continue;

            var byWarehouse = stockCandidates.GroupBy(s => s.Cell.WarehouseId).First();
            int warehouseId = byWarehouse.Key;
            var selectedStocks = byWarehouse.Take(_rnd.Next(2, 5)).ToList();

            var date = DateTime.UtcNow.AddDays(-_rnd.Next(1, 15));
            var details = new List<CreateDetailRequest>();
            bool skipDoc = false;

            foreach (var s in selectedStocks)
            {
                var currentStock = await _context.Stocks
                    .FirstOrDefaultAsync(st => st.BatchId == s.BatchId && st.CellId == s.CellId);
                if (currentStock == null || currentStock.Quantity < 1) { skipDoc = true; break; }

                int qty = _rnd.Next(1, Math.Max(2, (int)currentStock.Quantity / 4));
                if (qty > currentStock.Quantity) qty = (int)currentStock.Quantity;
                if (qty <= 0) { skipDoc = true; break; }

                details.Add(new CreateDetailRequest(s.BatchId, s.CellId, null, qty, s.Batch.PurchasePrice));
            }

            if (skipDoc || details.Count == 0) continue;

            var docReq = new CreateDocumentRequest(
                "write_off", warehouseId, null, null,
                reason, details, null
            );

            try
            {
                var docId = await _documentService.CreateAsync(docReq, adminUserId);
                await _context.Database.ExecuteSqlRawAsync(
                    $"UPDATE document SET date_created = {{0}} WHERE id = {{1}}", date, docId);
                await _documentService.CompleteAsync(docId, adminUserId);
                docsAdded++;
            }
            catch (Exception)
            {
            }
            _context.ChangeTracker.Clear();
        }

        return docsAdded;
    }

    private async Task<int> GenerateDraftDocumentsAsync(
        int adminUserId, List<Counterparty> suppliers,
        Dictionary<int, List<Product>> supplierProducts,
        List<Warehouse> warehouses, List<StorageCell> allCells, int count)
    {
        int docsAdded = 0;

        for (int i = 0; i < count; i++)
        {
            var supplier = suppliers[_rnd.Next(suppliers.Count)];
            var productsForSupplier = supplierProducts[supplier.Id];
            if (productsForSupplier.Count == 0) continue;

            var wDst = warehouses[_rnd.Next(warehouses.Count)];
            var warehouseCells = allCells.Where(c => c.WarehouseId == wDst.Id).ToList();
            if (warehouseCells.Count == 0) continue;

            var product = productsForSupplier[_rnd.Next(productsForSupplier.Count)];
            var cell = warehouseCells[_rnd.Next(warehouseCells.Count)];

            var draftReq = new CreateDocumentRequest(
                "inbound", null, wDst.Id, supplier.Id,
                $"Чернетка вхідного документа {Guid.NewGuid().ToString()[..4]}",
                new List<CreateDetailRequest>(),
                new List<InboundDetailRequest>
                {
                    new InboundDetailRequest(product.Id, 100, null, null, cell.Id, 10)
                }
            );

            try
            {
                await _documentService.CreateAsync(draftReq, adminUserId);
                docsAdded++;
            }
            catch (Exception)
            {
            }
        }

        return docsAdded;
    }

    private async Task<int> GenerateInventoriesAsync(int adminUserId)
    {
        int invAdded = 0;
        var warehouses = await _context.Warehouses.ToListAsync();
        if (warehouses.Count < 2) return 0;

        for (int i = 0; i < 2; i++)
        {
            var w = warehouses[i % warehouses.Count];
            var inv = new Inventory
            {
                WarehouseId = w.Id,
                DateStarted = DateTime.UtcNow.AddDays(-10 - i),
                DateCompleted = DateTime.UtcNow.AddDays(-9 - i),
                Status = InventoryStatus.Completed,
                UserId = adminUserId,
                Notes = "Автоматично згенерована завершена інвентаризація"
            };
            _context.Inventories.Add(inv);
            await _context.SaveChangesAsync();

            var warehouseStocks = await _context.Stocks
                .Include(s => s.Cell)
                .Where(s => s.Cell.WarehouseId == w.Id && s.Quantity > 0)
                .ToListAsync();

            foreach (var s in warehouseStocks)
            {
                var actualQty = s.Quantity;
                int r = _rnd.Next(100);
                if (r < 20)
                {
                    decimal discPct = (decimal)(_rnd.NextDouble() * 0.10 + 0.05);
                    if (_rnd.Next(2) == 0)
                        actualQty = Math.Max(0, s.Quantity - Math.Round(s.Quantity * discPct, 3));
                    else
                        actualQty = s.Quantity + Math.Round(s.Quantity * discPct, 3);
                }

                _context.InventoryLines.Add(new InventoryLine
                {
                    InventoryId = inv.Id,
                    BatchId = s.BatchId,
                    CellId = s.CellId,
                    ExpectedQty = s.Quantity,
                    ActualQty = actualQty
                });
            }
            await _context.SaveChangesAsync();
            invAdded++;
        }

        {
            var w = warehouses[2 % warehouses.Count];
            var inv = new Inventory
            {
                WarehouseId = w.Id,
                DateStarted = DateTime.UtcNow.AddDays(-1),
                Status = InventoryStatus.InProgress,
                UserId = adminUserId,
                Notes = "Автоматично згенерована активна інвентаризація"
            };
            _context.Inventories.Add(inv);
            await _context.SaveChangesAsync();

            var warehouseStocks = await _context.Stocks
                .Include(s => s.Cell)
                .Where(s => s.Cell.WarehouseId == w.Id && s.Quantity > 0)
                .ToListAsync();

            foreach (var s in warehouseStocks)
            {
                _context.InventoryLines.Add(new InventoryLine
                {
                    InventoryId = inv.Id,
                    BatchId = s.BatchId,
                    CellId = s.CellId,
                    ExpectedQty = s.Quantity
                });
            }
            await _context.SaveChangesAsync();
            invAdded++;
        }

        return invAdded;
    }

}