import io from 'socket.io-client';

class CloudService {
    private socket: any = null;
    private serverUrl: string;
    private reconnectAttempts = 0;
    private maxReconnectAttempts = 5;
    private isConnected = false;

    constructor() {
        // Замените на ваш реальный URL после деплоя на Render.com
        this.serverUrl = import.meta.env.VITE_SERVER_URL || 'https://monarch-ai-backend.onrender.com';
        this.connect();
    }

    // Подключение к облачному серверу
    connect() {
        console.log('🔌 Connecting to cloud server:', this.serverUrl);

        this.socket = io(this.serverUrl, {
            transports: ['websocket', 'polling'],
            reconnection: true,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
            reconnectionAttempts: this.maxReconnectAttempts
        });

        this.socket.on('connect', () => {
            console.log('✅ Connected to cloud server');
            this.isConnected = true;
            this.reconnectAttempts = 0;
            this.warmUpServer(); // Прогрев сервера
        });

        this.socket.on('disconnect', () => {
            console.log('❌ Disconnected from cloud server');
            this.isConnected = false;
        });

        this.socket.on('connect_error', (error: any) => {
            console.error('Connection error:', error);
            this.reconnectAttempts++;

            if (this.reconnectAttempts >= this.maxReconnectAttempts) {
                console.warn('⚠️ Max reconnection attempts reached. Working in offline mode.');
            }
        });
    }

    // Прогрев сервера (предотвращение cold start)
    async warmUpServer() {
        try {
            const response = await fetch(`${this.serverUrl}/health`);
            const data = await response.json();
            console.log('🔥 Server warmed up:', data);
        } catch (error) {
            console.error('Failed to warm up server:', error);
        }
    }

    // Отправка голосовой команды
    sendVoiceCommand(command: string) {
        if (!this.isConnected) {
            console.warn('⚠️ Not connected to cloud. Command saved locally.');
            return Promise.resolve({ success: false, offline: true });
        }

        return new Promise((resolve) => {
            this.socket.emit('voice-command', { command, timestamp: Date.now() });

            this.socket.once('command-response', (response: any) => {
                resolve(response);
            });

            // Timeout после 5 секунд
            setTimeout(() => {
                resolve({ success: false, timeout: true });
            }, 5000);
        });
    }

    // Синхронизация настроек
    async syncSettings(settings: any) {
        if (!this.isConnected) {
            console.warn('⚠️ Not connected. Settings saved locally only.');
            return { success: false, offline: true };
        }

        return new Promise((resolve) => {
            this.socket.emit('sync-settings', settings);

            this.socket.once('settings-synced', (response: any) => {
                resolve(response);
            });

            setTimeout(() => {
                resolve({ success: false, timeout: true });
            }, 5000);
        });
    }

    // Сохранение истории команд
    async saveHistory(history: any[]) {
        if (!this.isConnected) {
            console.warn('⚠️ Not connected. History saved locally only.');
            return { success: false, offline: true };
        }

        return new Promise((resolve) => {
            this.socket.emit('save-history', history);

            this.socket.once('history-saved', (response: any) => {
                resolve(response);
            });

            setTimeout(() => {
                resolve({ success: false, timeout: true });
            }, 5000);
        });
    }

    // Генерация голоса через облачный сервер (ElevenLabs)
    async generateSpeech(text: string): Promise<ArrayBuffer | null> {
        try {
            const response = await fetch(`${this.serverUrl}/api/tts`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ text })
            });

            if (!response.ok) {
                throw new Error(`TTS API error: ${response.statusText}`);
            }

            return await response.arrayBuffer();
        } catch (error) {
            console.error('Failed to generate speech:', error);
            return null;
        }
    }

    // Проверка статуса подключения
    getConnectionStatus() {
        return {
            connected: this.isConnected,
            serverUrl: this.serverUrl,
            reconnectAttempts: this.reconnectAttempts
        };
    }

    // Отключение
    disconnect() {
        if (this.socket) {
            this.socket.disconnect();
            console.log('🔌 Disconnected from cloud server');
        }
    }
}

// Singleton instance
export const cloudService = new CloudService();
export default CloudService;
