import { app, BrowserWindow, ipcMain, shell, Tray, Menu, nativeImage } from 'electron';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import AutoLaunch from 'auto-launch';

const execAsync = promisify(exec);

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false; // Flag to track if app is quitting


// Настройка автозапуска
const monarchAutoLauncher = new AutoLaunch({
    name: 'Monarch-AI',
    path: app.getPath('exe'),
});

// Проверка и включение автозапуска
monarchAutoLauncher.isEnabled().then((isEnabled: boolean) => {
    if (!isEnabled) {
        monarchAutoLauncher.enable();
        console.log('✅ Auto-launch enabled');
    }
}).catch((err: Error) => {
    console.error('Auto-launch error:', err);
});

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (require('electron-squirrel-startup')) {
    app.quit();
}

// Создание системного трея
const createTray = () => {
    const iconPath = path.join(__dirname, '../public/icon.png');
    const trayIcon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });

    tray = new Tray(trayIcon);

    const contextMenu = Menu.buildFromTemplate([
        {
            label: 'Показать Monarch-AI',
            click: () => {
                mainWindow?.show();
                mainWindow?.focus();
            }
        },
        {
            label: 'Скрыть в трей',
            click: () => {
                mainWindow?.hide();
            }
        },
        { type: 'separator' },
        {
            label: 'Автозапуск',
            type: 'checkbox',
            checked: true,
            click: async (menuItem) => {
                if (menuItem.checked) {
                    await monarchAutoLauncher.enable();
                } else {
                    await monarchAutoLauncher.disable();
                }
            }
        },
        { type: 'separator' },
        {
            label: 'Выход',
            click: () => {
                isQuitting = true;
                app.quit();
            }
        }
    ]);

    tray.setToolTip('Monarch-AI Assistant');
    tray.setContextMenu(contextMenu);

    // Двойной клик по трею - показать окно
    tray.on('double-click', () => {
        mainWindow?.show();
        mainWindow?.focus();
    });
};

const createWindow = () => {
    // Create the browser window.
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        frame: false, // Frameless for custom UI
        titleBarStyle: 'hidden',
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true,
            webSecurity: true
        },
        backgroundColor: '#0a0a0a',
        show: false, // Не показываем сразу, покажем после загрузки
    });

    // Показываем окно после загрузки
    mainWindow.once('ready-to-show', () => {
        mainWindow?.show();
        // Прогрев облачного сервера при запуске
        warmUpCloudServer();
    });

    // Обработка закрытия окна - минимизация в трей
    mainWindow.on('close', (event) => {
        if (!isQuitting) {
            event.preventDefault();
            mainWindow?.hide();
            return false;
        }
        return true;
    });

    // Load the app - development server or built files
    if (process.env.VITE_DEV_SERVER_URL) {
        mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
        mainWindow.webContents.openDevTools();
    } else {
        mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
    }
};

// Прогрев облачного сервера
async function warmUpCloudServer() {
    const serverUrl = process.env.VITE_SERVER_URL || 'https://monarch-ai-backend.onrender.com';

    try {
        console.log('🔥 Warming up cloud server...');
        const response = await fetch(`${serverUrl}/health`);
        const data = await response.json();
        console.log('✅ Cloud server ready:', data);
    } catch (error) {
        console.warn('⚠️ Cloud server not available, working in offline mode');
    }
}

app.on('ready', () => {
    createWindow();
    createTray();
});

app.on('window-all-closed', () => {
    // На Windows не выходим полностью, остаёмся в трее
    if (process.platform !== 'darwin' && !isQuitting) {
        // Не выходим, остаёмся в трее
    } else if (process.platform === 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});

// Перед выходом
app.on('before-quit', () => {
    isQuitting = true;
});

// IPC Handlers - Window Controls
ipcMain.handle('minimize-window', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    win?.minimize();
});

ipcMain.handle('maximize-window', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win?.isMaximized()) {
        win.unmaximize();
    } else {
        win?.maximize();
    }
});

ipcMain.handle('close-window', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    // Скрываем в трей вместо закрытия
    win?.hide();
});

// IPC Handlers - App Launcher
ipcMain.handle('open-url', async (_event, url: string) => {
    try {
        await shell.openExternal(url);
        return true;
    } catch (error) {
        console.error('Failed to open URL:', error);
        return false;
    }
});

ipcMain.handle('launch-desktop-app', async (_event, appPath: string) => {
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

// IPC Handler - Auto-launch control
ipcMain.handle('toggle-auto-launch', async (_event, enable: boolean) => {
    try {
        if (enable) {
            await monarchAutoLauncher.enable();
        } else {
            await monarchAutoLauncher.disable();
        }
        return true;
    } catch (error) {
        console.error('Failed to toggle auto-launch:', error);
        return false;
    }
});

ipcMain.handle('get-auto-launch-status', async () => {
    try {
        return await monarchAutoLauncher.isEnabled();
    } catch (error) {
        console.error('Failed to get auto-launch status:', error);
        return false;
    }
});
