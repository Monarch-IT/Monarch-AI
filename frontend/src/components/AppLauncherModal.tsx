import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ExternalLink, Rocket } from 'lucide-react';
import { AppLauncher, predefinedApps, type AppConfig } from '../services/appLauncher';

interface AppLauncherModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export default function AppLauncherModal({ isOpen, onClose }: AppLauncherModalProps) {
    const [launching, setLaunching] = useState<string | null>(null);

    const handleLaunch = async (app: AppConfig) => {
        setLaunching(app.name);
        const success = await AppLauncher.launchApp(app);

        setTimeout(() => {
            setLaunching(null);
            if (success) {
                // Optional: show success notification
            }
        }, 1000);
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
                    />

                    {/* Modal */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 20 }}
                        className="fixed inset-0 z-50 flex items-center justify-center p-4"
                    >
                        <div className="bg-gray-800/90 backdrop-blur-xl rounded-2xl shadow-2xl border border-gray-700 max-w-2xl w-full max-h-[80vh] overflow-hidden">
                            {/* Header */}
                            <div className="flex items-center justify-between p-6 border-b border-gray-700">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-gradient-to-br from-purple-600 to-pink-600 rounded-lg flex items-center justify-center">
                                        <Rocket size={20} className="text-white" />
                                    </div>
                                    <h2 className="text-2xl font-bold text-white">Запустить приложение</h2>
                                </div>
                                <motion.button
                                    whileHover={{ scale: 1.1 }}
                                    whileTap={{ scale: 0.9 }}
                                    onClick={onClose}
                                    className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
                                >
                                    <X size={20} className="text-gray-400" />
                                </motion.button>
                            </div>

                            {/* Content */}
                            <div className="p-6 overflow-y-auto max-h-[calc(80vh-100px)]">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {predefinedApps.map((app) => (
                                        <motion.button
                                            key={app.name}
                                            whileHover={{ scale: 1.02 }}
                                            whileTap={{ scale: 0.98 }}
                                            onClick={() => handleLaunch(app)}
                                            disabled={launching === app.name}
                                            className={`p-4 rounded-xl border transition-all ${launching === app.name
                                                ? 'bg-purple-600/20 border-purple-500'
                                                : 'bg-gray-700/50 border-gray-600 hover:border-purple-500 hover:bg-gray-700'
                                                }`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className="text-3xl">{app.icon}</div>
                                                <div className="flex-1 text-left">
                                                    <h3 className="font-semibold text-white">{app.name}</h3>
                                                    <p className="text-xs text-gray-400">
                                                        {app.type === 'web' ? '🌐 Веб-сервис' : '💻 Приложение'}
                                                    </p>
                                                </div>
                                                {launching === app.name ? (
                                                    <div className="w-5 h-5 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
                                                ) : (
                                                    <ExternalLink size={16} className="text-gray-400" />
                                                )}
                                            </div>
                                        </motion.button>
                                    ))}
                                </div>

                                {/* Custom URL/Path input */}
                                <div className="mt-6 pt-6 border-t border-gray-700">
                                    <h3 className="text-sm font-medium text-gray-300 mb-3">Или введите URL/путь</h3>
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            placeholder="https://example.com или C:\path\to\app.exe"
                                            className="flex-1 px-4 py-2 bg-gray-700/50 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    const value = e.currentTarget.value;
                                                    if (value) {
                                                        AppLauncher.openUrl(value);
                                                        e.currentTarget.value = '';
                                                    }
                                                }
                                            }}
                                        />
                                    </div>
                                    <p className="text-xs text-gray-500 mt-2">Нажмите Enter для запуска</p>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}
