// Application launcher service for opening web and desktop applications

export interface AppConfig {
    name: string;
    type: 'web' | 'desktop';
    path?: string; // For desktop apps
    url?: string; // For web services
    icon?: string;
}

export const predefinedApps: AppConfig[] = [
    // Web services
    { name: 'Google', type: 'web', url: 'https://google.com', icon: '🌐' },
    { name: 'YouTube', type: 'web', url: 'https://youtube.com', icon: '▶️' },
    { name: 'GitHub', type: 'web', url: 'https://github.com', icon: '💻' },

    // Desktop applications (common paths - will be validated by Electron)
    { name: 'Steam', type: 'desktop', path: 'C:\\Program Files (x86)\\Steam\\steam.exe', icon: '🎮' },
    { name: 'Discord', type: 'desktop', path: 'discord://', icon: '💬' }, // Using protocol
    { name: 'Visual Studio Code', type: 'desktop', path: 'code', icon: '📝' }, // Using command
    { name: 'PyCharm', type: 'desktop', path: 'C:\\Program Files\\JetBrains\\PyCharm\\bin\\pycharm64.exe', icon: '🐍' },
    { name: 'Visual Studio', type: 'desktop', path: 'C:\\Program Files\\Microsoft Visual Studio\\2022\\Community\\Common7\\IDE\\devenv.exe', icon: '🔧' },
];

export class AppLauncher {
    static async launchApp(app: AppConfig): Promise<boolean> {
        if (!window.electronAPI) {
            console.error('Electron API not available');
            return false;
        }

        try {
            if (app.type === 'web' && app.url) {
                return await window.electronAPI.openUrl(app.url);
            } else if (app.type === 'desktop' && app.path) {
                return await window.electronAPI.launchDesktopApp(app.path);
            }
            return false;
        } catch (error) {
            console.error('Failed to launch app:', error);
            return false;
        }
    }

    static async openUrl(url: string): Promise<boolean> {
        if (!window.electronAPI) {
            // Fallback for browser
            window.open(url, '_blank');
            return true;
        }
        return await window.electronAPI.openUrl(url);
    }
}
