using System;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Configuration;
using WarehouseSystem.Infrastructure.Data;
using WarehouseSystem.Application.Interfaces;
using WarehouseSystem.Infrastructure.Services;

var host = Host.CreateDefaultBuilder(args)
    .ConfigureAppConfiguration((context, config) => {
        config.AddJsonFile("c:\\Users\\Kuriy\\Desktop\\Бази_Даних_Курсова\\backend\\WarehouseSystem\\WarehouseSystem.API\\appsettings.json", optional: false);
    })
    .ConfigureServices((context, services) => {
        services.AddDbContext<AppDbContext>(options =>
            options.UseNpgsql(context.Configuration.GetConnectionString("Default")));
        services.AddScoped<IDocumentService, DocumentService>();
        services.AddScoped<IReportService, ReportService>();
    })
    .Build();

using var scope = host.Services.CreateScope();
var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

string dbDir = "c:\\Users\\Kuriy\\Desktop\\Бази_Даних_Курсова\\database";
string[] files = { "01_schema.sql", "02_views.sql", "03_triggers.sql", "04_procedures.sql" };

foreach (var file in files)
{
    string path = Path.Combine(dbDir, file);
    Console.WriteLine($"Applying {file}...");
    string sql = File.ReadAllText(path);
    
    // Split by common PostgreSQL delimiters if necessary, but ExecuteSqlRawAsync usually handles multiple statements if they are separated by ;
    try 
    {
        await db.Database.ExecuteSqlRawAsync(sql);
        Console.WriteLine($"Successfully applied {file}.");
    }
    catch (Exception ex)
    {
        Console.WriteLine($"Error applying {file}: {ex.Message}");
    }
}

Console.WriteLine("Done.");
