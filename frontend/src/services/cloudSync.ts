// Cloud Synchronization Service
// Handles syncing user settings, chat history, and preferences across devices

export interface CloudConfig {
    apiEndpoint: string;
    apiKey?: string;
}

export interface UserSettings {
    theme: 'dark' | 'light';
    language: string;
    voiceId: string;
    autoStart: boolean;
    notifications: boolean;
}

export interface ChatMessage {
    id: string;
    timestamp: number;
    userMessage: string;
    aiResponse: string;
}

export class CloudSyncService {
    private config: CloudConfig;
    private syncInterval: NodeJS.Timeout | null = null;

    constructor(config: CloudConfig) {
        this.config = config;
    }

    // Initialize cloud sync
    async initialize(): Promise<boolean> {
        try {
            // Test connection to cloud service
            const response = await fetch(`${this.config.apiEndpoint}/health`, {
                headers: this.getHeaders()
            });
            return response.ok;
        } catch (error) {
            console.error('Cloud sync initialization failed:', error);
            return false;
        }
    }

    // Start automatic sync
    startAutoSync(intervalMs: number = 60000) {
        if (this.syncInterval) {
            clearInterval(this.syncInterval);
        }

        this.syncInterval = setInterval(() => {
            this.syncAll();
        }, intervalMs);
    }

    // Stop automatic sync
    stopAutoSync() {
        if (this.syncInterval) {
            clearInterval(this.syncInterval);
            this.syncInterval = null;
        }
    }

    // Sync all data
    async syncAll(): Promise<void> {
        await Promise.all([
            this.syncSettings(),
            this.syncChatHistory()
        ]);
    }

    // Sync user settings
    async syncSettings(): Promise<void> {
        try {
            // Get local settings
            const localSettings = this.getLocalSettings();

            // Upload to cloud
            await fetch(`${this.config.apiEndpoint}/settings`, {
                method: 'POST',
                headers: this.getHeaders(),
                body: JSON.stringify(localSettings)
            });

            console.log('Settings synced successfully');
        } catch (error) {
            console.error('Failed to sync settings:', error);
        }
    }

    // Download settings from cloud
    async downloadSettings(): Promise<UserSettings | null> {
        try {
            const response = await fetch(`${this.config.apiEndpoint}/settings`, {
                headers: this.getHeaders()
            });

            if (response.ok) {
                const settings = await response.json();
                this.saveLocalSettings(settings);
                return settings;
            }
            return null;
        } catch (error) {
            console.error('Failed to download settings:', error);
            return null;
        }
    }

    // Sync chat history
    async syncChatHistory(): Promise<void> {
        try {
            const localHistory = this.getLocalChatHistory();

            await fetch(`${this.config.apiEndpoint}/chat-history`, {
                method: 'POST',
                headers: this.getHeaders(),
                body: JSON.stringify({ messages: localHistory })
            });

            console.log('Chat history synced successfully');
        } catch (error) {
            console.error('Failed to sync chat history:', error);
        }
    }

    // Download chat history from cloud
    async downloadChatHistory(): Promise<ChatMessage[]> {
        try {
            const response = await fetch(`${this.config.apiEndpoint}/chat-history`, {
                headers: this.getHeaders()
            });

            if (response.ok) {
                const data = await response.json();
                this.saveLocalChatHistory(data.messages);
                return data.messages;
            }
            return [];
        } catch (error) {
            console.error('Failed to download chat history:', error);
            return [];
        }
    }

    // Helper methods
    private getHeaders(): HeadersInit {
        const headers: HeadersInit = {
            'Content-Type': 'application/json'
        };

        if (this.config.apiKey) {
            headers['Authorization'] = `Bearer ${this.config.apiKey}`;
        }

        return headers;
    }

    private getLocalSettings(): UserSettings {
        const stored = localStorage.getItem('monarch-settings');
        return stored ? JSON.parse(stored) : this.getDefaultSettings();
    }

    private saveLocalSettings(settings: UserSettings): void {
        localStorage.setItem('monarch-settings', JSON.stringify(settings));
    }

    private getLocalChatHistory(): ChatMessage[] {
        const stored = localStorage.getItem('monarch-chat-history');
        return stored ? JSON.parse(stored) : [];
    }

    private saveLocalChatHistory(messages: ChatMessage[]): void {
        localStorage.setItem('monarch-chat-history', JSON.stringify(messages));
    }

    private getDefaultSettings(): UserSettings {
        return {
            theme: 'dark',
            language: 'ru-RU',
            voiceId: '21m00Tcm4TlvDq8ikWAM',
            autoStart: false,
            notifications: true
        };
    }
}

// Singleton instance
let cloudServiceInstance: CloudSyncService | null = null;

export function initCloudSync(config: CloudConfig): CloudSyncService {
    if (!cloudServiceInstance) {
        cloudServiceInstance = new CloudSyncService(config);
    }
    return cloudServiceInstance;
}

export function getCloudSync(): CloudSyncService | null {
    return cloudServiceInstance;
}
