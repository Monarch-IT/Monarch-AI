$url = "https://raw.githubusercontent.com/pmndrs/drei-assets/master/hdri/potsdamer_platz_1k.hdr"
$out = "d:\Projects\Monarch-AI\app\public\textures\env_map.hdr"
Write-Host "Downloading HDR..."
Invoke-WebRequest -Uri $url -OutFile $out
Write-Host "Done."
