$job = Start-Process dotnet 'run' -WorkingDirectory 'C:\Users\Kuriy\Desktop\Бази_Даних_Курсова\backend\WarehouseSystem\WarehouseSystem.API' -PassThru -NoNewWindow
$maxRetries = 15
for ($i = 0; $i -lt $maxRetries; $i++) {
    Start-Sleep 2
    try {
        $res = Invoke-RestMethod 'http://localhost:5000/api/admin/load-initial-data' -Method Get -TimeoutSec 120
        Write-Output "SUCCESS:"
        $res | ConvertTo-Json -Depth 5
        break
    } catch {
        $ex = $_.Exception
        if ($ex.Response) {
            Write-Output "HTTP ERROR:"
            $reader = New-Object System.IO.StreamReader($ex.Response.GetResponseStream())
            Write-Output $reader.ReadToEnd()
            break
        } else {
            Write-Output "Waiting for server... ($i)"
        }
    }
}
Stop-Process -Id $job.Id -Force
