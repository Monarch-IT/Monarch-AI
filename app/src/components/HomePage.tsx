import { useState, useEffect, useRef } from 'react';
import { MessageSquare } from 'lucide-react';
import { ParticleNetwork } from './ParticleNetwork';
import { StarCrown } from './StarCrown';
import { VoiceStatus } from './VoiceStatus';
import { ChatMode } from './ChatMode';
import { invoke } from '@tauri-apps/api/core';

export function HomePage() {
    const [mode, setMode] = useState<'voice' | 'chat'>('voice');
    const [isListening, setIsListening] = useState(false);
    const [isAwake, setIsAwake] = useState(false);
    const [transcript, setTranscript] = useState('');
    const [sessionActive, setSessionActive] = useState(false);
    const [sessionContext, setSessionContext] = useState<string[]>([]);
    const [audioLevel, setAudioLevel] = useState(0);
    const sessionTimerRef = useRef<number | null>(null);
    const recognition = useRef<any>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const animationFrameRef = useRef<number | null>(null);

    // Initialize Web Speech API
    useEffect(() => {
        if ('webkitSpeechRecognition' in window) {
            recognition.current = new (window as any).webkitSpeechRecognition();
            recognition.current.continuous = true;
            recognition.current.interimResults = true;
            recognition.current.lang = 'ru-RU';

            recognition.current.onresult = (event: any) => {
                const current = event.resultIndex;
                // Remove punctuation and convert to lowercase
                const transcriptText = event.results[current][0].transcript
                    .toLowerCase()
                    .replace(/[.,!?;:]/g, '') // Убираем точки и другие знаки
                    .trim();
                setTranscript(transcriptText);

                if (event.results[current].isFinal) {
                    console.log('Final transcript:', transcriptText);

                    // Check for wake word with Levenshtein
                    const wakeWords = ['монарх', 'monarch'];
                    const isWakeWord = wakeWords.some(word => {
                        if (transcriptText.includes(word)) return true;
                        // Fuzzy match
                        const distance = levenshteinDistance(transcriptText, word);
                        return distance <= 2; // Allow 2 errors
                    });

                    if (!isAwake && !sessionActive) {
                        if (isWakeWord) {
                            console.log('✅ Wake word detected!');
                            setIsAwake(true);
                            setSessionActive(true);
                            // Используем системный голос через бэкенд
                            invoke('system_speak', { text: 'Слушаю вас', voice: null });
                            startSessionTimer();
                        }
                    } else {
                        // Process command
                        handleVoiceCommand(transcriptText);
                    }
                }
            };



            recognition.current.onerror = (event: any) => {
                console.error('Speech recognition error:', event.error);
                if (event.error === 'no-speech' || event.error === 'audio-capture') {
                    // Don't stop on these errors, just log
                    return;
                }
                setIsListening(false);
            };

            recognition.current.onend = () => {
                console.log('Recognition ended, isListening:', isListening);
                // Auto-restart if still listening
                if (isListening) {
                    try {
                        recognition.current.start();
                    } catch (e) {
                        console.error('Failed to restart recognition:', e);
                    }
                }
            };
        }

        return () => {
            if (sessionTimerRef.current) {
                clearTimeout(sessionTimerRef.current);
            }
            if (animationFrameRef.current) {
                cancelAnimationFrame(animationFrameRef.current);
            }
        };
    }, []);

    // Initialize audio visualization with self-listening filter
    useEffect(() => {
        if (isListening && !audioContextRef.current) {
            navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,  // Фильтр эха
                    noiseSuppression: true,  // Подавление шума
                    autoGainControl: true    // Автоматическое усиление
                }
            })
                .then(stream => {
                    audioContextRef.current = new AudioContext();
                    analyserRef.current = audioContextRef.current.createAnalyser();
                    const source = audioContextRef.current.createMediaStreamSource(stream);
                    source.connect(analyserRef.current);
                    analyserRef.current.fftSize = 256;
                    analyserRef.current.smoothingTimeConstant = 0.8;

                    const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
                    let isSpeaking = false;
                    const VOICE_THRESHOLD = 30; // Порог для определения речи

                    const updateAudioLevel = () => {
                        if (analyserRef.current && isListening) {
                            analyserRef.current.getByteFrequencyData(dataArray);
                            const average = dataArray.reduce((a, b) => a + b) / dataArray.length;

                            // Фильтр самопрослушивания: игнорируем низкий уровень
                            if (average > VOICE_THRESHOLD) {
                                if (!isSpeaking) {
                                    isSpeaking = true;
                                    console.log('🎤 Voice detected');
                                }
                                setAudioLevel(average / 255);
                            } else {
                                if (isSpeaking) {
                                    isSpeaking = false;
                                    console.log('🔇 Voice stopped');
                                }
                                setAudioLevel(0);
                            }

                            animationFrameRef.current = requestAnimationFrame(updateAudioLevel);
                        }
                    };

                    updateAudioLevel();
                })
                .catch(err => console.error('Microphone access error:', err));
        } else if (!isListening && audioContextRef.current) {
            if (animationFrameRef.current) {
                cancelAnimationFrame(animationFrameRef.current);
            }
            audioContextRef.current.close();
            audioContextRef.current = null;
            analyserRef.current = null;
            setAudioLevel(0);
        }
    }, [isListening]);

    const startSessionTimer = () => {
        if (sessionTimerRef.current) {
            clearTimeout(sessionTimerRef.current);
        }

        sessionTimerRef.current = setTimeout(async () => {
            try {
                await invoke('chat_with_ai', {
                    message: "До свидания",
                    context: sessionContext.join('\n')
                });
            } catch (error) {
                console.error('Farewell error:', error);
            }

            setSessionActive(false);
            setSessionContext([]);
            setIsAwake(false);
        }, 15000);
    };

    const handleVoiceCommand = async (command: string) => {
        console.log('Processing command:', command);

        // Reset session timer
        startSessionTimer();

        // Add to context
        setSessionContext(prev => [...prev, `User: ${command}`]);

        try {
            // Send to backend AI
            const response = await invoke<string>('chat_with_ai', {
                message: command,
                context: sessionContext.join('\n')
            });

            console.log('AI Response:', response);
            setSessionContext(prev => [...prev, `AI: ${response}`]);
        } catch (error) {
            console.error('AI Error:', error);
        }

        setTranscript('');
    };

    const handleToggle = () => {
        if (!recognition.current) {
            alert('Распознавание речи не поддерживается в вашем браузере');
            return;
        }

        if (isListening) {
            // Stop listening
            console.log('Stopping recognition...');
            recognition.current.stop();
            setIsListening(false);
            setSessionActive(false);
            setSessionContext([]);
            setIsAwake(false);
            if (sessionTimerRef.current) {
                clearTimeout(sessionTimerRef.current);
            }
        } else {
            // Start listening
            console.log('Starting recognition...');
            try {
                recognition.current.start();
                setIsListening(true);
            } catch (e) {
                console.error('Failed to start recognition:', e);
            }
        }
    };

    if (mode === 'chat') {
        return (
            <>
                <ChatMode onBack={() => setMode('voice')} />
                <button
                    onClick={() => setMode('voice')}
                    className="fixed top-6 right-6 z-50 p-3 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 backdrop-blur-sm transition-all text-white hover:scale-105 active:scale-95"
                >
                    <MessageSquare className="w-5 h-5" />
                </button>
            </>
        );
    }

    return (
        <div className="relative min-h-screen bg-gradient-to-br from-gray-900 via-purple-900/20 to-gray-900 overflow-hidden">
            <ParticleNetwork />

            <div className="relative z-10 flex flex-col items-center justify-center min-h-screen p-8">
                <div className="text-center space-y-12">
                    {/* Title with voice-reactive crown */}
                    <div className="relative">
                        <StarCrown audioLevel={audioLevel} />
                        <h1 className="text-7xl font-bold bg-gradient-to-r from-purple-400 via-pink-400 to-purple-400 bg-clip-text text-transparent mb-4 animate-pulse-slow">
                            MONARCH
                        </h1>
                        <p className="text-purple-300/80 text-lg tracking-widest">
                            Голосовой ассистент нового поколения
                        </p>
                    </div>

                    {/* Voice Status */}
                    <VoiceStatus
                        isListening={isListening}
                        isAwake={isAwake}
                        transcript={transcript}
                        onToggle={handleToggle}
                    />

                    {/* Session Status */}
                    {sessionActive && (
                        <div className="text-green-400 text-sm animate-fade-in">
                            ✓ Сессия активна
                        </div>
                    )}

                    {/* Mode Switch */}
                    <button
                        onClick={() => setMode('chat')}
                        className="px-6 py-3 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 backdrop-blur-sm transition-all text-white hover:scale-105 active:scale-95 flex items-center gap-2 mx-auto"
                    >
                        <MessageSquare className="w-5 h-5" />
                        Чат-режим
                    </button>
                </div>
            </div>
        </div>
    );
}

// Levenshtein distance function
const levenshteinDistance = (a: string, b: string) => {
    if (a.length === 0) return b.length;
    if (b.length === 0) return a.length;

    const matrix = [];

    for (let i = 0; i <= b.length; i++) {
        matrix[i] = [i];
    }

    for (let j = 0; j <= a.length; j++) {
        matrix[0][j] = j;
    }

    for (let i = 1; i <= b.length; i++) {
        for (let j = 1; j <= a.length; j++) {
            if (b.charAt(i - 1) === a.charAt(j - 1)) {
                matrix[i][j] = matrix[i - 1][j - 1];
            } else {
                matrix[i][j] = Math.min(
                    matrix[i - 1][j - 1] + 1,
                    Math.min(matrix[i][j - 1] + 1, matrix[i - 1][j] + 1)
                );
            }
        }
    }

    return matrix[b.length][a.length];
};
