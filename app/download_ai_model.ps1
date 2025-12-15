$modelUrl = "https://huggingface.co/microsoft/Phi-3-mini-4k-instruct-gguf/resolve/main/Phi-3-mini-4k-instruct-q4.gguf"
$outDir = "d:\Projects\Monarch-AI\app\src-tauri\resources"
$outFile = "$outDir\phi3-mini-4k-instruct-q4.gguf"

# Create resources dir if not exists
if (!(Test-Path -Path $outDir)) {
    New-Item -ItemType Directory -Path $outDir | Out-Null
}

Write-Host "Downloading Phi-3 Mini 4k Instruct (Q4 GGUF)... This is ~2.4GB."
Write-Host "Please wait..."

Invoke-WebRequest -Uri $modelUrl -OutFile $outFile

Write-Host "Download complete. Model saved to $outFile"
