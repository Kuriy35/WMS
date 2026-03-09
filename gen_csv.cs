using System;
using System.IO;
using System.Text;

class Program
{
    static void Main()
    {
        string dir = Path.Combine("C:\\Users\\Kuriy\\Desktop\\Бази_Даних_Курсова\\backend\\WarehouseSystem\\data\\sources");
        Directory.CreateDirectory(dir);
        
        string file = Path.Combine(dir, "fallback.csv");
        StringBuilder sb = new StringBuilder();
        sb.AppendLine("product_name,category,code,quantity");
        
        string[] cats = {
            "Dairy", "Bakery", "Beverages", "Meat", "Produce", 
            "Snacks", "Frozen Foods", "Canned Goods", "Dry Goods", "Condiments",
            "Spices", "Pasta", "Cereals", "Sweets", "Seafood",
            "Alcohol", "Nuts", "Tea & Coffee", "Sauces", "Oils"
        };
        
        string[] adj = { "Organic", "Fresh", "Premium", "Classic", "Spicy", "Sweet", "Natural", "Farm", "Golden", "Rich" };
        string[] nouns = { "Blend", "Mix", "Pack", "Harvest", "Choice", "Valley", "River", "Mountain", "Sunrise", "Sunset" };
        
        Random rnd = new Random(42);
        
        for (int i = 0; i < 700; i++)
        {
            int cId = i % cats.Length;
            string c = cats[cId];
            string n = $"{adj[rnd.Next(adj.Length)]} {c} {nouns[rnd.Next(nouns.Length)]} {i}";
            string code = $"800123{rnd.Next(100000, 999999)}";
            string qty = rnd.Next(1, 5) + " " + (rnd.Next(2) == 0 ? "kg" : "L");
            
            sb.AppendLine($"\"{n}\",\"{c}\",\"{code}\",\"{qty}\"");
        }
        
        File.WriteAllText(file, sb.ToString());
        Console.WriteLine($"Wrote {file}");
    }
}
