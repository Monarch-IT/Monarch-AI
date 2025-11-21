const { spawn } = require('child_process');
const path = require('path');

// Start electron-vite in dev mode
const electronVite = spawn('npx', ['electron-vite', 'dev'], {
    cwd: path.join(__dirname, '..'),
    stdio: 'inherit',
    shell: true
});

electronVite.on('error', (error) => {
    console.error('Failed to start electron-vite:', error);
    process.exit(1);
});

electronVite.on('exit', (code) => {
    if (code !== 0) {
        console.error(`electron-vite exited with code ${code}`);
    }
    process.exit(code);
});
