import { useState, useEffect, useRef, Suspense } from 'react';
import { MessageSquare } from 'lucide-react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment } from '@react-three/drei';
import { CrownParticles } from './Three/CrownParticles';
import { MicButton3D } from './Three/MicButton3D';
import { ChatMode } from './ChatMode';
import { HandTracker } from './HandTracker';
import { invoke } from '@tauri-apps/api/core';

export function HomePage() {
    const [mode, setMode] = useState<'voice' | 'chat'>('voice');
    const [isListening, setIsListening] = useState(false);
    const [isAwake, setIsAwake] = useState(false);
    const [transcript, setTranscript] = useState('');
    const [sessionActive, setSessionActive] = useState(false);

    const sessionTimerRef = useRef<number | null>(null);
    const recognition = useRef<any>(null);

    // Hand Tracking State (Normalized 0..1)
    const [handPos, setHandPos] = useState<{ x: number, y: number } | null>(null);
    const [isExpanded, setIsExpanded] = useState(false); // Galaxy expansion state

    // Initialize Web Speech API
    useEffect(() => {
        if ('webkitSpeechRecognition' in window) {
            recognition.current = new (window as any).webkitSpeechRecognition();
            recognition.current.continuous = true;
            recognition.current.interimResults = true;
            recognition.current.lang = 'ru-RU';

            recognition.current.onresult = (event: any) => {
                const current = event.resultIndex;
                const transcriptText = event.results[current][0].transcript
                    .toLowerCase()
                    .replace(/[.,!?;:]/g, '')
                    .trim();
                setTranscript(transcriptText);

                if (event.results[current].isFinal) {
                    // Check for wake word
                    const wakeWords = ['монарх', 'monarch'];
                    const isWakeWord = wakeWords.some(word => {
                        if (transcriptText.includes(word)) return true;
                        return levenshteinDistance(transcriptText, word) <= 2;
                    });

                    if (!isAwake && !sessionActive) {
                        if (isWakeWord) {
                            setIsAwake(true);
                            setSessionActive(true);
                            invoke('system_speak', { text: 'Слушаю вас', voice: null });
                            startSessionTimer();
                        }
                    } else {
                        handleVoiceCommand(transcriptText);
                    }
                }
            };

            recognition.current.onerror = (event: any) => {
                if (event.error !== 'no-speech' && event.error !== 'audio-capture') {
                    setIsListening(false);
                }
            };

            recognition.current.onend = () => {
                if (isListening) {
                    try { recognition.current.start(); } catch (e) { console.error(e); }
                }
            };
        }

        return () => {
            if (sessionTimerRef.current) clearTimeout(sessionTimerRef.current);
        };
    }, []);

    const startSessionTimer = () => {
        if (sessionTimerRef.current) clearTimeout(sessionTimerRef.current);
        sessionTimerRef.current = setTimeout(async () => {
            try {
                // Remove context to avoid error if invoke fails in frontend-only
                // await invoke('chat_with_ai', { message: "До свидания", context: [] });
            } catch (e) { console.error(e); }
            setSessionActive(false);
            setIsAwake(false);
        }, 15000);
    };

    const handleVoiceCommand = async (command: string) => {
        startSessionTimer();
        try {
            await invoke<string>('chat_with_ai', {
                message: command,
                context: ""
            });
            // console.log("AI:", response);
        } catch (error) { console.error(error); }
        setTranscript('');
    };

    const handleGesture = (gesture: string) => {
        // console.log('Gesture detected:', gesture);
        if (gesture === 'OPEN_PALM') {
            if (!isAwake) {
                setIsAwake(true);
                setSessionActive(true);
                invoke('system_speak', { text: 'Да, мой повелитель?', voice: null }).catch(() => { });
                startSessionTimer();
            }
            setIsExpanded(true); // Expand galaxy on open palm
        } else if (gesture === 'CLOSED_FIST') {
            if (isAwake) handleToggle();
            setIsExpanded(false); // Shrink on close
        }
    };

    const handleToggle = () => {
        if (!recognition.current) return;
        if (isListening) {
            recognition.current.stop();
            setIsListening(false);
            setSessionActive(false);
            setIsAwake(false);
        } else {
            try {
                recognition.current.start();
                setIsListening(true);
            } catch (e) { console.error(e); }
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
        <div className="relative w-full h-screen bg-[#050510] overflow-hidden">
            {/* 3D Scene Layer */}
            <div className="absolute inset-0 z-0">
                <Canvas camera={{ position: [0, 0, 8], fov: 45 }}>
                    <Suspense fallback={null}>
                        <ambientLight intensity={0.5} />
                        <pointLight position={[10, 10, 10]} intensity={1} color="#a78bfa" />

                        {/* The Crown Particles */}
                        <CrownParticles
                            count={4000}
                            radius={4}
                            handPos={handPos}
                            isExpanded={isExpanded}
                        />

                        {/* Interactive Mic Button */}
                        <MicButton3D
                            isListening={isListening}
                            isActive={isAwake}
                            onClick={handleToggle}
                        />

                        {/* Controls restricted */}
                        <OrbitControls
                            enableZoom={false}
                            enablePan={false}
                            minPolarAngle={Math.PI / 2.5}
                            maxPolarAngle={Math.PI / 1.5}
                            rotateSpeed={0.5}
                        />

                        <Environment files="/textures/env_map.hdr" />
                    </Suspense>
                </Canvas>
            </div>

            {/* UI Overlay Layer */}
            <div className="relative z-10 flex flex-col justify-between h-full pointer-events-none p-12">
                {/* Header */}
                <div className="text-center mt-8">
                    <h1 className="text-6xl font-bold bg-gradient-to-r from-purple-400 via-pink-400 to-purple-400 bg-clip-text text-transparent mb-2 animate-pulse-slow tracking-wider font-outfit">
                        MONARCH
                    </h1>
                    <p className="text-purple-300/60 text-sm tracking-[0.3em] uppercase">
                        AI Interface v2.0
                    </p>
                </div>

                {/* Status / Transcript */}
                <div className="text-center mb-20 space-y-4">

                    {/* Gesture Controls */}
                    <HandTracker
                        onGesture={handleGesture}
                        onHandMove={(x, y) => setHandPos({ x, y })}
                    />

                    <div className="h-20 flex items-center justify-center">
                        {transcript ? (
                            <div className="relative group">
                                <div className="absolute -inset-1 bg-gradient-to-r from-purple-600 to-pink-600 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
                                <div className="relative px-8 py-4 bg-black/40 backdrop-blur-xl rounded-2xl border border-white/10 shadow-2xl ring-1 ring-white/10 flex items-center gap-4 animate-fade-in-up">
                                    <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse shadow-[0_0_10px_rgba(74,222,128,0.5)]" />
                                    <p className="text-xl text-white font-light tracking-wide font-outfit">
                                        "{transcript}"
                                    </p>
                                </div>
                            </div>
                        ) : isListening ? (
                            <div className="flex items-center gap-3 px-6 py-3 bg-white/5 backdrop-blur-sm rounded-full border border-white/10 animate-pulse">
                                <div className="flex gap-1 h-4 items-center">
                                    <span className="w-1 h-2 bg-purple-400 rounded-full animate-[music-bar_0.5s_ease-in-out_infinite]" />
                                    <span className="w-1 h-4 bg-pink-400 rounded-full animate-[music-bar_0.6s_ease-in-out_infinite]" />
                                    <span className="w-1 h-3 bg-purple-400 rounded-full animate-[music-bar_0.7s_ease-in-out_infinite]" />
                                </div>
                                <p className="text-purple-200/80 text-sm font-medium tracking-wider">LISTENING</p>
                            </div>
                        ) : (
                            <p className="text-white/20 text-xs tracking-[0.2em] uppercase hover:text-white/40 transition-colors cursor-default">
                                Click Sphere to Activate
                            </p>
                        )}
                    </div>

                    {/* Chat Mode Switch */}
                    <div className="pointer-events-auto">
                        <button
                            onClick={() => setMode('chat')}
                            className="px-6 py-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/5 backdrop-blur-sm transition-all text-purple-200/80 hover:text-white hover:scale-105 active:scale-95 flex items-center gap-2 mx-auto text-sm"
                        >
                            <MessageSquare className="w-4 h-4" />
                            Open Chat
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

const levenshteinDistance = (a: string, b: string) => {
    if (a.length === 0) return b.length;
    if (b.length === 0) return a.length;
    const matrix = [];
    for (let i = 0; i <= b.length; i++) matrix[i] = [i];
    for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
    for (let i = 1; i <= b.length; i++) {
        for (let j = 1; j <= a.length; j++) {
            if (b.charAt(i - 1) === a.charAt(j - 1)) {
                matrix[i][j] = matrix[i - 1][j - 1];
            } else {
                matrix[i][j] = Math.min(matrix[i - 1][j - 1] + 1, Math.min(matrix[i][j - 1] + 1, matrix[i - 1][j] + 1));
            }
        }
    }
    return matrix[b.length][a.length];
};
