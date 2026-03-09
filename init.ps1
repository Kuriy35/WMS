$response = Invoke-RestMethod -Uri "http://localhost:5000/api/auth/login" -Method Post -Body '{"username":"admin","password":"admin123"}' -ContentType "application/json"
$token = $response.token

$headers = @{ "Authorization" = "Bearer $token" }

Write-Host "Loading initial data..."
Invoke-RestMethod -Uri "http://localhost:5000/api/settings/load-initial-data" -Method Post -Headers $headers -ContentType "application/json"

Write-Host "Generating demo data..."
Invoke-RestMethod -Uri "http://localhost:5000/api/settings/generate-demo-data" -Method Post -Headers $headers -ContentType "application/json"

Write-Host "Done."
