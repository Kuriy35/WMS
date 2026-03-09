using System;
using System.Net.Http;
using System.Threading.Tasks;
using System.IO;

class Program
{
    static async Task Main()
    {
        using var client = new HttpClient();
        try
        {
            var res = await client.GetAsync("http://localhost:5000/api/admin/load-initial-data");
            var text = await res.Content.ReadAsStringAsync();
            Console.WriteLine($"Status: {res.StatusCode}");
            Console.WriteLine(text);
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Error: {ex.Message}");
        }
    }
}
