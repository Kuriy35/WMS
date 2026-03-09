using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Npgsql;
using WarehouseSystem.Domain.Entities;
using WarehouseSystem.Domain.Enums;

namespace WarehouseSystem.Infrastructure.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Role> Roles => Set<Role>();
    public DbSet<User> Users => Set<User>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<Warehouse> Warehouses => Set<Warehouse>();
    public DbSet<StorageCell> StorageCells => Set<StorageCell>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<Batch> Batches => Set<Batch>();
    public DbSet<Stock> Stocks => Set<Stock>();
    public DbSet<Counterparty> Counterparties => Set<Counterparty>();
    public DbSet<Document> Documents => Set<Document>();
    public DbSet<DocumentDetail> DocumentDetails => Set<DocumentDetail>();
    public DbSet<Inventory> Inventories => Set<Inventory>();
    public DbSet<InventoryLine> InventoryLines => Set<InventoryLine>();
    public DbSet<Log> Logs => Set<Log>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);

        // ── Global query filters (soft delete) ───────────────────────────────
        modelBuilder.Entity<User>().HasQueryFilter(u => !u.IsDeleted);
        modelBuilder.Entity<Product>().HasQueryFilter(p => !p.IsDeleted);
        modelBuilder.Entity<Counterparty>().HasQueryFilter(c => !c.IsDeleted);
        modelBuilder.Entity<Warehouse>().HasQueryFilter(w => !w.IsDeleted);

        // ── Table name mapping ─────────────────────────────────────────────────
        // Renamed from "user" (PostgreSQL reserved word) to app_user
        modelBuilder.Entity<User>().ToTable("app_user", "public");
        modelBuilder.Entity<Role>().ToTable("role");
        modelBuilder.Entity<RefreshToken>().ToTable("refresh_token");
        modelBuilder.Entity<Warehouse>().ToTable("warehouse");
        modelBuilder.Entity<StorageCell>().ToTable("storage_cell");
        modelBuilder.Entity<Category>().ToTable("category");
        modelBuilder.Entity<Product>().ToTable("product");
        modelBuilder.Entity<Batch>().ToTable("batch");
        modelBuilder.Entity<Stock>().ToTable("stock");
        modelBuilder.Entity<Counterparty>().ToTable("counterparty");
        modelBuilder.Entity<Document>().ToTable("document");
        modelBuilder.Entity<DocumentDetail>().ToTable("document_detail");
        modelBuilder.Entity<Inventory>().ToTable("inventory");
        modelBuilder.Entity<InventoryLine>().ToTable("inventory_line");
        modelBuilder.Entity<Log>().ToTable("log");

        // ── Stock: composite primary key ──────────────────────────────────────
        modelBuilder.Entity<Stock>().HasKey(s => new { s.BatchId, s.CellId });
        modelBuilder.Entity<Stock>().Property(s => s.BatchId).HasColumnName("batch_id");
        modelBuilder.Entity<Stock>().Property(s => s.CellId).HasColumnName("cell_id");
        modelBuilder.Entity<Stock>().Property(s => s.Quantity).HasColumnName("quantity");
        modelBuilder.Entity<Stock>().Property(s => s.UpdatedAt).HasColumnName("updated_at");

        // ── InventoryLine: GENERATED column — never written by EF ─────────────
        modelBuilder.Entity<InventoryLine>()
            .Property(il => il.Discrepancy)
            .HasColumnName("discrepancy")
            .HasComputedColumnSql("actual_qty - expected_qty", stored: true);

        // ── PostgreSQL enum mapping (types are defined in 01_schema.sql) ──────
        modelBuilder.Entity<Product>()
            .Property(p => p.Unit)
            .HasColumnType("product_unit")
            .HasColumnName("unit");

        modelBuilder.Entity<Counterparty>()
            .Property(c => c.Type)
            .HasColumnType("counterparty_type")
            .HasColumnName("type");

        modelBuilder.Entity<Document>()
            .Property(d => d.Type)
            .HasColumnType("document_type")
            .HasColumnName("type");

        modelBuilder.Entity<Document>()
            .Property(d => d.Status)
            .HasColumnType("document_status")
            .HasColumnName("status");

        modelBuilder.Entity<Inventory>()
            .Property(i => i.Status)
            .HasColumnType("inventory_status")
            .HasColumnName("status");

        modelBuilder.Entity<Log>()
            .Property(l => l.ActionType)
            .HasColumnType("action_type")
            .HasColumnName("action_type");

        // ── Snake_case column mapping for all other properties ─────────────────
        // StorageCell
        modelBuilder.Entity<StorageCell>().Property(s => s.WarehouseId).HasColumnName("warehouse_id");
        modelBuilder.Entity<StorageCell>().Property(s => s.MaxCapacity).HasColumnName("max_capacity");

        // Product
        modelBuilder.Entity<Product>().Property(p => p.Sku).HasColumnName("sku");
        modelBuilder.Entity<Product>().Property(p => p.UnitVolume).HasColumnName("unit_volume");
        modelBuilder.Entity<Product>().Property(p => p.MinStockLevel).HasColumnName("min_stock_level");
        modelBuilder.Entity<Product>().Property(p => p.CategoryId).HasColumnName("category_id");
        modelBuilder.Entity<Product>().Property(p => p.IsDeleted).HasColumnName("is_deleted");

        // Batch
        modelBuilder.Entity<Batch>().Property(b => b.ProductId).HasColumnName("product_id");
        modelBuilder.Entity<Batch>().Property(b => b.PurchasePrice).HasColumnName("purchase_price");
        modelBuilder.Entity<Batch>().Property(b => b.ManufactureDate).HasColumnName("manufacture_date");
        modelBuilder.Entity<Batch>().Property(b => b.ExpiryDate).HasColumnName("expiry_date");
        modelBuilder.Entity<Batch>().Property(b => b.CreatedAt).HasColumnName("created_at");

        // Document
        modelBuilder.Entity<Document>().Property(d => d.DateCreated).HasColumnName("date_created");
        modelBuilder.Entity<Document>().Property(d => d.ClosedAt).HasColumnName("closed_at");
        modelBuilder.Entity<Document>().Property(d => d.WarehouseSrcId).HasColumnName("warehouse_src_id");
        modelBuilder.Entity<Document>().Property(d => d.WarehouseDstId).HasColumnName("warehouse_dst_id");
        modelBuilder.Entity<Document>().Property(d => d.CounterpartyId).HasColumnName("counterparty_id");
        modelBuilder.Entity<Document>().Property(d => d.UserId).HasColumnName("user_id");

        // DocumentDetail
        modelBuilder.Entity<DocumentDetail>().Property(d => d.DocumentId).HasColumnName("document_id");
        modelBuilder.Entity<DocumentDetail>().Property(d => d.BatchId).HasColumnName("batch_id");
        modelBuilder.Entity<DocumentDetail>().Property(d => d.CellSrcId).HasColumnName("cell_src_id");
        modelBuilder.Entity<DocumentDetail>().Property(d => d.CellDstId).HasColumnName("cell_dst_id");
        modelBuilder.Entity<DocumentDetail>().Property(d => d.PricePerUnit).HasColumnName("price_per_unit");

        // Inventory
        modelBuilder.Entity<Inventory>().Property(i => i.WarehouseId).HasColumnName("warehouse_id");
        modelBuilder.Entity<Inventory>().Property(i => i.DateStarted).HasColumnName("date_started");
        modelBuilder.Entity<Inventory>().Property(i => i.DateCompleted).HasColumnName("date_completed");
        modelBuilder.Entity<Inventory>().Property(i => i.UserId).HasColumnName("user_id");

        // InventoryLine
        modelBuilder.Entity<InventoryLine>().Property(il => il.InventoryId).HasColumnName("inventory_id");
        modelBuilder.Entity<InventoryLine>().Property(il => il.BatchId).HasColumnName("batch_id");
        modelBuilder.Entity<InventoryLine>().Property(il => il.CellId).HasColumnName("cell_id");
        modelBuilder.Entity<InventoryLine>().Property(il => il.ExpectedQty).HasColumnName("expected_qty");
        modelBuilder.Entity<InventoryLine>().Property(il => il.ActualQty).HasColumnName("actual_qty");

        // Log
        modelBuilder.Entity<Log>().Property(l => l.UserId).HasColumnName("user_id");
        modelBuilder.Entity<Log>().Property(l => l.TableName).HasColumnName("table_name");
        modelBuilder.Entity<Log>().Property(l => l.RecordId).HasColumnName("record_id");
        modelBuilder.Entity<Log>().Property(l => l.ActionTime).HasColumnName("action_time");
        modelBuilder.Entity<Log>().Property(l => l.IpAddress).HasColumnName("ip_address");

        // RefreshToken
        modelBuilder.Entity<RefreshToken>().Property(r => r.UserId).HasColumnName("user_id");
        modelBuilder.Entity<RefreshToken>().Property(r => r.TokenHash).HasColumnName("token_hash");
        modelBuilder.Entity<RefreshToken>().Property(r => r.ExpiresAt).HasColumnName("expires_at");
        modelBuilder.Entity<RefreshToken>().Property(r => r.IsRevoked).HasColumnName("is_revoked");
        modelBuilder.Entity<RefreshToken>().Property(r => r.DeviceInfo).HasColumnName("device_info");
        modelBuilder.Entity<RefreshToken>().Property(r => r.CreatedAt).HasColumnName("created_at");

        // User
        modelBuilder.Entity<User>().Property(u => u.PasswordHash).HasColumnName("password_hash");
        modelBuilder.Entity<User>().Property(u => u.FullName).HasColumnName("full_name");
        modelBuilder.Entity<User>().Property(u => u.RoleId).HasColumnName("role_id");
        modelBuilder.Entity<User>().Property(u => u.IsDeleted).HasColumnName("is_deleted");
        modelBuilder.Entity<User>().Property(u => u.CreatedAt).HasColumnName("created_at");
        modelBuilder.Entity<User>().Property(u => u.IsSystem).HasColumnName("is_system");
        modelBuilder.Entity<User>().Property(u => u.Phone).HasColumnName("phone");

        // Warehouse
        modelBuilder.Entity<Warehouse>().Property(w => w.ManagerId).HasColumnName("manager_id");
        modelBuilder.Entity<Warehouse>().Property(w => w.IsDeleted).HasColumnName("is_deleted");

        // Counterparty
        modelBuilder.Entity<Counterparty>().Property(c => c.ContactPerson).HasColumnName("contact_person");
        modelBuilder.Entity<Counterparty>().Property(c => c.IsDeleted).HasColumnName("is_deleted");
        modelBuilder.Entity<Counterparty>().Property(c => c.UpdatedAt).HasColumnName("updated_at");

        // StorageCell unique constraint
        modelBuilder.Entity<StorageCell>()
            .HasIndex(sc => new { sc.WarehouseId, sc.Name })
            .IsUnique();

        // InventoryLine unique constraint
        modelBuilder.Entity<InventoryLine>()
            .HasIndex(il => new { il.InventoryId, il.BatchId, il.CellId })
            .IsUnique();
    }
}
