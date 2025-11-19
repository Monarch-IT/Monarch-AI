import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, MicOff, Settings, LogOut, Rocket } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import WindowControls from './WindowControls';
import AppLauncherModal from './AppLauncherModal';

export default function VoiceAssistant() {
    const [isListening, setIsListening] = useState(false);
    const [transcript, setTranscript] = useState('');
    const [response, setResponse] = useState('');
    const [showAppLauncher, setShowAppLauncher] = useState(false);
    const navigate = useNavigate();

    const toggleListening = () => {
        setIsListening(!isListening);
        if (!isListening) {
            setTranscript('Слушаю...');
        } else {
            setTranscript('');
        }
    };

    const handleLogout = () => {
        navigate('/auth');
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-gray-900 relative overflow-hidden">
            <WindowControls />

            <div className="absolute inset-0 overflow-hidden">
                <div className="absolute w-96 h-96 bg-purple-500/20 rounded-full blur-3xl -top-48 -left-48 animate-pulse"></div>
                <div className="absolute w-96 h-96 bg-pink-500/20 rounded-full blur-3xl -bottom-48 -right-48 animate-pulse" style={{ animationDelay: '1s' }}></div>
            </div>

            <header className="relative z-10 flex justify-between items-center p-6">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-purple-600 to-pink-600 rounded-lg flex items-center justify-center">
                        <span className="text-white font-bold text-xl">M</span>
                    </div>
                    <h1 className="text-2xl font-bold text-white">Monarch AI</h1>
                </div>
                <div className="flex gap-3">
                    <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setShowAppLauncher(true)}
                        className="p-2 bg-gray-800/50 backdrop-blur-sm rounded-lg text-gray-300 hover:text-white transition-colors border border-gray-700"
                        title="Запустить приложение"
                    >
                        <Rocket size={20} />
                    </motion.button>
                    <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        className="p-2 bg-gray-800/50 backdrop-blur-sm rounded-lg text-gray-300 hover:text-white transition-colors border border-gray-700"
                    >
                        <Settings size={20} />
                    </motion.button>
                    <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={handleLogout}
                        className="p-2 bg-gray-800/50 backdrop-blur-sm rounded-lg text-gray-300 hover:text-white transition-colors border border-gray-700"
                    >
                        <LogOut size={20} />
                    </motion.button>
                </div>
            </header>

            <div className="relative z-10 flex flex-col items-center justify-center min-h-[calc(100vh-120px)] px-4">
                <motion.div
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.5 }}
                    className="text-center mb-12"
                >
                    <h2 className="text-4xl md:text-5xl font-bold text-white mb-4">
                        Привет! Я Monarch AI
                    </h2>
                    <p className="text-xl text-gray-300">
                        Нажмите на микрофон, чтобы начать разговор
                    </p>
                </motion.div>

                <div className="relative mb-12">
                    <AnimatePresence>
                        {isListening && (
                            <>
                                <motion.div
                                    initial={{ scale: 0, opacity: 0 }}
                                    animate={{ scale: 1.5, opacity: 0.3 }}
                                    exit={{ scale: 0, opacity: 0 }}
                                    transition={{ duration: 1, repeat: Infinity }}
                                    className="absolute inset-0 bg-purple-500 rounded-full blur-xl"
                                />
                                <motion.div
                                    initial={{ scale: 0, opacity: 0 }}
                                    animate={{ scale: 1.3, opacity: 0.5 }}
                                    exit={{ scale: 0, opacity: 0 }}
                                    transition={{ duration: 1, repeat: Infinity, delay: 0.3 }}
                                    className="absolute inset-0 bg-pink-500 rounded-full blur-xl"
                                />
                            </>
                        )}
                    </AnimatePresence>

                    <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={toggleListening}
                        className={`relative w-32 h-32 rounded-full flex items-center justify-center transition-all duration-300 ${isListening
                                ? 'bg-gradient-to-br from-purple-600 to-pink-600 shadow-2xl shadow-purple-500/50'
                                : 'bg-gray-800/50 backdrop-blur-sm border-2 border-gray-700 hover:border-purple-500'
                            }`}
                    >
                        <motion.div
                            animate={isListening ? { scale: [1, 1.1, 1] } : {}}
                            transition={{ duration: 1, repeat: Infinity }}
                        >
                            {isListening ? (
                                <Mic size={48} className="text-white" />
                            ) : (
                                <MicOff size={48} className="text-gray-400" />
                            )}
                        </motion.div>
                    </motion.button>
                </div>

                <AnimatePresence>
                    {transcript && (
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -20 }}
                            className="max-w-2xl w-full"
                        >
                            <div className="bg-gray-800/50 backdrop-blur-xl rounded-2xl p-6 border border-gray-700 mb-4">
                                <p className="text-gray-400 text-sm mb-2">Вы сказали:</p>
                                <p className="text-white text-lg">{transcript}</p>
                            </div>
                            {response && (
                                <div className="bg-gradient-to-br from-purple-900/50 to-pink-900/50 backdrop-blur-xl rounded-2xl p-6 border border-purple-700">
                                    <p className="text-purple-300 text-sm mb-2">Monarch AI:</p>
                                    <p className="text-white text-lg">{response}</p>
                                </div>
                            )}
                        </motion.div>
                    )}
                </AnimatePresence>

                {!isListening && !transcript && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.5 }}
                        className="mt-12 text-center"
                    >
                        <div className="inline-flex items-center gap-2 bg-gray-800/30 backdrop-blur-sm px-6 py-3 rounded-full border border-gray-700">
                            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                            <p className="text-gray-300 text-sm">Готов к работе</p>
                        </div>
                    </motion.div>
                )}
            </div>

            <footer className="relative z-10 text-center pb-6 px-4">
                <p className="text-gray-500 text-sm">
                    Используйте голосовые команды для управления вашим ассистентом
                </p>
            </footer>

            <AppLauncherModal isOpen={showAppLauncher} onClose={() => setShowAppLauncher(false)} />
        </div>
    );
}
