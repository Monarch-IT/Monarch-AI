# Monarch AI - Distribution Build Script (v2.4)

param(
    [switch]$SkipPython,
    [switch]$SkipLauncher,
    [switch]$SkipApp,
    [switch]$CreateInstaller
)

$ErrorActionPreference = "Stop"
$ProjectRoot = "d:\Programmer\Projects\Monarch-AI"
$DistFolder = $ProjectRoot + "\Distribution"
$PythonEnvFolder = $DistFolder + "\python_env"
$BuildBat = $ProjectRoot + "\build_tauri.bat"

Write-Host "============================"
Write-Host "MONARCH AI BUILD SYSTEM"
Write-Host "============================"

# Step 1: Create folders
Write-Host "[1/5] Folders..."
if (-not $SkipPython -and -not $SkipLauncher -and -not $SkipApp) {
    if (Test-Path $DistFolder) { Remove-Item -Recurse -Force $DistFolder }
}
New-Item -ItemType Directory -Path $DistFolder -Force | Out-Null
New-Item -ItemType Directory -Path ($DistFolder + "\resources") -Force | Out-Null
New-Item -ItemType Directory -Path ($DistFolder + "\resources\python") -Force | Out-Null
New-Item -ItemType Directory -Path ($DistFolder + "\resources\model") -Force | Out-Null
New-Item -ItemType Directory -Path ($DistFolder + "\resources\cursors") -Force | Out-Null

# Step 2: Launcher
if (-not $SkipLauncher) {
    Write-Host "[2/5] Launcher..."
    $launcherDir = $ProjectRoot + "\Launcher"
    $exe = $launcherDir + "\src-tauri\target\release\monarch-launcher.exe"
    if (Test-Path $exe) { Remove-Item $exe -Force }
    
    cmd.exe /c ($BuildBat + " " + $launcherDir)
    
    if (Test-Path $exe) { 
        Copy-Item $exe ($DistFolder + "\Monarch-Launcher.exe") -Force 
        Write-Host "  [OK] Launcher copied." -ForegroundColor Green
    }
    else {
        Write-Host "  [FAIL] Launcher build failed or binary not found." -ForegroundColor Red
        exit 1
    }
}

# Step 3: App
if (-not $SkipApp) {
    Write-Host "[3/5] App..."
    $appDir = $ProjectRoot + "\app"
    $exe = $appDir + "\src-tauri\target\release\monarch-ai.exe"
    if (Test-Path $exe) { Remove-Item $exe -Force }
    
    cmd.exe /c ($BuildBat + " " + $appDir)
    
    if (Test-Path $exe) { 
        Copy-Item $exe ($DistFolder + "\resources\monarch-ai.exe") -Force 
        Write-Host "  [OK] App copied." -ForegroundColor Green
    }
    else {
        Write-Host "  [FAIL] App build failed or binary not found." -ForegroundColor Red
        exit 1
    }
}

# Step 4: Python
if (-not $SkipPython) {
    Write-Host "[4/5] Python..."
    $pyVer = "3.11.9"
    $pyZip = $env:TEMP + "\py" + $pyVer + ".zip"
    $pyUrl = "https://www.python.org/ftp/python/" + $pyVer + "/python-" + $pyVer + "-embed-amd64.zip"
    
    if (-not (Test-Path $pyZip)) { Invoke-WebRequest -Uri $pyUrl -OutFile $pyZip }
    if (-not (Test-Path $PythonEnvFolder)) {
        Expand-Archive -Path $pyZip -DestinationPath $PythonEnvFolder -Force
    }
    
    $pth = $PythonEnvFolder + "\python311._pth"
    if (Test-Path $pth) {
        $c = Get-Content $pth
        $c = $c -replace "#import site", "import site"
        Set-Content $pth $c
    }
    
    $pipUrl = "https://bootstrap.pypa.io/get-pip.py"
    $pipPath = $PythonEnvFolder + "\get-pip.py"
    if (-not (Test-Path ($PythonEnvFolder + "\Scripts\pip.exe"))) {
        Invoke-WebRequest -Uri $pipUrl -OutFile $pipPath
        $pyExe = $PythonEnvFolder + "\python.exe"
        & $pyExe $pipPath --no-warn-script-location
    }
    
    $pyExe = $PythonEnvFolder + "\python.exe"
    Write-Host "  Installing packages..."
    $pkgs = "sympy", "pillow", "google-generativeai", "requests", "vosk", "duckduckgo_search", "huggingface-hub"
    & $pyExe -m pip install $pkgs --quiet --no-warn-script-location
    
    Write-Host "  Installing llama-cpp-python (CPU)..."
    & $pyExe -m pip install llama-cpp-python --quiet --prefer-binary --extra-index-url https://abetlen.github.io/llama-cpp-python/whl/cpu
    
    if (Test-Path $pipPath) { Remove-Item $pipPath -Force -ErrorAction SilentlyContinue }
}

# Step 5: Resources
Write-Host "[5/5] Resources..."
$src = $ProjectRoot + "\app\src-tauri\resources"
if (Test-Path ($src + "\python")) { Copy-Item ($src + "\python\*") ($DistFolder + "\resources\python\") -Recurse -Force }
if (Test-Path ($src + "\model")) { Copy-Item ($src + "\model\*") ($DistFolder + "\resources\model\") -Recurse -Force }

$curs = @("normal.cur", "hand.cur", "beam.cur", "busy.cur", "black_hole.cur")
foreach ($cur in $curs) {
    $p = $src + "\" + $cur
    if (Test-Path $p) { Copy-Item $p ($DistFolder + "\resources\cursors\") -Force }
}

Write-Host "Done."
Set-Location $ProjectRoot
