$modelUrl = "https://huggingface.co/TheBloke/Mistral-7B-Instruct-v0.2-GGUF/resolve/main/mistral-7b-instruct-v0.2.Q4_K_M.gguf"
$destPath = "resources/models/mistral-7b-instruct-v0.2.Q4_K_M.gguf"

if (Test-Path $destPath) {
    Write-Host "✅ Model already exists at $destPath"
} else {
    Write-Host "⬇️ Downloading Mistral-7B-Instruct-v0.2 (4.37 GB)... This may take a while."
    Invoke-WebRequest -Uri $modelUrl -OutFile $destPath
    Write-Host "✅ Download complete!"
}
