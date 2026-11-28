param(
  [string]$Arch = "",
  [string]$OutDir = "_out"
)

$ErrorActionPreference = "Stop"
$Root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location $Root

if (-not $Arch) {
  if ($env:PROCESSOR_ARCHITECTURE -eq "ARM64" -or [System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture -eq "Arm64") {
    $Arch = "arm64"
  } else {
    $Arch = "amd64"
  }
}

$OutBase = if ([System.IO.Path]::IsPathRooted($OutDir)) { $OutDir } else { Join-Path $Root $OutDir }
$OutBin = Join-Path $OutBase "bin"
$OutLinuxBin = Join-Path $OutBin ("linux-" + $Arch)
New-Item -ItemType Directory -Force -Path $OutBin | Out-Null
New-Item -ItemType Directory -Force -Path $OutLinuxBin | Out-Null

$Version = "dev"
if ((Test-Path (Join-Path $Root ".git")) -and (Get-Command git -ErrorAction SilentlyContinue)) {
  $prevPref = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  $gitVer = (& git describe --tags --always --dirty 2>$null)
  if ($LASTEXITCODE -eq 0 -and $gitVer) { $Version = "$gitVer".Trim() }
  $ErrorActionPreference = $prevPref
}
$LdFlags = "-s -w -X github.com/codewithevilxd/kagex/internal/version.Version=$Version"
$AgentLdFlags = "-s -w -X github.com/codewithevilxd/kagex/internal/guest/server.Version=$Version"

Write-Host "Building native Windows binaries (windows/$Arch)..." -ForegroundColor Cyan
$env:CGO_ENABLED = "0"
$env:GOOS = "windows"
$env:GOARCH = $Arch
foreach ($cmd in @("sandboxd", "sandboxctl", "sandbox-mcp")) {
  go build -trimpath -ldflags $LdFlags -o (Join-Path $OutBin "$cmd.exe") "./cmd/$cmd"
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

Write-Host "Building static Linux WSL2/KVM guest & host binaries (linux/$Arch)..." -ForegroundColor Cyan
$env:GOOS = "linux"
$env:GOARCH = $Arch
go build -trimpath -ldflags $AgentLdFlags -o (Join-Path $OutBin "sandbox-agent-linux-$Arch") ./cmd/sandbox-agent
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

foreach ($cmd in @("sandboxd", "sandboxctl", "sandbox-mcp")) {
  go build -trimpath -ldflags $LdFlags -o (Join-Path $OutLinuxBin $cmd) "./cmd/$cmd"
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

Remove-Item Env:\GOOS -ErrorAction SilentlyContinue
Remove-Item Env:\GOARCH -ErrorAction SilentlyContinue
Remove-Item Env:\CGO_ENABLED -ErrorAction SilentlyContinue

Write-Host "Built all artifacts cleanly under $OutBin" -ForegroundColor Green
