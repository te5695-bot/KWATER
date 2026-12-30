# 오프라인 실행 패키지 생성 (어떤 PC에서든 압축 해제 후 app/index.html 더블클릭으로 동작)
# 결과: dist/water-living-check-national-offline.zip
param([string]$OutDir = "dist")
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$outDirPath = Join-Path $root $OutDir
New-Item -ItemType Directory -Force $outDirPath | Out-Null
$out = Join-Path $outDirPath "water-living-check-national-offline.zip"
if (Test-Path $out) { Remove-Item $out -Force }

$tar = Get-Command tar.exe -ErrorAction SilentlyContinue
if ($tar) {
  & tar.exe -a -c -f $out `
    --exclude "water-living-check-national/data/raw" `
    --exclude "water-living-check-national/node_modules" `
    --exclude "water-living-check-national/site-src/node_modules" `
    --exclude "water-living-check-national/site-src/dist" `
    --exclude "water-living-check-national/data/raw/kapt/maintenance_raw.jsonl" `
    water-living-check-national
  if ($LASTEXITCODE -ne 0) { Write-Host "tar 실패"; exit 1 }
} else {
  # tar 가 없는 Windows(구버전) 대비: Compress-Archive 로 임시 복사 후 압축
  $tmp = Join-Path $env:TEMP ("wlc_zip_" + [guid]::NewGuid().ToString("N"))
  New-Item -ItemType Directory -Force $tmp | Out-Null
  Copy-Item "water-living-check-national" (Join-Path $tmp "water-living-check-national") -Recurse
  Remove-Item (Join-Path $tmp "water-living-check-national\data\raw") -Recurse -Force -ErrorAction SilentlyContinue
  Remove-Item (Join-Path $tmp "water-living-check-national\node_modules") -Recurse -Force -ErrorAction SilentlyContinue
  Remove-Item (Join-Path $tmp "water-living-check-national\site-src\node_modules") -Recurse -Force -ErrorAction SilentlyContinue
  Remove-Item (Join-Path $tmp "water-living-check-national\site-src\dist") -Recurse -Force -ErrorAction SilentlyContinue
  Compress-Archive -Path (Join-Path $tmp "water-living-check-national") -DestinationPath $out -Force
  Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
}

$mb = [math]::Round((Get-Item $out).Length / 1MB, 1)
Write-Host "생성: $out ($mb MB)"
Write-Host "검증: 압축 해제 후 water-living-check-national/app/index.html 을 브라우저로 열면 됩니다(인터넷 불필요)."
