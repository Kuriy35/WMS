$apiDir = "C:\Users\Kuriy\Desktop\Бази_Даних_Курсова\backend\WarehouseSystem\WarehouseSystem.API"
$clientDir = "C:\Users\Kuriy\Desktop\Бази_Даних_Курсова\CheckDB"
$logFile = "C:\Users\Kuriy\Desktop\Бази_Даних_Курсова\check_api_final.log"

$job = Start-Process dotnet 'run' -WorkingDirectory $apiDir -PassThru -WindowStyle Hidden
Start-Sleep -Seconds 10
try {
    dotnet run --project "$clientDir\CheckDB.csproj" | Out-File -FilePath $logFile -Encoding utf8
} catch {
    Write-Output "Failed to run client: $_" | Out-File -FilePath $logFile -Encoding utf8 -Append
}
Stop-Process -Id $job.Id -Force
