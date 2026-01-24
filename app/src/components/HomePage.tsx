import { useState, useEffect, useRef, Suspense } from 'react';
import { Camera, CameraOff, Brain, ArrowLeft } from 'lucide-react';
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
import { VoxelEditor } from './Three/VoxelEditor';
import { HolographicKeyboard } from './Three/HolographicKeyboard';
import { HolographicScene, type HolographicElement } from './Three/HolographicScene';
import { Sidebar } from './Sidebar';
import { AgentMonitor } from './AgentMonitor';

interface HomePageProps {
    phantomMode?: boolean;
    onReturnToStartup: () => void;
}

export function HomePage({ phantomMode = false, onReturnToStartup }: HomePageProps) {
    const [mode, setMode] = useState<'voice' | 'chat' | 'oracle'>('voice');
    const [isListening, setIsListening] = useState(false);
    const [cameraVisible, setCameraVisible] = useState(true);
    const [isAwake, setIsAwake] = useState(false);
    const [transcript, setTranscript] = useState('');
    const [sessionActive, setSessionActive] = useState(false);
    const [isTtsSpeaking, setIsTtsSpeaking] = useState(false);
    const [form, setForm] = useState<'cosmic' | 'expanding' | 'morphing' | 'human'>('cosmic');
    const [mouseEnabled, setMouseEnabled] = useState(false);
    const [voxelMode, setVoxelMode] = useState(false);
    const [keyboardVisible, setKeyboardVisible] = useState(false);
    const [isPinching, setIsPinching] = useState(false);
    const [hologramElements, setHologramElements] = useState<HolographicElement[]>([]);

    const lastHandUpdateTime = useRef(0);
    const sessionTimerRef = useRef<number | null>(null);
    const recognition = useRef<any>(null);

    const WAKE_WORDS = ['монарх', 'monarch', 'манарх', 'монах', 'манах', 'монар', 'мунарх', 'манар'];

    const [handPos, setHandPos] = useState<{ x: number, y: number } | null>(null);
    const [handProximity, setHandProximity] = useState(0);
    const [isExpanded, setIsExpanded] = useState(false);

    const isListeningRef = useRef(isListening);
    useEffect(() => { isListeningRef.current = isListening; }, [isListening]);

    const isSpeakingRef = useRef(isTtsSpeaking);
    useEffect(() => { isSpeakingRef.current = isTtsSpeaking; }, [isTtsSpeaking]);

    const handleHandMoveThrottled = (x: number, y: number, proximity: number) => {
        const now = Date.now();
        if (now - lastHandUpdateTime.current > 16) {
            setHandPos({ x, y });
            setHandProximity(proximity);
            lastHandUpdateTime.current = now;
        }
    };

    useEffect(() => {
        if ('webkitSpeechRecognition' in window) {
            recognition.current = new (window as any).webkitSpeechRecognition();
            recognition.current.continuous = true;
            recognition.current.interimResults = true;
            recognition.current.lang = 'ru-RU';

            recognition.current.onresult = (event: any) => {
                if (isSpeakingRef.current) return;
                const current = event.resultIndex;
                const result = event.results[current];
                const rawText = result[0].transcript.toLowerCase();
                const transcriptText = rawText.replace(/[.,!?;:]/g, "").trim();
                setTranscript(transcriptText);

                const hasWakeWord = WAKE_WORDS.some(word => transcriptText.includes(word));
                if (!isAwake && hasWakeWord) {
                    setIsAwake(true);
                    setSessionActive(true);
                    startSessionTimer();
                    invoke('system_speak', { text: 'Слушаю вас', voice: null });
                }

                if (result.isFinal && isAwake) {
                    let commandPart = transcriptText;
                    WAKE_WORDS.forEach(word => { commandPart = commandPart.replace(word, ""); });
                    commandPart = commandPart.trim();
                    if (commandPart.length > 1) handleVoiceCommand(commandPart);
                }
            };

            recognition.current.onend = () => { if (isListeningRef.current) { try { recognition.current.start(); } catch (e) { } } };
        }
        return () => {
            if (sessionTimerRef.current) clearTimeout(sessionTimerRef.current);
            if (recognition.current) recognition.current.stop();
        };
    }, [isAwake, sessionActive]);

    useEffect(() => {
        const unlisten = listen<{ speaking: boolean }>('tts-status', (event) => {
            setIsTtsSpeaking(event.payload.speaking);
            if (event.payload.speaking && recognition.current) {
                try { recognition.current.stop(); } catch (e) { }
            } else if (!event.payload.speaking && isListeningRef.current && recognition.current) {
                setTimeout(() => { try { recognition.current.start(); } catch (e) { } }, 800);
            }
        });
        return () => { unlisten.then(fn => fn()); };
    }, []);

    const startSessionTimer = () => {
        if (sessionTimerRef.current) clearTimeout(sessionTimerRef.current);
        sessionTimerRef.current = setTimeout(async () => { setSessionActive(false); setIsAwake(false); }, 30000);
    };

    const handleVoiceCommand = async (command: string) => {
        const cleanCommand = command.trim().toLowerCase();
        if (!cleanCommand) return;

        if (cleanCommand.includes('выключи камеру')) { setCameraVisible(false); invoke('system_speak', { text: 'Камера выключена', voice: null }); return; }
        if (cleanCommand.includes('включи камеру')) { setCameraVisible(true); invoke('system_speak', { text: 'Камера включена', voice: null }); return; }

        if (cleanCommand.includes('управление рукой')) { setMouseEnabled(true); invoke('system_speak', { text: 'Режим управления рукой активирован.', voice: null }); return; }
        if (cleanCommand.includes('выключи управление рукой') || cleanCommand.includes('отключи управление рукой') || cleanCommand.includes('выключить режим управления рукой')) {
            setMouseEnabled(false);
            invoke('system_speak', { text: 'Управление рукой отключено.', voice: null });
            return;
        }

        if (cleanCommand.includes('ручное проектирование')) { setVoxelMode(true); invoke('system_speak', { text: 'Режим проектирования активирован.', voice: null }); return; }
        if (cleanCommand.includes('голографическая клавиатура')) { setKeyboardVisible(true); invoke('system_speak', { text: 'Клавиатура развернута.', voice: null }); return; }

        // --- 3D RECONSTRUCTION ---
        if (cleanCommand.includes('сделай скрин') || cleanCommand.includes('создай голограмму') || cleanCommand.includes('переведи в 3д')) {
            invoke('system_speak', { text: 'Начинаю захват и нейронную реконструкцию объекта...', voice: null });
            try {
                const screenshot = await invoke<string>('take_screenshot');
                const response = await invoke<any>('chat_with_ai', {
                    message: "Analyze this image and generate a list of 3D primitives (box, sphere, cylinder, text) that represent it. FORMAT: JSON array of elements {type, position:[x,y,z], scale:[x,y,z], color, text}. Respond ONLY with JSON.",
                    context: screenshot
                });

                if (response && response.response) {
                    const jsonMatch = response.response.match(/\[.*\]/s);
                    if (jsonMatch) {
                        const elements = JSON.parse(jsonMatch[0]);
                        setHologramElements(elements);
                        invoke('system_speak', { text: 'Голограмма сформирована.', voice: null });
                    }
                }
            } catch (e) {
                console.error("3D Recon Error:", e);
                invoke('system_speak', { text: 'Ошибка реконструкции.', voice: null });
            }
            return;
        }

        if (cleanCommand.includes('закрой всё') || cleanCommand.includes('выход') || cleanCommand.includes('убери всё')) {
            setVoxelMode(false);
            setKeyboardVisible(false);
            setMouseEnabled(false);
            setHologramElements([]);
            invoke('system_speak', { text: 'Интерфейсы свернуты.', voice: null });
            return;
        }

        startSessionTimer();
        try {
            const response = await invoke<any>('chat_with_ai', { message: cleanCommand, context: null });
            if (response && response.response) { invoke('system_speak', { text: response.response, voice: null }); }
        } catch (error) { console.error("❌ Command Failed:", error); }
        setTranscript('');
    };

    const handleToggle = () => {
        if (isAwake) {
            setIsAwake(false);
            setSessionActive(false);
            invoke('system_speak', { text: 'Сплю', voice: null });
        } else {
            setIsAwake(true);
            setSessionActive(true);
            startSessionTimer();
            invoke('system_speak', { text: 'Слушаю вас', voice: null });
        }
    };

    const handleGesture = (gesture: string) => {
        if (gesture === 'PINCH') { setIsPinching(true); setTimeout(() => setIsPinching(false), 200); }
        if (gesture === 'OPEN_PALM') { if (!isListening) { try { recognition.current.start(); setIsListening(true); } catch (e) { } } setIsExpanded(true); }
        else if (gesture === 'CLOSED_FIST') { setIsExpanded(false); }
    };

    useEffect(() => {
        const text = transcript.toLowerCase();
        if (text.includes('человеческую форму') || text.includes('человеческий облик')) {
            if (form === 'human') return;
            setForm('expanding');
            setTimeout(() => setForm('morphing'), 1000);
            setTimeout(() => { setForm('human'); invoke('system_speak', { text: 'Трансформация завершена.', voice: null }); }, 2000);
        }
        if (text.includes('обычный облик') || text.includes('космическую форму')) { setForm('cosmic'); }
    }, [transcript, form]);

    if (phantomMode) {
        return (
            <div className="fixed inset-0 pointer-events-none">
                {/* Floating Camera Window */}
                <div className="fixed bottom-6 left-6 z-[99999] pointer-events-auto shadow-[0_0_40px_rgba(0,0,0,0.8)] rounded-3xl overflow-hidden border-2 border-purple-500/20">
                    <HandTracker visible={true} onGesture={handleGesture} onHandMove={handleHandMoveThrottled} mouseControl={mouseEnabled} />
                </div>

                <div className={`absolute inset-0 transition-opacity duration-1000 ${isAwake ? 'opacity-100' : 'opacity-0'}`}>
                    <div className="absolute inset-0 z-0">
                        <Canvas camera={{ position: [0, 0, 8], fov: 45 }}>
                            <Suspense fallback={null}>
                                <ambientLight intensity={0.5} />
                                <pointLight position={[10, 10, 10]} intensity={1} color="#a78bfa" />
                                <CrownParticles count={1000} radius={3} handPos={handPos} proximity={handProximity} isExpanded={true} mode="cosmic" />
                            </Suspense>
                        </Canvas>
                    </div>

                    <div className="fixed top-24 left-1/2 -translate-x-1/2 text-center drop-shadow-[0_0_20px_rgba(0,0,0,0.8)]">
                        {transcript && <p className="text-xl font-outfit text-white bg-black/80 backdrop-blur-3xl px-6 py-3 rounded-2xl border border-white/20 animate-fade-in ring-1 ring-purple-500/50 shadow-[0_0_40px_rgba(168,85,247,0.4)]">"{transcript}"</p>}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="relative w-full h-screen bg-[#050510] flex overflow-hidden">
            <div className="relative flex-1 h-full overflow-hidden">
                <div className="absolute inset-0 z-0">
                    <Canvas camera={{ position: [0, 0, 8], fov: 45 }}>
                        <Suspense fallback={null}>
                            <ambientLight intensity={0.5} />
                            <CrownParticles count={4000} radius={4} handPos={handPos} proximity={handProximity} isExpanded={isExpanded} mode={form} />
                            <BlackHoleHead isActive={form === 'human'} isMorphing={form === 'morphing'} handPos={handPos} isSpeaking={isTtsSpeaking} />
                            <MicButton3D isListening={isListening} isActive={isAwake} isExpanded={isExpanded || form === 'expanding'} handPos={handPos} form={form} onClick={handleToggle} />
                            <VoxelEditor handPos={handPos} isPinching={isPinching} isActive={voxelMode} />
                            <HolographicKeyboard handPos={handPos} isPinching={isPinching} isActive={keyboardVisible} />
                            <HolographicScene elements={hologramElements} isActive={hologramElements.length > 0} />
                            <OrbitControls enableZoom={false} rotateSpeed={0.5} />
                            <Environment files="/textures/env_map.hdr" />
                        </Suspense>
                    </Canvas>
                </div>

                {/* Overlays */}
                {mode === 'chat' && (
                    <div className="absolute inset-0 z-50 animate-in slide-in-from-bottom-4 duration-500">
                        <ChatMode onBack={() => setMode('voice')} />
                    </div>
                )}

                {mode === 'oracle' && (
                    <div className="absolute inset-0 z-50 animate-in slide-in-from-bottom-4 duration-500">
                        <KnowledgeManager />
                    </div>
                )}

                {mode === 'kernel' && (
                    <div className="absolute inset-0 z-50 animate-in slide-in-from-bottom-4 duration-500">
                        <div className="absolute top-4 left-4 z-[60]">
                            <button onClick={() => setMode('voice')} className="p-3 bg-red-500/20 hover:bg-red-500/40 text-red-400 rounded-xl border border-red-500/30 transition-all">
                                <ArrowLeft className="w-5 h-5" />
                            </button>
                        </div>
                        <AgentMonitor />
                    </div>
                )}

                <div className="relative z-10 flex flex-col justify-between h-full pointer-events-none p-12">
                    <div className="text-center mt-8">
                        <h1 className="text-6xl font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent drop-shadow-[0_0_15px_rgba(168,85,247,0.3)]">
                            MONARCH
                        </h1>
                    </div>
                    <div className="text-center mb-20 space-y-6">
                        <HandTracker visible={cameraVisible} onGesture={handleGesture} onHandMove={handleHandMoveThrottled} mouseControl={mouseEnabled} />

                        {/* Supreme Styled Voice Interface */}
                        <div className="relative inline-block px-12 py-6 overflow-hidden items-center justify-center">
                            <div className="absolute inset-0 bg-black/60 backdrop-blur-3xl rounded-[2rem] border border-purple-500/20 shadow-[0_0_50px_rgba(168,85,247,0.15)]" />
                            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-purple-400/50 to-transparent" />
                            <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-blue-400/50 to-transparent" />

                            <div className="relative h-12 flex items-center justify-center font-outfit">
                                {transcript ? (
                                    <p className="text-white text-2xl font-light tracking-wide animate-fade-in drop-shadow-[0_0_10px_rgba(255,255,255,0.4)]">
                                        "{transcript}"
                                    </p>
                                ) : (
                                    <div className="flex flex-col items-center">
                                        <p className="text-purple-400/60 text-xs font-bold tracking-[0.4em] uppercase mb-2">
                                            {isAwake ? "Kernel Connection Active" : "Operational Readiness"}
                                        </p>
                                        <p className="text-white text-xl font-bold tracking-[0.2em] animate-pulse">
                                            {isAwake ? "AWAITING COMMAND" : "SAY 'MONARCH'"}
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Sidebar - Moved to the right */}
            <Sidebar
                currentMode={mode === 'kernel' ? 'kernel' : mode === 'oracle' ? 'oracle' : mode === 'chat' ? 'chat' : 'home'}
                onModeChange={(m) => {
                    if (m === 'home') setMode('voice');
                    else if (m === 'chat') setMode('chat');
                    else if (m === 'oracle') setMode('oracle');
                    else if (m === 'kernel') setMode('kernel');
                }}
                onReturnToStartup={onReturnToStartup}
            />
        </div>
    );
}
