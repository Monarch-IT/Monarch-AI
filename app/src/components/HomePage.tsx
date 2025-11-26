import { useState, useEffect, useCallback, useRef } from 'react';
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
    const sessionTimerRef = useRef<number | null>(null);

    const recognition = useRef<any>(null);

    useEffect(() => {
        // Initialize Web Speech API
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
                    // Check for wake word "монарх"
                    if (!isAwake && !sessionActive) {
                        if (transcriptText.includes('монарх')) {
                            console.log('Wake word detected!');
                            setIsAwake(true);
                            setSessionActive(true);
                            // Speak acknowledgment
                            invoke('system_speak', { text: 'Слушаю вас' });
                            // Start session timer
                            startSessionTimer();
                        }
                    } else {
                        // Already awake, process command
                        handleVoiceCommand(transcriptText);
                    }
                }
            };

            recognition.current.onerror = (event: any) => {
                console.error('Speech recognition error:', event.error);
                setIsListening(false);
            };

            recognition.current.onend = () => {
                if (isListening) {
                    // Always restart recognition when listening
                    recognition.current.start();
                } else {
                    setIsListening(false);
                }
            };
        }

        return () => {
            if (sessionTimerRef.current) {
                clearTimeout(sessionTimerRef.current);
            }
        };
    }, [isListening, isAwake, sessionActive]);

    const startSessionTimer = () => {
        // Clear existing timer
        if (sessionTimerRef.current) {
            clearTimeout(sessionTimerRef.current);
        }

        // Set new timer for 15 seconds
        sessionTimerRef.current = setTimeout(async () => {
            // Session timeout - say farewell
            try {
                await invoke('chat_with_ai', {
                    message: "ЗАВЕРШИТЬ_СЕССИЮ",
                    context: sessionContext.join('\n')
                });
            } catch (error) {
                console.error('Farewell error:', error);
            }

            // Reset session
            setSessionActive(false);
            setSessionContext([]);
            setIsAwake(false);
        }, 15000); // 15 seconds
    };

    const handleVoiceCommand = async (command: string) => {
        // Remove trailing period added by Web Speech API
        const cleanCommand = command.trim().replace(/\.+$/, '');
        console.log('Voice command:', cleanCommand);

        // Add to session context
        const newContext = [...sessionContext, `User: ${cleanCommand}`];
        setSessionContext(newContext);

        try {
            // Build context string
            const contextStr = newContext.join('\n');

            // Call AI with context
            const response = await invoke('chat_with_ai', {
                message: cleanCommand,
                context: contextStr || null
            }) as string;

            console.log('AI Response:', response);

            // Add AI response to context
            setSessionContext([...newContext, `AI: ${response}`]);

            // Start/restart session timer (15 seconds)
            startSessionTimer();

        } catch (error) {
            console.error('AI Error:', error);
        }

        setTranscript('');
    };

    const handleToggle = useCallback(() => {
        if (!recognition.current) {
            alert('Распознавание речи не поддерживается в вашем браузере');
            return;
        }

        setIsListening(prev => {
            if (prev) {
                // Stopping
                recognition.current.stop();
                setSessionActive(false);
                setSessionContext([]);
                setIsAwake(false);
                if (sessionTimerRef.current) {
                    clearTimeout(sessionTimerRef.current);
                }
                return false;
            } else {
                // Starting
                recognition.current.start();
                return true;
            }
        });
    }, []);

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
        <div className="relative min-h-screen overflow-hidden bg-black">
            {/* Particle Background */}
            <ParticleNetwork />

            {/* Star Crown Animation */}
            <StarCrown isListening={!!isListening} />

            {/* Chat Toggle Button (Top Right) */}
            <button
                onClick={() => setMode('chat')}
                className="fixed top-6 right-6 z-50 p-3 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 backdrop-blur-sm transition-all text-white hover:scale-105 active:scale-95"
            >
                <MessageSquare className="w-5 h-5" />
            </button>

            <div className="relative z-10 flex items-center justify-center min-h-screen">
                <div className="text-center space-y-4 px-4">
                    <h1 className="text-6xl md:text-8xl font-bold text-white tracking-wider animate-fade-in drop-shadow-2xl">
                        MONARCH
                    </h1>
                    <p className="text-xl text-muted-foreground animate-fade-in" style={{ animationDelay: '0.2s' }}>
                        Голосовой ассистент нового поколения
                    </p>
                    {!isAwake && isListening && (
                        <p className="text-sm text-gray-400 animate-pulse">
                            Скажите "Монарх" для активации...
                        </p>
                    )}
                    {sessionActive && (
                        <p className="text-sm text-purple-400 animate-pulse">
                            Сессия активна • Жду следующей команды...
                        </p>
                    )}
                </div>
            </div>

            {/* Voice Status Bar (Bottom) */}
            <VoiceStatus
                isListening={isListening}
                isAwake={isAwake || sessionActive}
                transcript={transcript}
                onToggle={handleToggle}
            />
        </div>
    );
}
