using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WarehouseSystem.Application.Interfaces;
using System.Security.Claims;
using System.Threading.Tasks;
using System;
using System.Text.Json.Serialization;

namespace WarehouseSystem.API.Controllers;

[ApiController]
[Route("api/[controller]")]
// [Authorize(Roles = "admin")]
[IgnoreAntiforgeryToken]
public class AdminController : ControllerBase
{
    private readonly IDataInitializationService _dataInitService;

    private record InitStatusResponse(
        [property: JsonPropertyName("currentStage")] string CurrentStage,
        [property: JsonPropertyName("completedStages")] List<string> CompletedStages,
        [property: JsonPropertyName("technicalLogs")] List<string> TechnicalLogs,
        [property: JsonPropertyName("isRunning")] bool IsRunning
    );

    public AdminController(IDataInitializationService dataInitService)
    {
        _dataInitService = dataInitService;
    }

    [HttpPost("load-initial-data")]
    public async Task<IActionResult> LoadInitialData([FromQuery] string? source)
    {
        try
        {
            var adminUserId = 1;

            var result = await _dataInitService.LoadInitialDataAsync(adminUserId, source);
            return Ok(result);
        }
        catch (Exception ex)
        {
            Console.WriteLine("=== LOAD INIT EXCEPTION ===");
            Console.WriteLine(ex.ToString());
            System.IO.File.WriteAllText("error_trace.txt", ex.ToString());
            return StatusCode(500, new { message = "Failed to load initial data", error = ex.ToString() });
        }
    }

    [HttpPost("generate-demo-data")]
    public async Task<IActionResult> GenerateDemoData()
    {
        try
        {
            var adminUserId = 1;

            var result = await _dataInitService.GenerateDemoDataAsync(adminUserId);
            var validation = await _dataInitService.RunValidationQueriesAsync();
            return Ok(new { generated = result, validationResults = validation });
        }
        catch (Exception ex)
        {
            Console.WriteLine("=== GENERATE DEMO EXCEPTION ===");
            Console.WriteLine(ex.ToString());
            System.IO.File.WriteAllText("error_trace.txt", ex.ToString());
            return StatusCode(500, new { message = "Failed to generate demo data", error = ex.ToString() });
        }
    }

    [HttpGet("init-status")]
    public IActionResult GetInitStatus()
    {
        var response = new InitStatusResponse(
            WarehouseSystem.Infrastructure.Services.InitProgress.CurrentStage,
            WarehouseSystem.Infrastructure.Services.InitProgress.CompletedStages,
            WarehouseSystem.Infrastructure.Services.InitProgress.TechnicalLogs,
            WarehouseSystem.Infrastructure.Services.InitProgress.IsRunning
        );
        
        // Final verification log
        if (response.TechnicalLogs.Count > 0)
        {
            Console.WriteLine($"[DEBUG]-Status-API-Returning-{response.TechnicalLogs.Count}-Logs.");
        }

        return Ok(response);
    }
    
    [HttpPost("clear-db")]
    public async Task<IActionResult> ClearDb()
    {
        try
        {
            var result = await _dataInitService.ClearDatabaseAsync();
            return Ok(result);
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = "Failed to clear database", error = ex.ToString() });
        }
    }

    [HttpGet("diag")]
    public IActionResult Diag()
    {
        var assembly = typeof(WarehouseSystem.Infrastructure.Services.DataInitializationService).Assembly;
        var resources = assembly.GetManifestResourceNames();
        return Ok(new { 
            assemblyName = assembly.FullName,
            resources = resources 
        });
    }
}
