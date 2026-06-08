#!/usr/bin/env pwsh
# Windows: 检查所有后端 API 健康状态
$base = "http://localhost:3000"
$endpoints = @("/api/chat", "/api/agent", "/api/workflow", "/api/knowledge", "/api/tools", "/api/memory", "/api/marketplace/agents", "/api/eval/runs", "/api/cost/summary", "/api/prompt")

foreach ($ep in $endpoints) {
  try {
    $res = Invoke-WebRequest -Uri "$base$ep" -Method Get -TimeoutSec 3 -ErrorAction Stop
    Write-Host "✅ $ep — $($res.StatusCode)" -ForegroundColor Green
  } catch {
    Write-Host "❌ $ep — 不可达" -ForegroundColor Red
  }
}
 