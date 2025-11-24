Add-Type -AssemblyName System.Drawing

$sourcePath = "C:\Users\Mukhammadamin\.gemini\antigravity\brain\b58aa2f9-393b-4c2a-82be-b49953fa709b\uploaded_image_1763884405293.jpg"
$destDir = "d:\Projects\Monarch-AI\app\src-tauri\icons"

# Ensure destination directory exists
if (-not (Test-Path $destDir)) {
    New-Item -ItemType Directory -Path $destDir -Force
}

$sourceImage = [System.Drawing.Image]::FromFile($sourcePath)

# Function to save as PNG
function Save-Png ($width, $height, $filename) {
    $rect = New-Object System.Drawing.Rectangle(0, 0, $width, $height)
    $bitmap = New-Object System.Drawing.Bitmap($width, $height)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.DrawImage($sourceImage, $rect)
    $bitmap.Save((Join-Path $destDir $filename), [System.Drawing.Imaging.ImageFormat]::Png)
    $graphics.Dispose()
    $bitmap.Dispose()
}

# Save PNGs
Save-Png 32 32 "32x32.png"
Save-Png 128 128 "128x128.png"
Save-Png 512 512 "icon.png"

# Save ICO (using a simple method, might need a specific ICO encoder for multi-size, but single size 256x256 often works for basic needs)
# For a proper ICO, we can use a .NET workaround or just save a 256x256 PNG as ICO (some tools accept it, but System.Drawing.Bitmap.Save(..., Icon) doesn't exist directly like that)
# Actually, we can use Icon.FromHandle for a basic icon, but it might be low quality.
# Better approach for ICO in pure PowerShell without external libs is tricky.
# However, we can try to just save a 256x256 PNG and hope tauri-winres accepts it if we header it right? No, RC needs real ICO.
# Let's try to use the Icon class.

$size = 256
$bitmap = New-Object System.Drawing.Bitmap($sourceImage, $size, $size)
$iconHandle = $bitmap.GetHicon()
$icon = [System.Drawing.Icon]::FromHandle($iconHandle)
$fileStream = New-Object System.IO.FileStream((Join-Path $destDir "icon.ico"), [System.IO.FileMode]::Create)
$icon.Save($fileStream)
$fileStream.Close()
[System.Drawing.Interop.Win32]::DestroyIcon($iconHandle)
$bitmap.Dispose()

$sourceImage.Dispose()

Write-Host "Icons generated successfully."
