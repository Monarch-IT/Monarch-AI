import { useState, Suspense } from 'react';
import { Ghost, Cpu, Zap, Shield, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { StartupBackground } from './Three/StartupBackground';

interface StartupMenuProps {
    onSelectMode: (mode: 'normal' | 'phantom') => void;
}

export function StartupMenu({ onSelectMode }: StartupMenuProps) {
    const [hovered, setHovered] = useState<'normal' | 'phantom' | null>(null);

    return (
        <div className="fixed inset-0 z-[9999] bg-[#020205] flex items-center justify-center p-8 overflow-hidden font-outfit text-white">
            {/* Ambient Background Layer */}
            <div className="absolute inset-0 z-0">
                <Suspense fallback={<div className="w-full h-full bg-[#020205]" />}>
                    <StartupBackground />
                </Suspense>
                
                {/* Orbital Glows */}
                <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-purple-600/10 blur-[120px] rounded-full animate-pulse" />
                <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-600/10 blur-[120px] rounded-full animate-pulse" style={{ animationDelay: '2s' }} />
            </div>

            <div className="relative z-10 max-w-6xl w-full">
                <motion.div
                    initial={{ opacity: 0, y: 40 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
                    className="text-center mb-24"
                >
                    <span className="text-monarch-gold text-[10px] font-bold tracking-[0.8em] uppercase mb-6 block opacity-80 apex-label">
                        Technological Sovereignty
                    </span>
                    <h1 className="text-7xl md:text-9xl font-extralight tracking-[-0.05em] mb-6 leading-tight">
                        MONARCH <span className="font-bold bg-gradient-to-br from-white via-white/80 to-white/40 bg-clip-text text-transparent">AI</span>
                    </h1>
                    <div className="flex items-center justify-center gap-6 opacity-40">
                        <div className="h-px w-24 bg-gradient-to-r from-transparent to-white/20" />
                        <span className="text-[11px] font-light tracking-[0.5em] uppercase">Apex Intelligence Interface</span>
                        <div className="h-px w-24 bg-gradient-to-l from-transparent to-white/20" />
                    </div>
                </motion.div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-12 h-auto md:h-[420px]">
                    {/* Normal Mode */}
                    <motion.button
                        whileHover={{ y: -8 }}
                        whileTap={{ scale: 0.99 }}
                        onMouseEnter={() => setHovered('normal')}
                        onMouseLeave={() => setHovered(null)}
                        onClick={() => onSelectMode('normal')}
                        className="glass-card group text-left relative"
                    >
                        {/* Hover Pulse Effect */}
                        <AnimatePresence>
                            {hovered === 'normal' && (
                                <motion.div 
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    className="absolute inset-0 bg-monarch-purple/5 transition-opacity" 
                                />
                            )}
                        </AnimatePresence>

                        <div className="p-12 h-full flex flex-col justify-between relative z-10">
                            <div>
                                <div className={`w-16 h-16 rounded-2xl mb-10 flex items-center justify-center transition-all duration-500 ${
                                    hovered === 'normal' ? 'bg-monarch-purple text-white shadow-[0_0_30px_rgba(157,80,187,0.3)]' : 'bg-white/5 text-white/40'
                                }`}>
                                    <Cpu strokeWidth={1} size={32} />
                                </div>
                                <h2 className="text-4xl font-light mb-6 tracking-tight group-hover:text-monarch-gold transition-colors">
                                    Normal <span className="font-bold">Protocol</span>
                                </h2>
                                <p className="text-white/40 leading-relaxed font-light text-lg max-w-sm">
                                    Comprehensive neural management with spatial awareness and 3D visualization.
                                </p>
                            </div>

                            <div className="flex items-center justify-between mt-8">
                                <div className="flex gap-2">
                                    <div className="h-1 w-8 rounded-full bg-monarch-purple/20 overflow-hidden">
                                        <motion.div 
                                            animate={{ x: hovered === 'normal' ? 0 : -32 }}
                                            className="h-full w-full bg-monarch-purple"
                                        />
                                    </div>
                                    <span className="text-[9px] font-bold tracking-widest uppercase text-white/30">L3 Core</span>
                                </div>
                                <ChevronRight className={`transition-transform duration-500 ${hovered === 'normal' ? 'translate-x-2 text-monarch-gold' : 'text-white/20'}`} />
                            </div>
                        </div>
                    </motion.button>

                    {/* Phantom Mode */}
                    <motion.button
                        whileHover={{ y: -8 }}
                        whileTap={{ scale: 0.99 }}
                        onMouseEnter={() => setHovered('phantom')}
                        onMouseLeave={() => setHovered(null)}
                        onClick={() => onSelectMode('phantom')}
                        className="glass-card group text-left relative"
                    >
                        <AnimatePresence>
                            {hovered === 'phantom' && (
                                <motion.div 
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    className="absolute inset-0 bg-monarch-gold/5 transition-opacity" 
                                />
                            )}
                        </AnimatePresence>

                        <div className="p-12 h-full flex flex-col justify-between relative z-10">
                            <div>
                                <div className={`w-16 h-16 rounded-2xl mb-10 flex items-center justify-center transition-all duration-500 ${
                                    hovered === 'phantom' ? 'bg-monarch-gold text-black shadow-[0_0_30px_rgba(212,175,55,0.3)]' : 'bg-white/5 text-white/40'
                                }`}>
                                    <Ghost strokeWidth={1} size={32} />
                                </div>
                                <h2 className="text-4xl font-light mb-6 tracking-tight group-hover:text-monarch-gold transition-colors">
                                    Phantom <span className="font-bold">Sync</span>
                                </h2>
                                <p className="text-white/40 leading-relaxed font-light text-lg max-w-sm">
                                    Stealth background operations. Voice and kinetic control only. Invisible presence.
                                </p>
                            </div>

                            <div className="flex items-center justify-between mt-8">
                                <div className="flex gap-2">
                                    <div className="h-1 w-8 rounded-full bg-monarch-gold/20 overflow-hidden">
                                        <motion.div 
                                            animate={{ x: hovered === 'phantom' ? 0 : -32 }}
                                            className="h-full w-full bg-monarch-gold"
                                        />
                                    </div>
                                    <span className="text-[9px] font-bold tracking-widest uppercase text-white/30">Void Node</span>
                                </div>
                                <Shield className={`transition-transform duration-500 ${hovered === 'phantom' ? 'scale-110 text-monarch-gold' : 'text-white/20'}`} />
                            </div>
                        </div>
                    </motion.button>
                </div>

                {/* Footer Decals - Precision Engineered */}
                <div className="mt-24 flex justify-between items-end border-t border-white/5 pt-8">
                    <div className="flex gap-16">
                        <div>
                            <div className="text-[9px] font-bold text-white/20 tracking-[0.3em] uppercase mb-2">Build Manifest</div>
                            <div className="text-[11px] font-mono text-monarch-gold/60">B.1778.S-PRO</div>
                        </div>
                        <div>
                            <div className="text-[9px] font-bold text-white/20 tracking-[0.3em] uppercase mb-2">System Status</div>
                            <div className="flex items-center gap-2 text-[11px] text-white/40">
                                <div className="w-1 h-1 rounded-full bg-green-500 animate-pulse" />
                                Synchronized
                            </div>
                        </div>
                    </div>
                    <div className="text-right">
                        <div className="text-[9px] font-bold text-white/20 tracking-[0.3em] uppercase mb-2">Developed By</div>
                        <div className="text-sm font-light tracking-widest">MONARCH <span className="font-bold">DYNAMICS</span></div>
                    </div>
                </div>
            </div>
        </div>
    );
}

