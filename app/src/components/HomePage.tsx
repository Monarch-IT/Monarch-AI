import { useState, useEffect, useRef, Suspense } from 'react';
import { motion } from 'framer-motion';
import { Camera, CameraOff, Brain, ArrowLeft, Home } from 'lucide-react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment } from '@react-three/drei';
import { CrownParticles } from './Three/CrownParticles';
import { MicButton3D } from './Three/MicButton3D';
import { ChatMode } from './ChatMode';
import { HandTracker } from './HandTracker';
import { invoke } from '../utils/tauri';
import { listen } from '@tauri-apps/api/event';
import { KnowledgeManager } from './KnowledgeManager';
import { BlackHoleHead } from './Three/BlackHoleHead';
import { VoxelEditor } from './Three/VoxelEditor_Core';
import { HolographicKeyboard } from './Three/HolographicKeyboard';
import { HolographicScene, type HolographicElement } from './Three/HolographicScene';
import { Sidebar } from './Sidebar';
import { AgentMonitor } from './AgentMonitor';
import { BlackHoleCursor } from './Three/BlackHoleCursor';
import { CoreKnowledge } from './CoreKnowledge';
import { IDEAgent } from './IDEAgent';
import { MonarchIntelligence } from './MonarchIntelligence';
import { SovereignAnalytics } from './SovereignAnalytics';


interface HomePageProps {
    phantomMode?: boolean;
    onReturnToStartup: () => void;
}

