const { app, BrowserWindow } = require('electron');
const path = require('path');

console.log('Starting Monarch AI...');
console.log('app:', app);

function createWindow() {
    const mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true
        }
    });

    // Load a simple HTML
    mainWindow.loadURL('https://monarch-ai.lovable.app');
}

app.whenReady().then(() => {
    console.log('App is ready!');
    createWindow();
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
