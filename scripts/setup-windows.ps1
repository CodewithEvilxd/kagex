param(
    [string]$OutDir = "_out",
    [string]$Distro = "",
    [switch]$SkipImages,
    [switch]$NoService
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
Push-Location $RepoRoot

try {
    if ($Distro) {
        $env:SANDBOXD_WSL_DISTRO = $Distro
    }

    Write-Host "=== 1. Checking Go & Windows/WSL2 prerequisites ==="
    go version | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Go 1.25+ is required on PATH." }
    if (-not (Get-Command wsl.exe -ErrorAction SilentlyContinue)) {
        throw "WSL2 (wsl.exe) is missing. Run 'wsl --install -d Ubuntu-24.04' in an elevated terminal and reboot."
    }

    Write-Host "=== 2. Building Windows & Linux WSL2/KVM binaries ==="
    powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $RepoRoot "scripts\build-windows.ps1") -OutDir $OutDir
    if ($LASTEXITCODE -ne 0) { throw "build-windows.ps1 failed" }

    $sandboxd = Join-Path $OutDir "bin\sandboxd.exe"
    $sandboxctl = Join-Path $OutDir "bin\sandboxctl.exe"

    $targetDistro = $Distro
    if (-not $targetDistro) { $targetDistro = $env:SANDBOXD_WSL_DISTRO }
    if (-not $targetDistro) {
        $rawList = ((& wsl.exe -l -q) 2>$null | Out-String) -replace "`0", ""
        foreach ($line in ($rawList -split "`r?`n")) {
            $d = $line.Trim()
            if ($d -and ($d -notmatch '^docker-desktop')) { $targetDistro = $d; break }
        }
    }
    if (-not $targetDistro) {
        throw "No WSL2 Linux distro found. Install one with 'wsl --install -d Ubuntu-24.04' and reboot if prompted."
    }

    Write-Host "=== 3. Installing Firecracker, nftables, iproute2, e2fsprogs in WSL2 ($targetDistro) ==="
    $env:SANDBOXD_WSL_DISTRO = $targetDistro
    & $sandboxd setup-wsl
    if ($LASTEXITCODE -ne 0) { throw "sandboxd setup-wsl failed" }

    $imgDir = Join-Path $RepoRoot (Join-Path $OutDir "images")
    if (-not $SkipImages) {
        $needImages = $true
        $wslArch = ((& wsl.exe -d $targetDistro -u root -- uname -m) | Out-String).Trim()
        $arch = if ($wslArch -match "aarch64|arm64") { "arm64" } else { "amd64" }
        if ((Test-Path (Join-Path $imgDir "vmlinux-$arch")) -and (Test-Path (Join-Path $imgDir "base-rootfs-$arch.ext4"))) {
            $needImages = $false
        }
        if ($needImages) {
            Write-Host "=== 4. Building guest kernel & Ubuntu 24.04 rootfs inside WSL2 ($targetDistro) ==="
            $wslRepo = (& wsl.exe -d $targetDistro -- wslpath -u $RepoRoot | Out-String).Trim()
            & wsl.exe -d $targetDistro -u root -- sh -c "cd '$wslRepo' && ./infra/scripts/fetch-kernel.sh && ./infra/scripts/build-rootfs.sh"
            if ($LASTEXITCODE -ne 0) { throw "Guest image build failed inside WSL2" }
        } else {
            Write-Host "=== 4. Guest images already present under $imgDir ==="
        }
    }

    Write-Host "=== 5. Installing kagex daemon & artifacts ==="
    $installArgs = @("install", "--artifacts", $OutDir)
    if ($NoService) {
        $installArgs += "--no-service"
    }
    & $sandboxd @installArgs
    if ($LASTEXITCODE -ne 0) { throw "sandboxd install failed" }

    Write-Host "=== 6. Verifying health & readiness ==="
    & $sandboxd doctor
    if ($LASTEXITCODE -ne 0) { throw "sandboxd doctor check failed" }
    if (-not $NoService) {
        & $sandboxctl doctor
        if ($LASTEXITCODE -ne 0) { throw "sandboxctl doctor check failed" }
    }
    Write-Host "Kagex Windows setup complete! Add $((Resolve-Path (Join-Path $OutDir 'bin')).Path) to your user PATH to invoke sandboxctl / sandboxd / sandbox-mcp anywhere."
} finally {
    Pop-Location
}
