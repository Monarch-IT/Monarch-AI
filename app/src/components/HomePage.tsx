import { useState, useEffect, useCallback, useRef } from 'react';
import { MessageSquare } from 'lucide-react';
import { ParticleNetwork } from './ParticleNetwork';
import { StarCrown } from './StarCrown';
import { VoiceStatus } from './VoiceStatus';
import { ChatMode } from './ChatMode';
import { invoke } from '@tauri-apps/api/core';
import { soundPlayer } from '../utils/soundPlayer';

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
                const transcriptText = event.results[current][0].transcript.toLowerCase();
                setTranscript(transcriptText);

                if (event.results[current].isFinal) {
                    console.log('Final transcript:', transcriptText);

                    // Check for wake word
                    if (!isAwake && !sessionActive) {
                        if (transcriptText.includes('монарх') || transcriptText.includes('monarch')) {
                            console.log('✅ Wake word detected!');
                            setIsAwake(true);
                            setSessionActive(true);
                            soundPlayer.play('greet');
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

    // Initialize audio visualization
    useEffect(() => {
        if (isListening && !audioContextRef.current) {
            navigator.mediaDevices.getUserMedia({ audio: true })
                .then(stream => {
                    audioContextRef.current = new AudioContext();
                    analyserRef.current = audioContextRef.current.createAnalyser();
                    const source = audioContextRef.current.createMediaStreamSource(stream);
                    source.connect(analyserRef.current);
                    analyserRef.current.fftSize = 256;

                    const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);

                    const updateAudioLevel = () => {
                        if (analyserRef.current && isListening) {
                            analyserRef.current.getByteFrequencyData(dataArray);
                            const average = dataArray.reduce((a, b) => a + b) / dataArray.length;
                            setAudioLevel(average / 255);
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
