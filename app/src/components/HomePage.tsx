import { useState, useEffect, useRef, Suspense } from 'react';
import { MessageSquare, Camera, CameraOff, Brain, ArrowLeft } from 'lucide-react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment } from '@react-three/drei';
import { CrownParticles } from './Three/CrownParticles';
import { MicButton3D } from './Three/MicButton3D';
import { ChatMode } from './ChatMode';
import { HandTracker } from './HandTracker';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { KnowledgeManager } from './KnowledgeManager';
import { BlackHoleHead } from './Three/BlackHoleHead';


export function HomePage() {
    const [mode, setMode] = useState<'voice' | 'chat' | 'oracle'>('voice');
    const [isListening, setIsListening] = useState(false);
    const [cameraVisible, setCameraVisible] = useState(true);
    const [isAwake, setIsAwake] = useState(false);
    const [transcript, setTranscript] = useState('');
    const [sessionActive, setSessionActive] = useState(false);
    const [isTtsSpeaking, setIsTtsSpeaking] = useState(false);
    const [form, setForm] = useState<'cosmic' | 'expanding' | 'morphing' | 'human'>('cosmic');

    const sessionTimerRef = useRef<number | null>(null);
    const recognition = useRef<any>(null);

    // Wake word aliases for better Russian recognition
    const WAKE_WORDS = ['монарх', 'monarch', 'манарх', 'монах', 'манах', 'монар', 'мунарх', 'манар'];

    // Hand Tracking State (Normalized 0..1)
    const [handPos, setHandPos] = useState<{ x: number, y: number } | null>(null);
    const [isExpanded, setIsExpanded] = useState(false); // Galaxy expansion state

    const isListeningRef = useRef(isListening);
    useEffect(() => { isListeningRef.current = isListening; }, [isListening]);


    // Initialize Web Speech API
    useEffect(() => {
        if ('webkitSpeechRecognition' in window) {
            recognition.current = new (window as any).webkitSpeechRecognition();
            recognition.current.continuous = true;
            recognition.current.interimResults = true;
            recognition.current.lang = 'ru-RU';

            recognition.current.onresult = (event: any) => {
                const current = event.resultIndex;
                const result = event.results[current];
                // Aggressive punctuation stripping
                const rawText = result[0].transcript.toLowerCase();
                const transcriptText = rawText.replace(/[.,!?;:]/g, "").trim();

                // Update UI transcript (interim)
                setTranscript(transcriptText);

                // --- INTERIM WAKE DETECTION ---
                const hasWakeWord = WAKE_WORDS.some(word => transcriptText.includes(word));

                if (!isAwake && hasWakeWord) {
                    console.log("⚡ Wake word detected (Interim):", transcriptText);
                    setIsAwake(true);
                    setSessionActive(true);
                    startSessionTimer();

                    invoke('system_speak', { text: 'Слушаю вас', voice: null });
                }

                if (result.isFinal) {
                    console.log("📝 Final Transcript:", transcriptText);

                    if (isAwake) {
                        // Strip wake word and execute
                        let commandPart = transcriptText;
                        WAKE_WORDS.forEach(word => {
                            commandPart = commandPart.replace(word, "");
                        });
                        commandPart = commandPart.trim();

                        if (commandPart.length > 1) {
                            console.log("🚀 Executing:", commandPart);
                            handleVoiceCommand(commandPart);
                        }
                    }
                }
            };

            recognition.current.onerror = (event: any) => {
                console.error("🎙️ Speech Error:", event.error);
                if (event.error === 'not-allowed') {
                    setIsListening(false);
                }
            };

            recognition.current.onend = () => {
                console.log("🎙️ Speech Recognition ended.");
                if (isListeningRef.current) {
                    console.log("🔄 Auto-restarting recognition...");
                    try { recognition.current.start(); } catch (e) { /* ignore already started */ }
                }
            };
        }

        return () => {
            if (sessionTimerRef.current) clearTimeout(sessionTimerRef.current);
            if (recognition.current) recognition.current.stop();
        };
    }, [isAwake, sessionActive]);

    // TTS Speaking Listener - MUTE recognition while TTS is speaking
    useEffect(() => {
        const unlisten = listen<{ speaking: boolean }>('tts-status', (event) => {
            console.log('🔊 TTS Status:', event.payload.speaking);
            setIsTtsSpeaking(event.payload.speaking);
            if (event.payload.speaking && recognition.current) {
                console.log('⏸️ Pausing recognition for TTS...');
                try { recognition.current.stop(); } catch (e) { /* ignore */ }
            } else if (!event.payload.speaking && isListeningRef.current && recognition.current) {
                console.log('▶️ Resuming recognition after TTS...');
                setTimeout(() => {
                    try { recognition.current.start(); } catch (e) { /* ignore */ }
                }, 500); // Small delay to avoid picking up TTS tail
            }
        });

        return () => { unlisten.then(fn => fn()); };
    }, []);

    const startSessionTimer = () => {
        if (sessionTimerRef.current) clearTimeout(sessionTimerRef.current);
        sessionTimerRef.current = setTimeout(async () => {
            setSessionActive(false);
            setIsAwake(false);
        }, 30000); // 30s timeout
    };

    const handleVoiceCommand = async (command: string) => {
        const cleanCommand = command.trim();
        if (!cleanCommand) return;

        console.log("👻 Phantom Command (Voice -> Text):", cleanCommand);
        startSessionTimer();

        try {
            const response = await invoke<any>('chat_with_ai', {
                message: cleanCommand,
                context: null
            });
            console.log("🦾 AI Intelligence Match:", response);

            // If the AI has a verbal response (converational answer, math result, etc), speak it.
            if (response && response.response) {
                invoke('system_speak', { text: response.response, voice: null });
            }
        } catch (error) {
            console.error("❌ Phantom Command Failed:", error);
        }
        setTranscript('');
    };

    // Auto-morph if transcript includes "human form"
    useEffect(() => {
        const text = transcript.toLowerCase();
        if (text.includes('человеческую форму') || text.includes('человеческий облик') || text.includes('стань человеком')) {
            if (form === 'human') return;
            setForm('expanding');

            // Sequence: Expanding (1s) -> Morphing (1s) -> Human
            setTimeout(() => setForm('morphing'), 1000);
            setTimeout(() => {
                setForm('human');
                invoke('system_speak', { text: 'Трансформация завершена. Монарх к вашим услугам, сэр.', voice: null });
            }, 2000);
        }
        if (text.includes('обычный облик') || text.includes('космическую форму') || text.includes('вернись в шар') || text.includes('вернись в норму')) {
            setForm('cosmic');
            invoke('system_speak', { text: 'Возвращаюсь в исходное состояние. Жду ваших указаний.', voice: null });
        }
    }, [transcript, form]);

    const handleGesture = (gesture: string) => {
        if (gesture === 'OPEN_PALM') {
            if (!isListening) {
                try {
                    recognition.current.start();
                    setIsListening(true);
                } catch (e) { console.error(e); }
            }
            setIsExpanded(true);

            // SPECIAL INTERACTION: Wave detection (Open Palm + Movement) -> Not easy with simple classifier, 
            // but we can simulate it if gesture is held for a bit or triggered.
            // Let's assume user waves when they show palm.
            if (form === 'human') {
                const hour = new Date().getHours();
                const greeting = hour < 12 ? "Доброе утро, сэр" : hour < 18 ? "И вам привет, сэр" : "Добрый вечер, сэр";
                invoke('system_speak', { text: greeting, voice: null });
            }
        } else if (gesture === 'CLOSED_FIST') {
            if (isListening) handleToggle();
            setIsExpanded(false);

            if (form === 'human' && handPos && Math.sqrt(Math.pow(handPos.x - 0.5, 2) + Math.pow(handPos.y - 0.5, 2)) < 0.2) {
                invoke('system_speak', { text: "Вы что-то хотите? Я готов помочь.", voice: null });
            }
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

    if (mode === 'chat' || mode === 'oracle') {
        return (
            <div className="fixed inset-0 z-50 flex flex-col">
                <div className="absolute top-6 right-6 z-[60] flex gap-3">
                    <button
                        onClick={() => setMode('voice')}
                        className="p-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 backdrop-blur-md transition-all text-white shadow-xl"
                        title="Back to Cosmic Interface"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    {mode === 'chat' && (
                        <button
                            onClick={() => setMode('oracle')}
                            className="p-3 rounded-full bg-purple-600 hover:bg-purple-500 border border-purple-500/50 backdrop-blur-md transition-all text-white shadow-xl shadow-purple-900/20"
                            title="Memory (Oracle)"
                        >
                            <Brain className="w-5 h-5" />
                        </button>
                    )}
                    {mode === 'oracle' && (
                        <button
                            onClick={() => setMode('chat')}
                            className="p-3 rounded-full bg-blue-600 hover:bg-blue-500 border border-blue-500/50 backdrop-blur-md transition-all text-white shadow-xl shadow-blue-900/20"
                            title="Back to Chat"
                        >
                            <MessageSquare className="w-5 h-5" />
                        </button>
                    )}
                </div>
                {mode === 'chat' ? <ChatMode onBack={() => setMode('voice')} /> : <KnowledgeManager />}
            </div>
        );
    }

    return (
        <div className="relative w-full h-screen bg-[#050510] overflow-hidden">
            <div className="absolute inset-0 z-0">
                <Canvas camera={{ position: [0, 0, 8], fov: 45 }}>
                    <Suspense fallback={null}>
                        <ambientLight intensity={0.5} />
                        <pointLight position={[10, 10, 10]} intensity={1} color="#a78bfa" />

                        <CrownParticles
                            count={4000}
                            radius={4}
                            handPos={handPos}
                            isExpanded={isExpanded}
                            mode={form} // Pass form to control particle behavior
                        />

                        <BlackHoleHead
                            isActive={form === 'human'}
                            isMorphing={form === 'morphing'}
                            handPos={handPos}
                            isSpeaking={isTtsSpeaking}
                        />

                        <MicButton3D
                            isListening={isListening}
                            isActive={isAwake}
                            isExpanded={isExpanded || form === 'expanding'}
                            handPos={handPos}
                            form={form} // Control sphere behavior during transform
                            onClick={handleToggle}
                        />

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

            <div className="relative z-10 flex flex-col justify-between h-full pointer-events-none p-12">
                <div className="text-center mt-8">
                    <h1 className="text-6xl font-bold bg-gradient-to-r from-purple-400 via-pink-400 to-purple-400 bg-clip-text text-transparent mb-2 animate-pulse-slow tracking-wider font-outfit">
                        MONARCH
                    </h1>
                    <p className="text-purple-300/60 text-sm tracking-[0.3em] uppercase">
                        AI Interface v2.0
                    </p>
                </div>

                <div className="text-center mb-20 space-y-4">
                    <HandTracker
                        visible={cameraVisible}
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
                        ) : isTtsSpeaking ? (
                            <div className="flex items-center gap-3 px-6 py-3 bg-blue-500/20 backdrop-blur-sm rounded-full border border-blue-500/30 animate-pulse shadow-[0_0_20px_rgba(59,130,246,0.4)]">
                                <p className="text-blue-100 text-sm font-medium tracking-wider">🔊 SPEAKING...</p>
                            </div>
                        ) : isAwake ? (
                            <div className="flex items-center gap-3 px-6 py-3 bg-purple-500/20 backdrop-blur-sm rounded-full border border-purple-500/30 animate-pulse shadow-[0_0_20px_rgba(168,85,247,0.4)]">
                                <p className="text-purple-100 text-sm font-medium tracking-wider">AWAITING COMMAND</p>
                            </div>
                        ) : isListening ? (
                            <div className="flex items-center gap-3 px-6 py-3 bg-white/5 backdrop-blur-sm rounded-full border border-white/10">
                                <p className="text-purple-200/50 text-sm font-medium tracking-wider">LISTENING FOR "MONARCH"</p>
                            </div>
                        ) : (
                            <p className="text-white/20 text-xs tracking-[0.2em] uppercase hover:text-white/40 transition-colors cursor-default">
                                Wake with Hand or Click Sphere
                            </p>
                        )}
                    </div>

                    <div className="pointer-events-auto flex items-center justify-center gap-4">
                        <button
                            onClick={() => setCameraVisible(!cameraVisible)}
                            className="p-3 rounded-full bg-white/5 hover:bg-white/10 border border-white/5 backdrop-blur-sm transition-all text-purple-200/80 hover:text-white hover:scale-105 active:scale-95"
                            title={cameraVisible ? "Hide Camera" : "Show Camera"}
                        >
                            {cameraVisible ? <Camera className="w-4 h-4" /> : <CameraOff className="w-4 h-4" />}
                        </button>

                        <button
                            onClick={() => setMode('chat')}
                            className="px-6 py-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/5 backdrop-blur-sm transition-all text-purple-200/80 hover:text-white hover:scale-105 active:scale-95 flex items-center gap-2 text-sm"
                        >
                            <MessageSquare className="w-4 h-4" />
                            Open Chat
                        </button>

                        <button
                            onClick={() => setMode('oracle')}
                            className="px-6 py-2 rounded-full bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 backdrop-blur-sm transition-all text-purple-200 hover:text-white hover:scale-105 active:scale-95 flex items-center gap-2 text-sm shadow-[0_0_15px_rgba(168,85,247,0.2)]"
                        >
                            <Brain className="w-4 h-4" />
                            Memory (Oracle)
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
