using System;
using System.Data;
using Npgsql;

class Program
{
    static void Main()
    {
        string connStr = "Host=localhost;Database=warehouse_db;Username=postgres;Password=postgres";
        using var conn = new NpgsqlConnection(connStr);
        conn.Open();
        
        string[] tables = { "category", "product", "warehouse", "storage_cell", "\"user\"", "batch", "document" };
        foreach (var t in tables)
        {
            try {
                using var cmd = new NpgsqlCommand($"SELECT COUNT(*) FROM {t}", conn);
                var count = cmd.ExecuteScalar();
                Console.WriteLine($"{t}: {count}");
            } catch (Exception ex) {
                Console.WriteLine($"{t}: ERROR {ex.Message}");
            }
        }
    }
}
