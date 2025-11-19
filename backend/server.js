import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import fetch from 'node-fetch';

dotenv.config();

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

const PORT = process.env.PORT || 3000;
const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;

// Middleware
app.use(cors());
app.use(express.json());

// Health check endpoint (для UptimeRobot и Cron-job)
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        message: 'Monarch AI Server is running 24/7'
    });
});

// Ping endpoint для keep-alive
app.get('/ping', (req, res) => {
    res.json({ pong: true, time: Date.now() });
});

// API endpoint для генерации голоса через ElevenLabs
app.post('/api/tts', async (req, res) => {
    try {
        const { text, voiceId = 'EXAVITQu4vr4xnSDxMaL' } = req.body;

        if (!text) {
            return res.status(400).json({ error: 'Text is required' });
        }

        const response = await fetch(
            `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
            {
                method: 'POST',
                headers: {
                    'Accept': 'audio/mpeg',
                    'Content-Type': 'application/json',
                    'xi-api-key': ELEVENLABS_API_KEY
                },
                body: JSON.stringify({
                    text,
                    model_id: 'eleven_monolingual_v1',
                    voice_settings: {
                        stability: 0.5,
                        similarity_boost: 0.5
                    }
                })
            }
        );

        if (!response.ok) {
            throw new Error(`ElevenLabs API error: ${response.statusText}`);
        }

        const audioBuffer = await response.arrayBuffer();
        res.set('Content-Type', 'audio/mpeg');
        res.send(Buffer.from(audioBuffer));
    } catch (error) {
        console.error('TTS Error:', error);
        res.status(500).json({ error: error.message });
    }
});

// WebSocket соединения
io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    // Обработка голосовых команд
    socket.on('voice-command', (data) => {
        console.log('Voice command received:', data);
        // Здесь можно добавить обработку команд
        socket.emit('command-response', {
            success: true,
            command: data.command,
            timestamp: Date.now()
        });
    });

    // Синхронизация настроек
    socket.on('sync-settings', (settings) => {
        console.log('Settings sync:', settings);
        // Здесь можно сохранить настройки в БД
        socket.emit('settings-synced', { success: true });
    });

    // История команд
    socket.on('save-history', (history) => {
        console.log('Saving history:', history);
        socket.emit('history-saved', { success: true });
    });

    socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
    });
});

// Root endpoint
app.get('/', (req, res) => {
    res.json({
        name: 'Monarch AI Backend',
        version: '1.0.0',
        status: 'running',
        endpoints: {
            health: '/health',
            ping: '/ping',
            tts: '/api/tts (POST)',
            websocket: 'ws://[server-url]'
        }
    });
});

// Запуск сервера
httpServer.listen(PORT, () => {
    console.log(`🚀 Monarch AI Server running on port ${PORT}`);
    console.log(`📡 WebSocket server ready`);
    console.log(`💚 Health check: http://localhost:${PORT}/health`);

    // Запуск keep-alive механизма
    startKeepAlive();
});

// Keep-alive функция (self-ping каждые 10 минут)
function startKeepAlive() {
    const KEEP_ALIVE_INTERVAL = 10 * 60 * 1000; // 10 минут

    setInterval(async () => {
        try {
            const serverUrl = process.env.SERVER_URL || `http://localhost:${PORT}`;
            const response = await fetch(`${serverUrl}/ping`);
            const data = await response.json();
            console.log('✅ Keep-alive ping successful:', data);
        } catch (error) {
            console.error('❌ Keep-alive ping failed:', error.message);
        }
    }, KEEP_ALIVE_INTERVAL);

    console.log('⏰ Keep-alive mechanism started (every 10 minutes)');
}

export default app;
