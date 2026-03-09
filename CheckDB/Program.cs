using System;
using Npgsql;

class Program
{
    static void Main()
    {
        string connStr = "Host=localhost;Port=5433;Database=wms_db;Username=postgres;Password=postgres";
        using var conn = new NpgsqlConnection(connStr);
        conn.Open();

        Console.WriteLine("Clearing tables...");
        try {
            using var cmd = new NpgsqlCommand(@"
                TRUNCATE TABLE inventory_line, inventory, stock, document_detail, document, log CASCADE;
                TRUNCATE TABLE batch CASCADE;
                TRUNCATE TABLE product CASCADE;
                TRUNCATE TABLE category CASCADE;
                TRUNCATE TABLE storage_cell CASCADE;
                UPDATE warehouse SET manager_id = NULL;
                TRUNCATE TABLE warehouse CASCADE;
                TRUNCATE TABLE counterparty CASCADE;
            ", conn);
            cmd.ExecuteNonQuery();
            Console.WriteLine("Cleared all dynamic and base tables successfully.");
        } catch (Exception ex) {
            Console.WriteLine($"Error: {ex.Message}");
        }
    }
}
