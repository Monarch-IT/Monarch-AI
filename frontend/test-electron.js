const electron = require('electron');
console.log('electron:', electron);
console.log('electron.app:', electron.app);
console.log('typeof electron:', typeof electron);

if (electron && electron.app) {
    console.log('✅ Electron app is available');
    electron.app.whenReady().then(() => {
        console.log('✅ App is ready!');
        electron.app.quit();
    });
} else {
    console.error('❌ electron.app is undefined!');
    console.error('electron value:', JSON.stringify(electron));
    process.exit(1);
}
