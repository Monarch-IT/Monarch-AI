import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import fetch from 'node-fetch';
import mongoose from 'mongoose';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { MONARCH_PROMPTS, getRandomPhrase } from './prompts/monarch-personality.mjs';
import OpenAI from 'openai';
import multer from 'multer';
import fs from 'fs';
import path from 'path';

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
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/monarch-ai';
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || 'AIzaSyDMNlqKJZXXEXAMPLE'; // Replace with actual key

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);

// Initialize OpenAI for Whisper STT
const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY || 'sk-YOUR_KEY_HERE'
});

// Configure multer for audio uploads
const upload = multer({
    dest: 'uploads/',
    limits: { fileSize: 25 * 1024 * 1024 }, // 25MB limit
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['audio/wav', 'audio/mpeg', 'audio/mp3', 'audio/webm', 'audio/ogg'];
        if (allowedTypes.includes(file.mimetype) || file.originalname.endsWith('.wav') || file.originalname.endsWith('.mp3')) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only audio files are allowed.'));
        }
    }
});

// Ensure uploads directory exists
if (!fs.existsSync('uploads')) {
    fs.mkdirSync('uploads');
}

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB Connection
mongoose.connect(MONGODB_URI)
    .then(() => console.log('✅ MongoDB connected'))
    .catch(err => console.error('❌ MongoDB connection error:', err));

// MongoDB Schemas
const UserSchema = new mongoose.Schema({
    username: { type: String, unique: true },
    email: String,
    language: { type: String, default: 'ru' },
    createdAt: { type: Date, default: Date.now }
});

const ChatSessionSchema = new mongoose.Schema({
    userId: mongoose.Schema.Types.ObjectId,
    language: String,
    title: { type: String, default: 'New Chat' },
    messages: [{
        role: { type: String, enum: ['user', 'assistant'] },
        content: String,
        timestamp: { type: Date, default: Date.now }
    }],
    createdAt: { type: Date, default: Date.now }
});

const VoiceCommandSchema = new mongoose.Schema({
    userId: mongoose.Schema.Types.ObjectId,
    command: String,
    language: String,
    response: String,
    success: { type: Boolean, default: true },
    timestamp: { type: Date, default: Date.now }
});

const User = mongoose.model('User', UserSchema);
const ChatSession = mongoose.model('ChatSession', ChatSessionSchema);
const VoiceCommand = mongoose.model('VoiceCommand', VoiceCommandSchema);

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
        ai: 'Gemini AI Ready',
        message: 'Monarch AI Server is running 24/7'
    });
});

// Ping endpoint
app.get('/ping', (req, res) => {
    res.json({ pong: true, time: Date.now() });
});

// Chat API endpoint with Gemini AI
app.post('/api/chat', async (req, res) => {
    try {
        const { message, history = [], language = 'ru', mode, action } = req.body;

        if (!message) {
            return res.status(400).json({ error: 'Message is required' });
        }

        console.log('💬 Chat request:', message, 'Language:', language, 'Mode:', mode);

        // Get Monarch personality prompt for language
        const monarchPrompt = MONARCH_PROMPTS[language] || MONARCH_PROMPTS.en;

        // Build conversation history
        const conversationHistory = history.map(msg => ({
            role: msg.role === 'user' ? 'user' : 'model',
            parts: [{ text: msg.content }]
        }));

        // Initialize Gemini model
        const model = genAI.getGenerativeModel({ model: "gemini-pro" });

        // Create chat with history
        const chat = model.startChat({
            history: [
                {
                    role: 'user',
                    parts: [{ text: 'Представься и расскажи кто ты' }]
                },
                {
                    role: 'model',
                    parts: [{ text: getRandomPhrase(monarchPrompt.greetings) }]
                },
                ...conversationHistory
            ],
            generationConfig: {
                temperature: 0.9,
                topK: 40,
                topP: 0.95,
                maxOutputTokens: 1024,
            },
        });

        // Tools instruction
        const TOOLS_INSTRUCTION = `
AVAILABLE TOOLS:
1. open_website(url): Open a specific URL. Output JSON: {"tool": "open_website", "url": "...", "message": "Opening..."}
2. search_web(query): Search Google. Output JSON: {"tool": "search_web", "query": "...", "message": "Searching..."}
3. generate_image(prompt): Generate image. Output JSON: {"tool": "generate_image", "prompt": "...", "message": "Generating..."}

IMPORTANT: If the user asks to perform one of these actions, output ONLY the JSON object. Do not add any other text.
If no tool is needed, just reply normally in text.
`;

        // Mode instructions
        const MODE_INSTRUCTIONS = {
            chat: "Вееди непринужденную беседу, будь краток и вежлив.",
            programming: "Ты эксперт-программист. Пиши чистый, оптимизированный код. Объясняй сложные концепции просто. Используй markdown для кода.",
            creative: "Будь креативным, предлагай нестандартные идеи, используй образный язык. Вдохновляй пользователя.",
            analyst: "Будь точным, анализируй данные, ищи закономерности. Отвечай структурированно и по существу."
        };

        const currentModeInstruction = MODE_INSTRUCTIONS[mode] || MODE_INSTRUCTIONS.chat;

        // Send message with system prompt context, mode instructions and tools
        const prompt = `${monarchPrompt.systemPrompt}\n\nРЕЖИМ: ${mode}\nИНСТРУКЦИЯ РЕЖИМА: ${currentModeInstruction}\n${TOOLS_INSTRUCTION}\n\nПользователь: ${message}`;
        const result = await chat.sendMessage(prompt);
        const response = await result.response;
        const aiResponse = response.text();

        console.log('🤖 AI Response:', aiResponse);

        // Try to parse as JSON for tools
        let responseType = 'text';
        let content = aiResponse;
        let toolResults = [];

        try {
            // Clean up potential markdown code blocks
            const cleanJson = aiResponse.replace(/```json/g, '').replace(/```/g, '').trim();
            if (cleanJson.startsWith('{') && cleanJson.endsWith('}')) {
                const parsed = JSON.parse(cleanJson);
                if (parsed.tool) {
                    responseType = 'tool_calls';
                    toolResults = [parsed];
                    content = parsed.message || 'Executing tool...';
                }
            }
        } catch (e) {
            // Not JSON, treat as text
            console.log('Response is not JSON, treating as text');
        }

        // Save to database
        try {
            await VoiceCommand.create({
                command: message,
                language,
                response: content,
                success: true
            });
        } catch (dbError) {
            console.error('DB save error:', dbError);
        }

        // Return response
        if (responseType === 'tool_calls') {
            res.json({
                type: 'tool_calls',
                results: toolResults,
                message: content,
                language
            });
        } else {
            res.json({
                type: 'text',
                content: content,
                message: content,
                language
            });
        }

    } catch (error) {
        console.error('Chat error:', error);
        res.status(500).json({ error: error.message });
    }
});

