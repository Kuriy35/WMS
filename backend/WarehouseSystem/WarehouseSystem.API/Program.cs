using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Npgsql;
using Npgsql.NameTranslation;
using NpgsqlTypes;
using WarehouseSystem.API.Middleware;
using WarehouseSystem.Application.Interfaces;
using WarehouseSystem.Infrastructure.Auth;
using WarehouseSystem.Infrastructure.Data;
using WarehouseSystem.Infrastructure.Services;
using WarehouseSystem.Domain.Enums;

// Enable legacy timestamp behavior for Npgsql (crucial for local/unspecified and UTC comparisons)
AppContext.SetSwitch("Npgsql.EnableLegacyTimestampBehavior", true);

// Load .env file manually into system environment variables if it exists
var currentDir = Directory.GetCurrentDirectory();
var envPath = Path.Combine(currentDir, ".env");
if (!File.Exists(envPath))
{
    // Try parent if not found (for running from bin or nested project folder)
    var parent = Directory.GetParent(currentDir)?.FullName;
    if (parent != null) envPath = Path.Combine(parent, ".env");
}

if (File.Exists(envPath))
{
    Console.WriteLine($"[Initialization] - Loading-Variables - from-Local-.env - Path: {envPath}");
    foreach (var line in File.ReadAllLines(envPath))
    {
        if (string.IsNullOrWhiteSpace(line) || line.StartsWith("#")) continue;
        var parts = line.Split('=', 2);
        if (parts.Length == 2) Environment.SetEnvironmentVariable(parts[0].Trim(), parts[1].Trim());
    }
}

var builder = WebApplication.CreateBuilder(args);
builder.Configuration.AddEnvironmentVariables();

// ── Database ──────────────────────────────────────────────────────────────────
// Use NpgsqlDataSourceBuilder to ensure search_path=public on every connection.
// This is required because "user" is a PostgreSQL reserved word, and without
// an explicit search path the table cannot be resolved from just FROM "user".
var connStr = builder.Configuration.GetConnectionString("Default")!;

var dataSourceBuilder = new NpgsqlDataSourceBuilder(connStr);
dataSourceBuilder.ConnectionStringBuilder.SearchPath = "public";

// Map PostgreSQL enum types <-> C# enums (required for writes)
var enumNameTranslator = new NpgsqlSnakeCaseNameTranslator();
var upperCaseTranslator = new UpperCaseNameTranslator();
dataSourceBuilder.MapEnum<ProductUnit>("product_unit", enumNameTranslator);
dataSourceBuilder.MapEnum<CounterpartyType>("counterparty_type", enumNameTranslator);
dataSourceBuilder.MapEnum<DocumentType>("document_type", enumNameTranslator);
dataSourceBuilder.MapEnum<DocumentStatus>("document_status", enumNameTranslator);
dataSourceBuilder.MapEnum<InventoryStatus>("inventory_status", enumNameTranslator);
dataSourceBuilder.MapEnum<ActionType>("action_type", upperCaseTranslator);
var dataSource = dataSourceBuilder.Build();

builder.Services.AddSingleton<AuditSessionInterceptor>();
builder.Services.AddDbContext<AppDbContext>((sp, opt) =>
{
    opt.UseNpgsql(dataSource)
       .UseSnakeCaseNamingConvention()   // translates Username→username, FullName→full_name etc.
       .AddInterceptors(sp.GetRequiredService<AuditSessionInterceptor>());
});

// ── Auth ──────────────────────────────────────────────────────────────────────
var jwtSecret = builder.Configuration["Jwt:Secret"]!;
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(opt =>
    {
        opt.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer           = true,
            ValidateAudience         = true,
            ValidateLifetime         = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer              = builder.Configuration["Jwt:Issuer"],
            ValidAudience            = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey         = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret))
        };
        // Read JWT from httpOnly cookie
        opt.Events = new JwtBearerEvents
        {
            OnMessageReceived = ctx =>
            {
                ctx.Token = ctx.Request.Cookies["access_token"];
                return Task.CompletedTask;
            }
        };
    });
builder.Services.AddAuthorization();

// ── DI registrations ──────────────────────────────────────────────────────────
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();
builder.Services.AddScoped<IJwtTokenGenerator, JwtTokenGenerator>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IWarehouseService, WarehouseService>();
builder.Services.AddScoped<IProductService, ProductService>();
builder.Services.AddScoped<ICategoryService, CategoryService>();
builder.Services.AddScoped<ICounterpartyService, CounterpartyService>();
builder.Services.AddScoped<IBatchService, BatchService>();
builder.Services.AddScoped<IDocumentService, DocumentService>();
builder.Services.AddScoped<IInventoryService, InventoryService>();
builder.Services.AddScoped<IStockService, StockService>();
builder.Services.AddScoped<IReportService, ReportService>();
builder.Services.AddScoped<IDashboardService, DashboardService>();
builder.Services.AddScoped<IUserService, UserService>();
builder.Services.AddScoped<ILogService, LogService>();
builder.Services.AddScoped<IDataInitializationService, DataInitializationService>();
builder.Services.AddHttpClient();

builder.Services.AddControllers();

// ── CORS (frontend dev server) ────────────────────────────────────────────────
builder.Services.AddCors(opt =>
    opt.AddPolicy("FrontendDev", p =>
        p.WithOrigins("http://localhost:5173")
         .AllowAnyHeader()
         .AllowAnyMethod()
         .AllowCredentials()));

var app = builder.Build();

app.UseCors("FrontendDev");

// ── Middleware pipeline ───────────────────────────────────────────────────────
app.UseMiddleware<ExceptionHandlingMiddleware>();
app.UseMiddleware<CsrfValidationMiddleware>();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();

// ── Custom Translators (Must be at the end of the file with top-level statements) ──

// Custom translator for ALL CAPS enums (required for PG triggers which use TG_OP)
public class UpperCaseNameTranslator : INpgsqlNameTranslator
{
    public string TranslateMemberName(string clrName) => clrName.ToUpper();
    public string TranslateTypeName(string clrName) => clrName.ToLower();
}
