$job = Start-Process dotnet 'run' -WorkingDirectory 'C:\Users\Kuriy\Desktop\Бази_Даних_Курсова\backend\WarehouseSystem\WarehouseSystem.API' -PassThru -NoNewWindow
Start-Sleep 15
$output = @()

$output += "Invoking load-initial-data..."
try {
    $r1 = Invoke-RestMethod 'http://localhost:5000/api/admin/load-initial-data' -Method Post -TimeoutSec 120
    $output += ($r1 | ConvertTo-Json -Depth 5)
} catch {
    $output += "Load Failed: $_"
}

$output += "Invoking generate-demo-data..."
try {
    $r2 = Invoke-RestMethod 'http://localhost:5000/api/admin/generate-demo-data' -Method Post -TimeoutSec 300
    $output += ($r2 | ConvertTo-Json -Depth 5)
} catch {
    $output += "Gen Failed: $_"
}

$output | Out-File -FilePath 'C:\Users\Kuriy\Desktop\Бази_Даних_Курсова\init_output.log'
Stop-Process -Id $job.Id -Force
