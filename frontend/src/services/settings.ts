// Settings management with cloud sync integration

import { getCloudSync } from './cloudSync';

export interface AppSettings {
    theme: 'dark' | 'light';
    language: string;
    voiceId: string;
    autoStart: boolean;
    notifications: boolean;
    cloudSync: boolean;
    cloudApiEndpoint?: string;
    cloudApiKey?: string;
}

class SettingsManager {
    private settings: AppSettings;
    private listeners: ((settings: AppSettings) => void)[] = [];

    constructor() {
        this.settings = this.loadSettings();
    }

    getSettings(): AppSettings {
        return { ...this.settings };
    }

    updateSettings(updates: Partial<AppSettings>): void {
        this.settings = { ...this.settings, ...updates };
        this.saveSettings();
        this.notifyListeners();

        // Sync to cloud if enabled
        if (this.settings.cloudSync) {
            const cloudSync = getCloudSync();
            if (cloudSync) {
                cloudSync.syncSettings();
            }
        }
    }

    subscribe(listener: (settings: AppSettings) => void): () => void {
        this.listeners.push(listener);
        return () => {
            this.listeners = this.listeners.filter(l => l !== listener);
        };
    }

    private loadSettings(): AppSettings {
        const stored = localStorage.getItem('monarch-settings');
        if (stored) {
            return JSON.parse(stored);
        }
        return this.getDefaultSettings();
    }

    private saveSettings(): void {
        localStorage.setItem('monarch-settings', JSON.stringify(this.settings));
    }

    private notifyListeners(): void {
        this.listeners.forEach(listener => listener(this.settings));
    }

    private getDefaultSettings(): AppSettings {
        return {
            theme: 'dark',
            language: 'ru-RU',
            voiceId: '21m00Tcm4TlvDq8ikWAM',
            autoStart: false,
            notifications: true,
            cloudSync: false
        };
    }
}

export const settingsManager = new SettingsManager();
