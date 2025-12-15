$baseUrl = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0/wasm"
$modelUrl = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task"
$outDir = "d:\Projects\Monarch-AI\app\public\models"

Write-Host "Downloading MediaPipe assets to $outDir..."

Invoke-WebRequest -Uri "$baseUrl/vision_wasm_internal.wasm" -OutFile "$outDir\vision_wasm_internal.wasm"
Invoke-WebRequest -Uri "$baseUrl/vision_wasm_internal.js" -OutFile "$outDir\vision_wasm_internal.js"
Invoke-WebRequest -Uri "$modelUrl" -OutFile "$outDir\hand_landmarker.task"

Write-Host "Download complete."
