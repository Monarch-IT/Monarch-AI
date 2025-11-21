const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

// Define paths on D: drive
const tempDir = 'D:\\Projects\\Monarch-AI\\build-temp';
const cacheDir = 'D:\\Projects\\Monarch-AI\\builder-cache';

// Ensure directories exist
if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });

console.log('Starting build with D: drive configuration...');
console.log(`TEMP: ${tempDir}`);
console.log(`ELECTRON_BUILDER_CACHE: ${cacheDir}`);

// Use cmd /c to execute npm on Windows reliably
const child = spawn('cmd', ['/c', 'npm', 'run', 'build'], {
    stdio: 'inherit',
    env: {
        ...process.env,
        TEMP: tempDir,
        TMP: tempDir,
        ELECTRON_BUILDER_CACHE: cacheDir
    },
    cwd: path.join(__dirname, '..')
});

child.on('close', (code) => {
    console.log(`Build process exited with code ${code}`);
    process.exit(code);
});
