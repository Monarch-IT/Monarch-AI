Write-Host "Setting up Monarch AI Intelligence (Ollama)..."

# Check if Ollama is installed
if (Get-Command "ollama" -ErrorAction SilentlyContinue) {
    Write-Host "✅ Ollama found."
    
    Write-Host "Pulling Llama3 model (approx 4.7GB)..."
    ollama pull llama3
    
    Write-Host "✅ Model ready. Restart Monarch AI."
}
else {
    Write-Host "❌ Ollama not found."
    Write-Host "Please download and install Ollama from https://ollama.com/"
    Start-Process "https://ollama.com/"
}
Pause