// TTS endpoint
app.post('/api/tts', async (req, res) => {
    try {
        const { text, voiceId = 'EXAVITQu4vr4xnSDxMaL', language = 'ru' } = req.body;

        if (!text) {
            return res.status(400).json({ error: 'Text is required' });
        }

        // Voice IDs for different languages (ElevenLabs)
        const voiceIds = {
            ru: 'EXAVITQu4vr4xnSDxMaL', // Russian voice
            en: 'pNInz6obpgDQGcFmaJgB', // English voice
            // Add more voice IDs for other languages
        };

        const selectedVoiceId = voiceIds[language] || voiceId;

        const response = await fetch(
            `https://api.elevenlabs.io/v1/text-to-speech/${selectedVoiceId}`,
            {
                method: 'POST',
                headers: {
                    'Accept': 'audio/mpeg',
                    'Content-Type': 'application/json',
                    'xi-api-key': ELEVENLABS_API_KEY
                },
                body: JSON.stringify({
                    text,
                    model_id: 'eleven_multilingual_v2',
                    voice_settings: {
                        stability: 0.5,
                        similarity_boost: 0.75,
                        style: 0.5,
                        use_speaker_boost: true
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

// Ask for more endpoint
app.post('/api/ask-for-more', async (req, res) => {
    try {
        const { language = 'ru' } = req.body;
        const monarchPrompt = MONARCH_PROMPTS[language] || MONARCH_PROMPTS.en;
        const phrase = getRandomPhrase(monarchPrompt.askForMore);

        res.json({
            type: 'text',
            content: phrase,
            message: phrase
        });
    } catch (error) {
        console.error('Ask for more error:', error);
        res.status(500).json({ error: error.message });
    }
});

// WebSocket соединения
io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    socket.on('voice-command', async (data) => {
        console.log('Voice command received:', data);

        try {
            await VoiceCommand.create({
                command: data.command,
                language: data.language || 'ru',
                success: true
            });
        } catch (error) {
            console.error('DB error:', error);
        }

        socket.emit('command-response', {
            success: true,
            command: data.command,
            timestamp: Date.now()
        });
    });

    socket.on('sync-settings', (settings) => {
        console.log('Settings sync:', settings);
        socket.emit('settings-synced', { success: true });
    });

    socket.on('save-history', async (history) => {
        console.log('Saving history:', history);

        try {
            await ChatSession.create({
                language: history.language || 'ru',
                title: history.title || 'New Chat',
                messages: history.messages
            });
            socket.emit('history-saved', { success: true });
        } catch (error) {
            console.error('History save error:', error);
            socket.emit('history-saved', { success: false, error: error.message });
        }
    });

    socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
    });
});

// Root endpoint
app.get('/', (req, res) => {
    res.json({
        name: 'Monarch AI Backend',
        version: '3.0.0',
        status: 'running',
        ai: 'Google Gemini Pro',
        database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
        languages: ['ru', 'en', 'uz', 'pl', 'uk', 'fr', 'it', 'cs'],
        endpoints: {
            health: '/health',
            ping: '/ping',
            chat: '/api/chat (POST)',
            tts: '/api/tts (POST)',
            stt: '/api/stt (POST - multipart/form-data)',
            askForMore: '/api/ask-for-more (POST)',
            websocket: 'ws://[server-url]'
        }
    });
});

// Запуск сервера
httpServer.listen(PORT, () => {
    console.log(`🚀 Monarch AI Server running on port ${PORT}`);
    console.log(`🤖 AI: Google Gemini Pro`);
    console.log(`📡 WebSocket server ready`);
    console.log(`💚 Health check: http://localhost:${PORT}/health`);
    console.log(`🗄️  MongoDB: ${MONGODB_URI}`);
    console.log(`🌍 Languages: RU, EN, UZ, PL, UK, FR, IT, CS`);

    // Запуск keep-alive механизма
    startKeepAlive();
});

// Keep-alive функция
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
