import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Cloud, Bell, Zap, Globe } from 'lucide-react';
import { settingsManager, AppSettings } from '../services/settings';
import { initCloudSync } from '../services/cloudSync';

interface SettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export default function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
    const [settings, setSettings] = useState<AppSettings>(settingsManager.getSettings());

    useEffect(() => {
        const unsubscribe = settingsManager.subscribe(setSettings);
        return unsubscribe;
    }, []);

    const handleToggle = (key: keyof AppSettings) => {
        settingsManager.updateSettings({ [key]: !settings[key] });
    };

    const handleInputChange = (key: keyof AppSettings, value: string) => {
        settingsManager.updateSettings({ [key]: value });
    };

    const handleEnableCloudSync = () => {
        if (!settings.cloudSync && settings.cloudApiEndpoint) {
            const cloudSync = initCloudSync({
                apiEndpoint: settings.cloudApiEndpoint,
                apiKey: settings.cloudApiKey
            });

            cloudSync.initialize().then(success => {
                if (success) {
                    settingsManager.updateSettings({ cloudSync: true });
                    cloudSync.startAutoSync();
                    cloudSync.downloadSettings();
                } else {
                    alert('Не удалось подключиться к облачному сервису');
                }
            });
        } else {
            settingsManager.updateSettings({ cloudSync: false });
        }
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50"
                        onClick={onClose}
                    />
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 20 }}
                        className="fixed inset-0 z-50 flex items-center justify-center p-4"
                        onClick={onClose}
                    >
                        <div
                            className="bg-gray-900 rounded-2xl border border-gray-800 max-w-2xl w-full max-h-[80vh] overflow-y-auto"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="sticky top-0 bg-gray-900 border-b border-gray-800 p-6 flex justify-between items-center">
                                <h2 className="text-2xl font-bold text-white">Настройки</h2>
                                <button
                                    onClick={onClose}
                                    className="p-2 hover:bg-gray-800 rounded-lg transition-colors"
                                >
                                    <X size={24} className="text-gray-400" />
                                </button>
                            </div>

                            <div className="p-6 space-y-6">
                                {/* Cloud Sync Section */}
                                <div className="space-y-4">
                                    <div className="flex items-center gap-3 mb-4">
                                        <Cloud className="text-purple-500" size={24} />
                                        <h3 className="text-lg font-semibold text-white">Облачная синхронизация</h3>
                                    </div>

                                    <div className="space-y-3">
                                        <div>
                                            <label className="block text-sm text-gray-400 mb-2">API Endpoint</label>
                                            <input
                                                type="text"
                                                value={settings.cloudApiEndpoint || ''}
                                                onChange={(e) => handleInputChange('cloudApiEndpoint', e.target.value)}
                                                placeholder="https://api.monarch-ai.com"
                                                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2 text-white placeholder-gray-500 focus:outline-none focus:border-purple-500"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-sm text-gray-400 mb-2">API Key (опционально)</label>
                                            <input
                                                type="password"
                                                value={settings.cloudApiKey || ''}
                                                onChange={(e) => handleInputChange('cloudApiKey', e.target.value)}
                                                placeholder="••••••••••••••••"
                                                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2 text-white placeholder-gray-500 focus:outline-none focus:border-purple-500"
                                            />
                                        </div>

                                        <div className="flex items-center justify-between p-4 bg-gray-800/50 rounded-lg">
                                            <div>
                                                <p className="text-white font-medium">Включить синхронизацию</p>
                                                <p className="text-sm text-gray-400">Синхронизация настроек и истории</p>
                                            </div>
                                            <button
                                                onClick={handleEnableCloudSync}
                                                className={`relative w-12 h-6 rounded-full transition-colors ${settings.cloudSync ? 'bg-purple-600' : 'bg-gray-700'
                                                    }`}
                                            >
                                                <div
                                                    className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${settings.cloudSync ? 'translate-x-6' : ''
                                                        }`}
                                                />
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {/* General Settings */}
                                <div className="space-y-4">
                                    <div className="flex items-center gap-3 mb-4">
                                        <Zap className="text-purple-500" size={24} />
                                        <h3 className="text-lg font-semibold text-white">Общие настройки</h3>
                                    </div>

                                    <div className="flex items-center justify-between p-4 bg-gray-800/50 rounded-lg">
                                        <div>
                                            <p className="text-white font-medium">Автозапуск</p>
                                            <p className="text-sm text-gray-400">Запускать при старте системы</p>
                                        </div>
                                        <button
                                            onClick={() => handleToggle('autoStart')}
                                            className={`relative w-12 h-6 rounded-full transition-colors ${settings.autoStart ? 'bg-purple-600' : 'bg-gray-700'
                                                }`}
                                        >
                                            <div
                                                className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${settings.autoStart ? 'translate-x-6' : ''
                                                    }`}
                                            />
                                        </button>
                                    </div>

                                    <div className="flex items-center justify-between p-4 bg-gray-800/50 rounded-lg">
                                        <div>
                                            <p className="text-white font-medium">Уведомления</p>
                                            <p className="text-sm text-gray-400">Показывать системные уведомления</p>
                                        </div>
                                        <button
                                            onClick={() => handleToggle('notifications')}
                                            className={`relative w-12 h-6 rounded-full transition-colors ${settings.notifications ? 'bg-purple-600' : 'bg-gray-700'
                                                }`}
                                        >
                                            <div
                                                className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${settings.notifications ? 'translate-x-6' : ''
                                                    }`}
                                            />
                                        </button>
                                    </div>
                                </div>

                                {/* Language & Voice */}
                                <div className="space-y-4">
                                    <div className="flex items-center gap-3 mb-4">
                                        <Globe className="text-purple-500" size={24} />
                                        <h3 className="text-lg font-semibold text-white">Язык и голос</h3>
                                    </div>

                                    <div>
                                        <label className="block text-sm text-gray-400 mb-2">Язык</label>
                                        <select
                                            value={settings.language}
                                            onChange={(e) => handleInputChange('language', e.target.value)}
                                            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-purple-500"
                                        >
                                            <option value="ru-RU">Русский</option>
                                            <option value="en-US">English</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-sm text-gray-400 mb-2">Voice ID (ElevenLabs)</label>
                                        <input
                                            type="text"
                                            value={settings.voiceId}
                                            onChange={(e) => handleInputChange('voiceId', e.target.value)}
                                            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-purple-500"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}
