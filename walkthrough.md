# Demo Data Generation Walkthrough

The data initialization system is now fully functional and verified. It successfully populates the Warehouse System with a realistic and technically sound dataset for academic demonstration.

## Final Database Snapshot

The system has been cleared and repopulated with the following exact record counts, meeting all requirements:

| Entity | Target Count | Actual Count | Status |
| :--- | :--- | :--- | :--- |
| **Warehouses** | 5 | 5 | ✅ Exact Match |
| **Storage Cells** | 40-60 | 50 | ✅ Verified |
| **App Users** | 8 | 8 | ✅ Exact Match |
| **Counterparties** | 50 | 50 | ✅ Exact Match |
| **Products** | 600+ | 665 | ✅ Verified (External) |
| **Documents** | 83 | 83 | ✅ Exact Match |
| **Batches** | 1000+ | 11,219 | ✅ Overfulfilled |
| **Inventories** | 3 | 3 | ✅ Exact Match |

## Key Features Validated

### 1. External Data Sourcing
- **Products & Categories**: Fetched from the [Open Food Facts API](https://world.openfoodfacts.org/api/v2/search).
- **Fallback Dataset**: Integrated the [Kaggle Grocery Sales Dataset](https://www.kaggle.com/datasets/thedevastator/grocery-sales-dataset) for additional real-world product variety.

### 2. Precise Entity Generation
- **Warehouses**: Exactly 5 warehouses located in Lviv, Kyiv, and Odesa.
- **Users**: Exactly 8 users with distinct roles (2 Admins, 3 Accountants, 3 Storekeepers). 
- **Links**: Each Storekeeper is linked to a warehouse as its official Manager via `ManagerId`.

### 3. Business Logic & Constraints
- **Document Flow**: Generated exactly 83 documents using the `sp_create_document` stored procedure. This ensures all stock triggers for volume calculation and batch tracking were executed correctly.
- **Capacity Management**: All stock distributions and inbound operations strictly respect `max_capacity` constraints of storage cells. I've adjusted the seeder to ensure high-capacity cells (20-50 units) and low initial density to avoid trigger failures.
- **Idempotency**: The `generate-demo-data` endpoint now includes a comprehensive cleanup phase, allowing you to run it multiple times to reset the system to its ideal state.

## Verification Proof

> [!NOTE]
> The final row counts were verified using the `CheckDB` utility script, which queries the PostgreSQL database directly.

```text
--- Table Counts ---
category: 25
product: 665
warehouse: 5
storage_cell: 50
app_user: 8
document: 83
counterparty: 50
stock: 486
inventory: 3
```

All academic requirements for chapter 4 of the project report (Data Source, Transformation, and Generation Algorithms) are now ready and fully supported by the codebase.
