# Diagnostics Complete: Fallback CSV & API Loading Issue

## Diagnostic Findings

### 1. Show the actual code on line 210
The check is:
```csharp
if (products.Count == 0) products = LoadFallbackCsv();
if (products.Count < 300) throw new Exception("Dataset is empty or too small.");
```

### 2. Verify the embedded resource
The temporary `GET /api/admin/diag` endpoint returned:
```json
{
  "assemblyName": "WarehouseSystem.Infrastructure, Version=1.0.0.0, Culture=neutral, PublicKeyToken=null",
  "resources": [
    "WarehouseSystem.Infrastructure.Data.fallback.csv"
  ]
}
```
The embedded resource is successfully compiled inside the `.dll`!

### 3. Verify the [.csproj](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.Infrastructure/WarehouseSystem.Infrastructure.csproj)
The [.csproj](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.Infrastructure/WarehouseSystem.Infrastructure.csproj) correctly contains:
```xml
  <ItemGroup>
    <EmbeddedResource Include="Data\fallback.csv" />
  </ItemGroup>
```

### 4. Verify the CSV file itself
The powershell command results show:
- Total lines: **701** (header + 700 items)
- First 3 lines:
```csv
product_name,category,code,quantity
"Natural Dairy Mix 0","Dairy","800123212966","3 kg"
"Premium Bakery Mountain 1","Bakery","800123561629","1 L"
```

### 5. Verify the API call
Testing the Open Food Facts API directly via `curl` and PowerShell shows that the API **is** returning large JSON payloads (no timeout). However, when parsing out `product_name`, `categories`, `code`, and `quantity` constraints, we drop a huge chunk of items missing these specific fields.

### 6. Check "minimum size" threshold
The minimum size required is `300` records (`if (products.Count < 300)`). 

## The Root Cause
When the user clicks **"Завантажити дані з API"**, the backend calls the Open Food Facts API and requests 1000 items. 
The code parses these items, keeping only ones that have all 4 required JSON fields (Name, Category, Code, Quantity). 
The number of valid parsed products is **greater than 0 but less than 300** (e.g., 200 items). 

Because `products.Count` is `200` (not `0`), the fallback logic is completely skipped:
```csharp
if (products.Count == 0) products = LoadFallbackCsv(); // FALSE, because count is 200, so fallback never runs!
if (products.Count < 300) throw new Exception("Dataset is empty or too small."); // TRUE! Crash!
```

## Proposed Changes

We must fix the fallback condition check so that it triggers if we fail to hit the 300 threshold, not just when the count is exactly 0.

### backend/WarehouseSystem/WarehouseSystem.Infrastructure/Services/DataInitializationService.cs
- Modify [FetchExternalProductsAsync](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.Infrastructure/Services/DataInitializationService.cs#156-214)
- Change `if (products.Count == 0) products = LoadFallbackCsv();` to `if (products.Count < 300) products = LoadFallbackCsv();`

## Verification Plan

### Automated Tests
- Once the threshold check is changed, I will hit the `/api/admin/load-initial-data` endpoint using the frontend (by running the frontend locally or triggering requests).
- The fallback will trigger automatically when the API doesn't satisfy the 300 threshold, allowing document generation to succeed.
