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
        
        try {
            using var cmd = new NpgsqlCommand("SELECT COUNT(*) FROM \"user\"", conn);
            var count = cmd.ExecuteScalar();
            Console.WriteLine($"\"user\" table count: {count}");
        } catch(Exception e) {
            Console.WriteLine(e.Message);
        }

        try {
            using var cmd = new NpgsqlCommand("SELECT COUNT(*) FROM app_user", conn);
            var count = cmd.ExecuteScalar();
            Console.WriteLine($"app_user table count: {count}");
        } catch(Exception e) {
            Console.WriteLine(e.Message);
        }
    }
}
