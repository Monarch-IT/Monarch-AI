import { useState, Suspense } from 'react';
import { Ghost, Cpu, Zap, Shield } from 'lucide-react';
import { motion } from 'framer-motion';
import { StartupBackground } from './Three/StartupBackground';

interface StartupMenuProps {
    onSelectMode: (mode: 'normal' | 'phantom') => void;
}

export function StartupMenu({ onSelectMode }: StartupMenuProps) {
    const [hovered, setHovered] = useState<'normal' | 'phantom' | null>(null);

    return (
        <div className="fixed inset-0 z-[9999] bg-black flex items-center justify-center p-8 overflow-hidden font-outfit text-white">
            <div className="absolute inset-0 z-0">
                <Suspense fallback={<div className="w-full h-full bg-black" />}>
                    <StartupBackground />
                </Suspense>
            </div>

            <div className="relative z-10 max-w-5xl w-full">
                <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-center mb-16"
                >
                    <h1 className="text-8xl font-black tracking-tighter mb-4 drop-shadow-[0_0_20px_rgba(255,255,255,0.1)]">
                        MONARCH <span className="bg-gradient-to-r from-purple-400 via-pink-400 to-blue-500 bg-clip-text text-transparent">SINGULARITY</span>
                    </h1>
                    <div className="text-purple-400/60 text-sm font-bold tracking-[0.6em] uppercase flex items-center justify-center gap-4">
                        <div className="h-px w-12 bg-purple-500/30" />
                        Operation Protocol Selection
                        <div className="h-px w-12 bg-purple-500/30" />
                    </div>
                </motion.div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 h-[400px]">
                    {/* Normal Mode */}
                    <motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onMouseEnter={() => setHovered('normal')}
                        onMouseLeave={() => setHovered(null)}
                        onClick={() => onSelectMode('normal')}
                        className={`relative rounded-3xl overflow-hidden border transition-all duration-500 group ${hovered === 'normal'
                            ? 'border-purple-500 bg-purple-500/10 shadow-[0_0_50px_rgba(168,85,247,0.2)]'
                            : 'border-white/10 bg-white/5'
                            }`}
                    >
                        <div className="p-10 flex flex-col items-center text-center">
                            <div className={`p-5 rounded-2xl mb-6 transition-colors duration-500 ${hovered === 'normal' ? 'bg-purple-500 text-white' : 'bg-white/10 text-gray-400'
                                }`}>
                                <Cpu className="w-10 h-10" />
                            </div>
                            <h2 className="text-3xl font-bold mb-4 text-white">Обычный Режим</h2>
                            <p className="text-gray-400 leading-relaxed max-w-[280px]">
                                Полнофункциональный интерфейс с 3D визуализацией и локальным интеллектом.
                            </p>
                        </div>

                        {/* Status Tags */}
                        <div className="absolute bottom-6 left-6 right-6 flex items-center justify-between pointer-events-none opacity-50">
                            <span className="text-[10px] font-bold text-purple-400 uppercase tracking-widest flex items-center gap-1">
                                <Zap className="w-3 h-3" /> Core Active
                            </span>
                            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Protocol v7.4</span>
                        </div>
                    </motion.button>

                    {/* Phantom Mode */}
                    <motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onMouseEnter={() => setHovered('phantom')}
                        onMouseLeave={() => setHovered(null)}
                        onClick={() => onSelectMode('phantom')}
                        className={`relative rounded-3xl overflow-hidden border transition-all duration-500 group ${hovered === 'phantom'
                            ? 'border-blue-500 bg-blue-500/10 shadow-[0_0_50px_rgba(59,130,246,0.2)]'
                            : 'border-white/10 bg-white/5'
                            }`}
                    >
                        <div className="p-10 flex flex-col items-center text-center">
                            <div className={`p-5 rounded-2xl mb-6 transition-colors duration-500 ${hovered === 'phantom' ? 'bg-blue-500 text-white' : 'bg-white/10 text-gray-400'
                                }`}>
                                <Ghost className="w-10 h-10" />
                            </div>
                            <h2 className="text-3xl font-bold mb-4 text-white">Фантомный Режим</h2>
                            <p className="text-gray-400 leading-relaxed max-w-[280px]">
                                Работа в фоне. Только голосовые команды и управление жестами. Без интерфейса.
                            </p>
                        </div>

                        {/* Status Tags */}
                        <div className="absolute bottom-6 left-6 right-6 flex items-center justify-between pointer-events-none opacity-50">
                            <span className="text-[10px] font-bold text-blue-400 uppercase tracking-widest flex items-center gap-1">
                                <Shield className="w-3 h-3" /> Stealth Mode
                            </span>
                            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Neural Link</span>
                        </div>
                    </motion.button>
                </div>

                {/* Footer Decals */}
                <div className="mt-16 flex justify-center gap-12 opacity-40 text-white font-mono text-[10px] tracking-[0.4em] uppercase">
                    <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-ping" />
                        Gemini 1.5 Pro Supreme
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                        Void Singularity 3.0
                    </div>
                </div>
            </div>
        </div>
    );
}
