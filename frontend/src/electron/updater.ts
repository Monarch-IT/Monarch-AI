import { BrowserWindow, dialog } from 'electron';
import log from 'electron-log';

let updateCheckInterval: NodeJS.Timeout | null = null;

export function initAutoUpdater(mainWindow: BrowserWindow) {
    // Lazy import to avoid initialization before app is ready
    const { autoUpdater } = require('electron-updater');

    // Настройка логирования
    autoUpdater.logger = log;
    log.info('Auto-updater initialized');

    // Настройка автообновления
    autoUpdater.autoDownload = false; // Спрашиваем пользователя перед скачиванием
    autoUpdater.autoInstallOnAppQuit = true; // Автоустановка при выходе

    // Проверка обновлений при запуске (через 10 секунд после старта)
    setTimeout(() => {
        checkForUpdates();
    }, 10000);

    // Периодическая проверка обновлений (каждые 4 часа)
    updateCheckInterval = setInterval(() => {
        checkForUpdates();
    }, 4 * 60 * 60 * 1000);

    // События автообновления
    autoUpdater.on('checking-for-update', () => {
        log.info('Checking for updates...');
        mainWindow.webContents.send('update-status', {
            status: 'checking',
            message: 'Проверка обновлений...'
        });
    });

    autoUpdater.on('update-available', (info) => {
        log.info('Update available:', info.version);

        dialog.showMessageBox(mainWindow, {
            type: 'info',
            title: 'Доступно обновление',
            message: `Доступна новая версия ${info.version}`,
            detail: 'Хотите скачать и установить обновление?',
            buttons: ['Скачать', 'Позже'],
            defaultId: 0,
            cancelId: 1
        }).then((result) => {
            if (result.response === 0) {
                autoUpdater.downloadUpdate();
                mainWindow.webContents.send('update-status', {
                    status: 'downloading',
                    message: 'Скачивание обновления...'
                });
            }
        });
    });

    autoUpdater.on('update-not-available', () => {
        log.info('Update not available');
        mainWindow.webContents.send('update-status', {
            status: 'not-available',
            message: 'У вас последняя версия'
        });
    });

    autoUpdater.on('error', (err) => {
        log.error('Update error:', err);
        mainWindow.webContents.send('update-status', {
            status: 'error',
            message: 'Ошибка при проверке обновлений',
            error: err.message
        });
    });

    autoUpdater.on('download-progress', (progressObj) => {
        const message = `Скачивание: ${Math.round(progressObj.percent)}%`;
        log.info(message);
        mainWindow.webContents.send('update-status', {
            status: 'downloading',
            message,
            percent: progressObj.percent,
            transferred: progressObj.transferred,
            total: progressObj.total
        });
    });

    autoUpdater.on('update-downloaded', (info) => {
        log.info('Update downloaded:', info.version);

        dialog.showMessageBox(mainWindow, {
            type: 'info',
            title: 'Обновление готово',
            message: `Версия ${info.version} скачана`,
            detail: 'Обновление будет установлено при следующем запуске приложения. Перезапустить сейчас?',
            buttons: ['Перезапустить', 'Позже'],
            defaultId: 0,
            cancelId: 1
        }).then((result) => {
            if (result.response === 0) {
                autoUpdater.quitAndInstall(false, true);
            } else {
                mainWindow.webContents.send('update-status', {
                    status: 'ready',
                    message: 'Обновление будет установлено при следующем запуске'
                });
            }
        });
    });
}

export function checkForUpdates() {
    if (process.env.NODE_ENV === 'development') {
        log.info('Skipping update check in development mode');
        return;
    }

    const { autoUpdater } = require('electron-updater');
    autoUpdater.checkForUpdates().catch((err) => {
        log.error('Failed to check for updates:', err);
    });
}

export function cleanupAutoUpdater() {
    if (updateCheckInterval) {
        clearInterval(updateCheckInterval);
        updateCheckInterval = null;
    }
}
