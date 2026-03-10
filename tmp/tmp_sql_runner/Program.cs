using System;
using System.IO;
using Npgsql;

string connectionString = "Host=127.0.0.1;Port=5433;Database=wms_db;Username=postgres;Password=postgres;Include Error Detail=true";
string dbDir = @"c:\Users\Kuriy\Desktop\Бази_Даних_Курсова\database";
string[] files = { "01_schema.sql", "02_views.sql", "03_triggers.sql", "04_procedures.sql" };

using var conn = new NpgsqlConnection(connectionString);
conn.Open();

foreach (var file in files)
{
    string path = Path.Combine(dbDir, file);
    Console.WriteLine($"Applying {file}...");
    string sql = File.ReadAllText(path);
    
    using var cmd = new NpgsqlCommand(sql, conn);
    try 
    {
        cmd.ExecuteNonQuery();
        Console.WriteLine($"Successfully applied {file}.");
    }
    catch (Exception ex)
    {
        Console.WriteLine($"Error applying {file}: {ex.Message}");
    }
}

Console.WriteLine("Done.");