export function HomePage({ phantomMode = false, onReturnToStartup }: HomePageProps) {
    const [mode, setMode] = useState<'voice' | 'chat' | 'oracle' | 'kernel' | 'core' | 'ide' | 'intelligence' | 'sovereign'>('voice');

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
    const [currentGesture, setCurrentGesture] = useState('');
    const [hologramElements, setHologramElements] = useState<HolographicElement[]>([]);

    const lastHandUpdateTime = useRef(0);
    const sessionTimerRef = useRef<number | null>(null);
    const recognition = useRef<any>(null);
    const handleVoiceCommandRef = useRef<any>(null);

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

    const isAwakeRef = useRef(isAwake);
    useEffect(() => { isAwakeRef.current = isAwake; }, [isAwake]);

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

                // Immediate activation logic
                let isActive = isAwakeRef.current;
                if (!isActive && hasWakeWord) {
                    setIsAwake(true);
                    setSessionActive(true);
                    isAwakeRef.current = true; // Manually update ref for this cycle
                    isActive = true;
                    startSessionTimer();
                    invoke('system_speak', { text: 'Слушаю', voice: null });
                }

                if (result.isFinal && isActive) {
                    let commandPart = transcriptText;
                    // Improved wake word removal: only remove if it's at the start or lone word
                    WAKE_WORDS.forEach(word => {
                        if (commandPart.startsWith(word)) {
                            commandPart = commandPart.replace(word, "").trim();
                        }
                    });

                    if (commandPart.length > 1) {
                        console.log("🎤 Executing Command:", commandPart);
                        handleVoiceCommandRef.current?.(commandPart);
                    } else if (hasWakeWord) {
                        // If only wake word was said, just give feedback
                        invoke('system_speak', { text: 'Слушаю вас', voice: null });
                    }
                }
            };

            recognition.current.onend = () => {
                if (isListeningRef.current) {
                    try { recognition.current.start(); } catch (e) { }
                }
            };

            // Start Listening immediately on mount
            setIsListening(true);
            try { recognition.current.start(); } catch (e) { }
        }
        return () => {
            if (sessionTimerRef.current) clearTimeout(sessionTimerRef.current);
            if (recognition.current) recognition.current.stop();
            // Reset cursor on exit
            invoke('reset_system_cursor').catch(console.error);
        };
    }, []);

    // Activate System Cursor on Mount
    useEffect(() => {
        // Correct path to resources
        const cursorPath = "d:\\Programmer\\Projects\\Monarch-AI\\app\\src-tauri\\resources\\black_hole.cur";
        invoke('set_system_cursor', { path: cursorPath }).catch(console.error);
    }, []);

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

        console.log("🎤 Processing Command:", cleanCommand);

        if (cleanCommand.includes('выключи камеру')) { setCameraVisible(false); invoke('system_speak', { text: 'Камера выключена', voice: null }); return; }
        if (cleanCommand.includes('включи камеру')) { setCameraVisible(true); invoke('system_speak', { text: 'Камера включена', voice: null }); return; }

        if (cleanCommand.includes('управление рукой') || cleanCommand.includes('режим управления рукой')) {
            setMouseEnabled(true);
            invoke('system_speak', { text: 'Режим управления рукой активирован.', voice: null });
            return;
        }
        if (cleanCommand.includes('выключи управление рукой') || cleanCommand.includes('отключи управление рукой') || cleanCommand.includes('выключить режим управления рукой')) {
            setMouseEnabled(false);
            invoke('system_speak', { text: 'Управление рукой отключено.', voice: null });
            return;
        }


        if (cleanCommand.includes('ручное проектирование') || cleanCommand.includes('режим проектирования')) {
            setVoxelMode(true);
            invoke('system_speak', { text: 'Режим проектирования активирован.', voice: null });
            return;
        }
        if (cleanCommand.includes('голографическая клавиатура') || cleanCommand.includes('ручная клавиатура') || cleanCommand.includes('клавиатура') || cleanCommand.includes('keyboard')) {
            setKeyboardVisible(true);
            invoke('system_speak', { text: 'Клавиатура развернута.', voice: null });
            return;
        }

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
    handleVoiceCommandRef.current = handleVoiceCommand;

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
        setCurrentGesture(gesture);
        setTimeout(() => setCurrentGesture(''), 300); // Extended for VoxelEditor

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

    // Phantom mode: ESC → return to startup/main menu
    useEffect(() => {
        if (!phantomMode) return;
        const handlePhantomKey = (e: KeyboardEvent) => {
            // ESC or Ctrl+M → exit phantom and go to main
            if (e.key === 'Escape' || (e.ctrlKey && e.key === 'm')) {
                e.preventDefault();
                onReturnToStartup();
            }
        };
        window.addEventListener('keydown', handlePhantomKey);
        return () => window.removeEventListener('keydown', handlePhantomKey);
    }, [phantomMode, onReturnToStartup]);

    if (phantomMode) {
        return (
            <div className="fixed inset-0 pointer-events-none overflow-hidden">
                {/* ESC hotkey hint + return button — always clickable */}
                <div className="absolute top-4 right-4 z-50 pointer-events-auto flex items-center gap-2">
                    <span className="text-xs text-white/40 bg-black/60 px-2 py-1 rounded-lg backdrop-blur">
                        ESC / Ctrl+M — главное меню
                    </span>
                    <button
                        onClick={onReturnToStartup}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600/80 hover:bg-purple-500 text-white text-xs rounded-lg backdrop-blur transition-all shadow-lg"
                    >
                        <Home className="w-3 h-3" />
                        Главное меню
                    </button>
                </div>

                <div className="pointer-events-auto">
                    <HandTracker visible={cameraVisible} onGesture={handleGesture} onHandMove={handleHandMoveThrottled} mouseControl={mouseEnabled} />
                </div>

                <div className={`absolute inset-0 transition-opacity duration-1000 ${isAwake ? 'opacity-100' : 'opacity-0'}`}>
                    <div className="absolute inset-0 z-0">
                        <Canvas camera={{ position: [0, 0, 8], fov: 45 }}>
                            <Suspense fallback={null}>
                                <ambientLight intensity={0.5} />
                                <pointLight position={[10, 10, 10]} intensity={2} color="#a78bfa" />
                                <CrownParticles count={1000} radius={3.5} handPos={handPos} proximity={handProximity} isExpanded={true} mode="cosmic" />
                            </Suspense>
                        </Canvas>
                    </div>

                    <div className="fixed top-24 left-1/2 -translate-x-1/2 text-center pointer-events-none">
                        {transcript && (
                            <div className="relative inline-block px-10 py-5 bg-black/60 backdrop-blur-3xl rounded-[2rem] border border-purple-500/30 shadow-[0_0_60px_rgba(168,85,247,0.3)] animate-in zoom-in-95 duration-300">
                                <p className="text-2xl font-outfit text-white font-light tracking-wide italic">"{transcript}"</p>
                                <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-20 h-0.5 bg-gradient-to-r from-transparent via-purple-500 to-transparent" />
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className={`relative w-full h-screen flex overflow-hidden ${phantomMode ? 'bg-transparent' : 'bg-[#050510]'}`}>
            <div className="relative flex-1 h-full overflow-hidden">
                {/* Canvas only renders in voice/oracle/kernel mode — NOT in chat/core/sovereign to save GPU */}
                {mode !== 'chat' && mode !== 'core' && mode !== 'sovereign' && (

                    <div className="absolute inset-0 z-0">
                        <Canvas camera={{ position: [0, 0, 8], fov: 45 }}>
                            <Suspense fallback={null}>
                                <ambientLight intensity={0.5} />
                                <CrownParticles count={4000} radius={4} handPos={handPos} proximity={handProximity} isExpanded={isExpanded} mode={form} />
                                <BlackHoleHead isActive={form === 'human'} isMorphing={form === 'morphing'} handPos={handPos} isSpeaking={isTtsSpeaking} />
                                <MicButton3D isListening={isListening} isActive={isAwake} isExpanded={isExpanded || form === 'expanding'} handPos={handPos} form={form} onClick={handleToggle} />
                                <VoxelEditor handPos={handPos} proximity={handProximity} gesture={currentGesture} isActive={voxelMode} />
                                <HolographicKeyboard handPos={handPos} gesture={currentGesture} isActive={keyboardVisible} />
                                <HolographicScene elements={hologramElements} isActive={hologramElements.length > 0} />
                                <BlackHoleCursor handPos={handPos} isActive={cameraVisible} />
                                <OrbitControls enableZoom={false} rotateSpeed={0.5} />
                                <Environment files="/textures/env_map.hdr" />
                            </Suspense>
                        </Canvas>
                    </div>
                )}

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

                {/* Core Knowledge — загрузка файлов для обучения */}
                {(mode === 'core' || mode === 'ide' || mode === 'intelligence') && (
                    <div className="absolute inset-0 z-50 animate-in slide-in-from-bottom-4 duration-500">
                        {mode === 'core' && <CoreKnowledge onBack={() => setMode('voice')} />}
                        {mode === 'ide' && <IDEAgent onBack={() => setMode('voice')} />}
                        {mode === 'intelligence' && <MonarchIntelligence />}
                    </div>
                )}

                {mode === 'sovereign' && (
                    <motion.div 
                        initial={{ opacity: 0, scale: 1.02 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.98 }}
                        transition={{ type: "spring", stiffness: 100, damping: 20 }}
                        className="absolute inset-0 z-50"
                    >
                        <SovereignAnalytics onBack={() => setMode('voice')} />
                    </motion.div>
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
                currentMode={mode === 'kernel' ? 'kernel' : mode === 'oracle' ? 'oracle' : mode === 'chat' ? 'chat' : mode === 'core' ? 'core' : mode === 'sovereign' ? 'sovereign' as any : 'home'}
                onModeChange={(m) => {
                    if (m === 'home') setMode('voice');
                    else if (m === 'chat') setMode('chat');
                    else if (m === 'oracle') setMode('oracle');
                    else if (m === 'kernel') setMode('kernel');
                    else if (m === 'core') setMode('core');
                    else if (m === 'sovereign' as any) setMode('sovereign');
                }}

                onReturnToStartup={onReturnToStartup}
                cameraVisible={cameraVisible}
                onToggleCamera={() => setCameraVisible(!cameraVisible)}
            />
        </div>
    );
}
