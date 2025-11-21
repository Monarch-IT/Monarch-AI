import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, MicOff, MessageSquare, Rocket, Settings, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Particles, { initParticlesEngine } from "@tsparticles/react";
import { loadSlim } from "@tsparticles/slim";
import type { Container, Engine } from "@tsparticles/engine";
import WindowControls from './WindowControls';
import AppLauncherModal from './AppLauncherModal';
import { speechService } from '../services/speechRecognition';
import { ttsService } from '../services/tts';
import { aiService } from '../services/ai';

export default function VoiceAssistant() {
    const [init, setInit] = useState(false);
    const [isListening, setIsListening] = useState(false);
    const [transcript, setTranscript] = useState('');
    const [response, setResponse] = useState('');
    const [showAppLauncher, setShowAppLauncher] = useState(false);
    const [showChatInput, setShowChatInput] = useState(false);
    const [chatInput, setChatInput] = useState('');
    const [isProcessing, setIsProcessing] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        initParticlesEngine(async (engine: Engine) => {
            await loadSlim(engine);
        }).then(() => {
            setInit(true);
        });

        return () => {
            speechService.stop();
        };
    }, []);

    const particlesLoaded = async (container?: Container) => {
        console.log(container);
    };

    const handleSpeechResult = async (text: string) => {
        setTranscript(text);
        setIsListening(false);
        await processCommand(text);
    };

    const processCommand = async (text: string) => {
        setIsProcessing(true);
        try {
            const lowerText = text.toLowerCase();
            if (lowerText.includes('открой') || lowerText.includes('запусти')) {
                const appName = lowerText.replace('открой', '').replace('запусти', '').trim();
                if (appName) {
                    const launched = await window.electron.launchDesktopApp(appName);
                    if (launched) {
                        const resp = `Запускаю ${appName}`;
                        setResponse(resp);
                        ttsService.speak(resp);
                        setIsProcessing(false);
                        return;
                    }
                }
            }

            const aiResponse = await aiService.processCommand(text);
            setResponse(aiResponse);
            await ttsService.speak(aiResponse);
        } catch (error) {
            console.error('Error processing command:', error);
            setResponse('Извините, произошла ошибка при обработке команды.');
        } finally {
            setIsProcessing(false);
        }
    };

    const toggleListening = () => {
        if (isListening) {
            speechService.stop();
            setIsListening(false);
        } else {
            setTranscript('');
            setResponse('');
            setIsListening(true);
            speechService.start(
                (text) => handleSpeechResult(text),
                () => setIsListening(false)
            );
        }
    };

    const handleChatSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (chatInput.trim()) {
            setTranscript(chatInput);
            setChatInput('');
            processCommand(chatInput);
        }
    };

    const handleLogout = () => {
        navigate('/auth');
    };

    return (
        <div className="min-h-screen bg-black relative overflow-hidden flex flex-col font-sans text-white selection:bg-purple-500/30">
            <WindowControls />

            {init && (
                <Particles
                    id="tsparticles"
                    particlesLoaded={particlesLoaded}
                    className="absolute inset-0 z-0"
                    options={{
                        background: {
                            color: {
                                value: "#000000",
                            },
                        },
                        fpsLimit: 120,
                        interactivity: {
                            events: {
                                onClick: {
                                    enable: true,
                                    mode: "push",
                                },
                                onHover: {
                                    enable: true,
                                    mode: "repulse",
                                },
                            },
                            modes: {
                                push: {
                                    quantity: 4,
                                },
                                repulse: {
                                    distance: 200,
                                    duration: 0.4,
                                },
                            },
                        },
                        particles: {
                            color: {
                                value: "#a855f7",
                            },
                            links: {
                                color: "#a855f7",
                                distance: 150,
                                enable: true,
                                opacity: 0.5,
                                width: 1,
                            },
                            move: {
                                direction: "none",
                                enable: true,
                                outModes: {
                                    default: "bounce",
                                },
                                random: false,
                                speed: 1,
                                straight: false,
                            },
                            number: {
                                density: {
                                    enable: true,
                                },
                                value: 80,
                            },
                            opacity: {
                                value: 0.5,
                            },
                            shape: {
                                type: "circle",
                            },
                            size: {
                                value: { min: 1, max: 5 },
                            },
                        },
                        detectRetina: true,
                    }}
                />
            )}

            <div className="relative z-10 flex-1 flex flex-col">
                {/* Header */}
                <header className="flex justify-end items-center p-6">
                    <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setShowChatInput(!showChatInput)}
                        className="p-3 bg-gray-900/50 backdrop-blur-sm rounded-xl text-gray-400 hover:text-white border border-gray-800 transition-all"
                    >
                        <MessageSquare size={24} />
                    </motion.button>
                </header>

                {/* Main Content */}
                <main className="flex-1 flex flex-col items-center justify-center text-center px-4 -mt-20">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.8 }}
                        className="mb-16"
                    >
                        <h1 className="text-7xl md:text-9xl font-bold tracking-tighter mb-4 bg-clip-text text-transparent bg-gradient-to-b from-white via-white to-gray-500">
                            MONARCH
                        </h1>
                        <div className="flex justify-center mb-6">
                            <div className="w-12 h-12 border-2 border-purple-500 rounded-lg flex items-center justify-center">
                                <div className="w-8 h-8 bg-purple-500/20 rounded-sm" />
                            </div>
                        </div>
                        <p className="text-xl text-purple-400 font-light tracking-wide uppercase">
                            Голосовой ассистент нового поколения
                        </p>
                    </motion.div>

                    {/* Circle of Stars Animation (Simulated with CSS/Framer) */}
                    <div className="relative mb-12">
                        <AnimatePresence>
                            {isListening && (
                                <motion.div
                                    initial={{ opacity: 0, scale: 0.8 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.8 }}
                                    className="absolute inset-0 -m-8"
                                >
                                    <div className="w-48 h-48 rounded-full border border-purple-500/30 animate-[spin_10s_linear_infinite]" />
                                    <div className="absolute inset-0 w-48 h-48 rounded-full border border-purple-400/20 animate-[spin_15s_linear_infinite_reverse]" />
                                </motion.div>
                            )}
                        </AnimatePresence>

                        <motion.button
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={toggleListening}
                            className={`relative w-32 h-32 rounded-full flex items-center justify-center transition-all duration-500 ${isListening
                                ? 'bg-purple-600/20 border-2 border-purple-500 shadow-[0_0_50px_rgba(168,85,247,0.4)]'
                                : 'bg-gray-900/50 border border-gray-800 hover:border-purple-500/50'
                                }`}
                        >
                            {isListening ? (
                                <Mic size={40} className="text-purple-400" />
                            ) : (
                                <MicOff size={40} className="text-gray-500" />
                            )}
                        </motion.button>
                    </div>

                    <div className="space-y-2">
                        <p className="text-gray-400 text-sm">
                            Скажите "Монарх" для активации
                        </p>
                        <p className="text-gray-600 text-xs">
                            Затем произнесите команду
                        </p>
                    </div>

                    {/* Response Area */}
                    <AnimatePresence>
                        {(transcript || response) && (
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -20 }}
                                className="absolute bottom-12 w-full max-w-2xl px-4"
                            >
                                <div className="bg-gray-900/80 backdrop-blur-xl rounded-2xl p-6 border border-gray-800 text-left">
                                    {transcript && (
                                        <p className="text-gray-300 mb-2">
                                            <span className="text-purple-500 text-xs uppercase tracking-wider mr-2">Вы</span>
                                            {transcript}
                                        </p>
                                    )}
                                    {response && (
                                        <p className="text-white text-lg">
                                            <span className="text-purple-500 text-xs uppercase tracking-wider mr-2">Monarch</span>
                                            {response}
                                        </p>
                                    )}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </main>

                {/* Chat Input Overlay */}
                <AnimatePresence>
                    {showChatInput && (
                        <motion.div
                            initial={{ opacity: 0, y: 100 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 100 }}
                            className="absolute bottom-0 left-0 right-0 p-6 bg-gray-900/90 backdrop-blur-xl border-t border-gray-800 z-50"
                        >
                            <form onSubmit={handleChatSubmit} className="max-w-4xl mx-auto relative">
                                <input
                                    type="text"
                                    value={chatInput}
                                    onChange={(e) => setChatInput(e.target.value)}
                                    placeholder="Введите команду..."
                                    className="w-full bg-black/50 border border-gray-700 rounded-xl py-4 px-6 pr-14 text-white placeholder-gray-500 focus:outline-none focus:border-purple-500 transition-colors"
                                    autoFocus
                                />
                                <button
                                    type="submit"
                                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-purple-500 hover:text-purple-400 transition-colors"
                                >
                                    <Rocket size={24} />
                                </button>
                            </form>
                        </motion.div>
                    )}
                </AnimatePresence>

                <AppLauncherModal isOpen={showAppLauncher} onClose={() => setShowAppLauncher(false)} />
            </div>
        </div>
    );
}
