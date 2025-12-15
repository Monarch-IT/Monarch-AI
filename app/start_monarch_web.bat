@echo off
echo Starting Monarch AI (Web Mode)...
cd /d "d:\Projects\Monarch-AI\app"
start "" http://localhost:5173
npm run dev
