using Microsoft.EntityFrameworkCore;
using WarehouseSystem.Infrastructure.Data;
using Microsoft.Extensions.Configuration;

var configuration = new ConfigurationBuilder()
    .AddJsonFile("appsettings.json")
    .Build();

var optionsBuilder = new DbContextOptionsBuilder<AppDbContext>();
optionsBuilder.UseNpgsql(configuration.GetConnectionString("Default"));

using var context = new AppDbContext(optionsBuilder.Options);

var cells = await context.StorageCells.Take(10).ToListAsync();
foreach (var cell in cells)
{
    Console.WriteLine($"Cell ID: {cell.Id}, Name: {cell.Name}, MaxCapacity: {cell.MaxCapacity}");
}

var stocks = await context.Stocks.Include(s => s.Batch).ThenInclude(b => b.Product).Where(s => s.CellId == 208).ToListAsync();
Console.WriteLine("\nCell 208 Stock:");
foreach (var stock in stocks)
{
    Console.WriteLine($"Batch: {stock.BatchId}, Qty: {stock.Quantity}, UnitVol: {stock.Batch.Product.UnitVolume}, TotalVol: {stock.Quantity * stock.Batch.Product.UnitVolume}");
}
