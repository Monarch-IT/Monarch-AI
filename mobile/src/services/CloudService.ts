import io, { Socket } from 'socket.io-client'

class CloudService {
    private socket: Socket | null = null
    private serverUrl: string
    private isConnected = false

    constructor() {
        this.serverUrl = import.meta.env.VITE_SERVER_URL || 'https://monarch-ai-backend.onrender.com'
    }

    connect() {
        console.log('🔌 Connecting to cloud server:', this.serverUrl)

        this.socket = io(this.serverUrl, {
            transports: ['websocket', 'polling'],
            reconnection: true,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
            reconnectionAttempts: 5
        })

        this.socket.on('connect', () => {
            console.log('✅ Connected to cloud server')
            this.isConnected = true
        })

        this.socket.on('disconnect', () => {
            console.log('❌ Disconnected from cloud server')
            this.isConnected = false
        })

        this.socket.on('connect_error', (error) => {
            console.error('Connection error:', error)
        })
    }

    sendVoiceCommand(command: string): Promise<any> {
        if (!this.isConnected || !this.socket) {
            console.warn('⚠️ Not connected to cloud')
            return Promise.resolve({ success: false, offline: true })
        }

        return new Promise((resolve) => {
            this.socket!.emit('voice-command', { command, timestamp: Date.now() })

            this.socket!.once('command-response', (response) => {
                resolve(response)
            })

            setTimeout(() => {
                resolve({ success: false, timeout: true })
            }, 5000)
        })
    }

    async generateSpeech(text: string): Promise<ArrayBuffer | null> {
        try {
            const response = await fetch(`${this.serverUrl}/api/tts`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ text })
            })

            if (!response.ok) {
                throw new Error(`TTS API error: ${response.statusText}`)
            }

            return await response.arrayBuffer()
        } catch (error) {
            console.error('Failed to generate speech:', error)
            return null
        }
    }

    getConnectionStatus() {
        return {
            connected: this.isConnected,
            serverUrl: this.serverUrl
        }
    }

    disconnect() {
        if (this.socket) {
            this.socket.disconnect()
            console.log('🔌 Disconnected from cloud server')
        }
    }
}

export const cloudService = new CloudService()
export default CloudService
