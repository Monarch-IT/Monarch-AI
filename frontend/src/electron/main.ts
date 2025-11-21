import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { join } from 'path'
import { exec } from 'child_process'
import { promisify } from 'util'
// import { initAutoUpdater } from './updater' // Temporarily disabled

const execAsync = promisify(exec)
const isDev = process.env.NODE_ENV !== 'production'



function createWindow(): void {
    // Create the browser window.
    const mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        show: false,
        frame: false,
        titleBarStyle: 'hidden',
        autoHideMenuBar: true,
        backgroundColor: '#0a0a0a',
        webPreferences: {
            preload: join(__dirname, '../preload/index.js'),
            sandbox: false,
            nodeIntegration: false,
            contextIsolation: true,
            webSecurity: true
        }
    })

    mainWindow.on('ready-to-show', () => {
        mainWindow.show()
    })

    mainWindow.webContents.setWindowOpenHandler((details) => {
        shell.openExternal(details.url)
        return { action: 'deny' }
    })

    // HMR for renderer base on electron-vite cli.
    // Load the remote URL for development or the local html file for production.
    if (isDev && process.env['ELECTRON_RENDERER_URL']) {
        mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
    } else {
        mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
    }
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
    // Set app user model id for windows
    if (process.platform === 'win32') {
        app.setAppUserModelId('com.monarchai.app')
    }

    createWindow()

    // Initialize auto-updater (only in production)
    // Temporarily disabled - will enable after fixing electron bundling
    // if (!isDev) {
    //     const mainWindow = BrowserWindow.getAllWindows()[0]
    //     if (mainWindow) {
    //         initAutoUpdater(mainWindow)
    //     }
    // }

    app.on('activate', function () {
        // On macOS it's common to re-create a window in the app when the
        // dock icon is clicked and there are no other windows open.
        if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit()
    }
})

// IPC Handlers - Window Controls
ipcMain.handle('minimize-window', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win) win.minimize();
});

ipcMain.handle('maximize-window', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win) {
        if (win.isMaximized()) {
            win.unmaximize();
        } else {
            win.maximize();
        }
    }
});

ipcMain.handle('close-window', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win) win.close();
});

// IPC Handlers - App Launcher
ipcMain.handle('open-url', async (_event, url) => {
    try {
        await shell.openExternal(url);
        return true;
    } catch (error) {
        console.error('Failed to open URL:', error);
        return false;
    }
});

ipcMain.handle('launch-desktop-app', async (_event, appPath) => {
    try {
        // Handle protocol URLs (like discord://)
        if (appPath.includes('://')) {
            await shell.openExternal(appPath);
            return true;
        }

        // Handle command-line executables (like 'code')
        if (!appPath.includes('\\') && !appPath.includes('/')) {
            await execAsync(`start "" "${appPath}"`);
            return true;
        }

        // Handle full paths to executables
        await execAsync(`start "" "${appPath}"`);
        return true;
    } catch (error) {
        console.error('Failed to launch desktop app:', error);
        return false;
    }
});
