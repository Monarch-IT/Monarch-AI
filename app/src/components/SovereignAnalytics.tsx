import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, Zap, Database, Cpu, Globe, BarChart3, Clock, Lock } from 'lucide-react';
import './SovereignAnalytics.css';

interface SovereignAnalyticsProps {
    onBack: () => void;
}

export function SovereignAnalytics({ onBack }: SovereignAnalyticsProps) {
    const [telemetry, setTelemetry] = useState({
        ingestion: 1248902,
        throughput: 84.2,
        latency: 1.1,
        stability: 99.998,
        activeNodes: 12,
        neuralLoad: 75.4
    });

    // Simulated real-time jitter for that "live" feel
    useEffect(() => {
        const interval = setInterval(() => {
            setTelemetry(prev => ({
                ...prev,
                ingestion: prev.ingestion + Math.floor(Math.random() * 800),
                throughput: Math.min(100, Math.max(0, prev.throughput + (Math.random() - 0.5) * 1.5)),
                latency: Math.max(0.75, prev.latency + (Math.random() - 0.5) * 0.08),
                stability: 99.998 + (Math.random() - 0.5) * 0.002,
                neuralLoad: Math.min(100, Math.max(0, prev.neuralLoad + (Math.random() - 0.5) * 2.5))
            }));
        }, 120); // Faster jitter for high-fidelity feel
        return () => clearInterval(interval);
    }, []);

    // Spring physics configuration for weighted feel
    const physicalHover = { scale: 1.01, y: -2 };
    const springTransition = { type: "spring", stiffness: 400, damping: 25 };

    return (
        <div className="sovereign-viewport">
            {/* Ambient Background Layer */}
            <div className="sovereign-ambient-mesh" />
            <div className="sovereign-grain-texture" />
            <div className="sovereign-scanlines" />
            <div className="sovereign-vignette" />

            {/* Header / HUD Top Bar */}
            <header className="sovereign-header">
                <div className="sovereign-header-left">
                    <motion.button 
                        onClick={onBack} 
                        className="sovereign-back-btn"
                        whileHover={{ scale: 1.05, x: -2 }}
                        whileTap={{ scale: 0.95 }}
                        transition={springTransition}
                    >
                        <Shield className="w-4 h-4 text-gold" />
                        <span className="label-caps">RETURN_TO_CORE</span>
                    </motion.button>
                    <div className="header-metadata">
                        <span className="metadata-tag">MNRCH-SYS-INTEL-88-A</span>
                        <span className="metadata-separator">//</span>
                        <span className="metadata-tag">BUILD_V2.1.0_STABLE</span>
                    </div>
                </div>
                <div className="sovereign-header-center">
                    <h1 className="sovereign-title">Sovereign Core</h1>
                </div>
                <div className="sovereign-header-right">
                    <div className="system-clock">
                        <Clock className="w-3 h-3 opacity-40" />
                        <span className="data-mono">{new Date().toLocaleTimeString()} UTC</span>
                    </div>
                    <div className="location-tag">
                        <Globe className="w-3 h-3 opacity-40" />
                        <span className="data-mono">52.41°N 4.89°E</span>
                    </div>
                </div>
            </header>

            <main className="sovereign-grid">
                {/* Left Column: Stream Telemetry */}
                <section className="sovereign-col col-left">
                    <motion.div 
                        className="sovereign-card glass-panel"
                        whileHover={physicalHover}
                        transition={springTransition}
                    >
                        <div className="card-header">
                            <div className="flex items-center gap-3">
                                <Database className="w-4 h-4 text-gold" />
                                <h3 className="label-caps">TELEMETRY_STREAM</h3>
                            </div>
                            <span className="metadata-tag opacity-20">SVRGN-DAT-01</span>
                        </div>
                        <div className="card-content">
                            <div className="metric-group">
                                <span className="metric-label">INGESTION_RATE</span>
                                <div className="metric-value-container">
                                    <span className="metric-value font-mono">{(telemetry.ingestion / 1000000).toFixed(3)}M</span>
                                    <span className="metric-unit">row/s</span>
                                </div>
                                <div className="mini-graph">
                                    {/* Abstract physics-based bars */}
                                    {[...Array(16)].map((_, i) => (
                                        <motion.div 
                                            key={i}
                                            className="graph-bar"
                                            animate={{ height: `${15 + Math.random() * 75}%` }}
                                            transition={{ type: "spring", stiffness: 120, damping: 10 }}
                                        />
                                    ))}
                                </div>
                            </div>

                            <div className="metric-group mt-8">
                                <div className="flex justify-between items-baseline">
                                    <span className="metric-label">STORAGE_THROUGHPUT</span>
                                    <span className="data-mono text-[8px] opacity-30">LOAD_INDEX: {(telemetry.throughput / 100).toFixed(2)}</span>
                                </div>
                                <div className="metric-value-container">
                                    <span className="metric-value font-mono">{telemetry.throughput.toFixed(2)}</span>
                                    <span className="metric-unit">GB/s</span>
                                </div>
                                <div className="progress-track">
                                    <motion.div 
                                        className="progress-fill gold-glow"
                                        animate={{ width: `${telemetry.throughput}%` }}
                                        transition={{ type: "spring", stiffness: 30, damping: 8 }}
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="card-footer-metadata">
                            <span className="opacity-40">SHARD_ID: 0x4f2a // ACTIVE</span>
                            <span className="opacity-40">X-REF: [881.A]</span>
                        </div>
                    </motion.div>

                    <motion.div 
                        className="sovereign-card glass-panel mt-6"
                        whileHover={physicalHover}
                        transition={springTransition}
                    >
                        <div className="card-header">
                            <Lock className="w-4 h-4 text-gold" />
                            <h3 className="label-caps">ENCRYPTION_LAYER</h3>
                        </div>
                        <div className="encryption-status">
                            <div className="status-bit active" />
                            <span className="data-mono tracking-widest">AES-4096-QUANTUM</span>
                        </div>
                    </motion.div>
                </section>

                {/* Center Column: Global Observability */}
                <section className="sovereign-col col-center">
                    <motion.div 
                        className="sovereign-hero-card glass-panel-heavy"
                        whileHover={{ scale: 1.005, y: -1 }}
                        transition={springTransition}
                    >
                        <div className="hero-header">
                            <h2 className="editorial-title">Observatory HUD</h2>
                            <div className="hero-metadata">
                                <span className="label-caps opacity-40">SYSTEM_STABILITY</span>
                                <span className="data-mono text-gold">{telemetry.stability.toFixed(3)}%</span>
                            </div>
                        </div>
                        
                        <div className="visual-observatory">
                            {/* Abstract SVG Data Viz */}
                            <svg viewBox="0 0 800 400" className="observatory-svg">
                                <defs>
                                    <linearGradient id="gold-grad" x1="0" y1="0" x2="1" y2="0">
                                        <stop offset="0%" stopColor="transparent" />
                                        <stop offset="50%" stopColor="#D4AF37" />
                                        <stop offset="100%" stopColor="transparent" />
                                    </linearGradient>
                                </defs>
                                <motion.path 
                                    d="M 0 200 Q 200 100 400 200 T 800 200"
                                    fill="none"
                                    stroke="url(#gold-grad)"
                                    strokeWidth="2"
                                    initial={{ pathLength: 0, opacity: 0.2 }}
                                    animate={{ 
                                        pathLength: [0, 1, 1],
                                        opacity: [0.2, 1, 0.2]
                                    }}
                                    transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                                />
                                {/* Data points with jittering Y values */}
                                {[...Array(5)].map((_, i) => (
                                    <motion.circle 
                                        key={i} 
                                        cx={150 + i * 120} 
                                        r="3" 
                                        fill="#D4AF37" 
                                        className="pulse-point"
                                        animate={{ cy: 200 + Math.sin(i + (telemetry.ingestion % 10)) * 50 }}
                                        transition={{ type: "spring", stiffness: 50, damping: 20 }}
                                    />
                                ))}
                            </svg>
                            <div className="chart-label-overlay">
                                <div className="label-with-line">
                                    <span className="label-caps">LATENCY_DYNAMICS</span>
                                    <div className="label-line" />
                                    <span className="data-mono text-gold">{telemetry.latency.toFixed(2)}NS</span>
                                </div>
                            </div>
                            <div className="observatory-annotations">
                                <div className="annotation-tag top-left">OBS_RNG: {(telemetry.ingestion / 1000).toFixed(1)}k</div>
                                <div className="annotation-tag bottom-right">SEC_AUTH: VERIFIED</div>
                            </div>
                        </div>

                        <div className="hero-footer">
                            <div className="data-grid">
                                <div className="data-item">
                                    <span className="label-caps">COMPUTE_STATUS</span>
                                    <span className="data-mono">OPTIMIZED</span>
                                </div>
                                <div className="data-item">
                                    <span className="label-caps">NODES</span>
                                    <span className="data-mono">{telemetry.activeNodes}</span>
                                </div>
                                <div className="data-item">
                                    <span className="label-caps">THREAT_LEVEL</span>
                                    <span className="data-mono">MINIMAL</span>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </section>

                {/* Right Column: Node Monitoring */}
                <section className="sovereign-col col-right">
                    <motion.div 
                        className="sovereign-card glass-panel"
                        whileHover={physicalHover}
                        transition={springTransition}
                    >
                        <div className="card-header">
                            <Zap className="w-4 h-4 text-gold" />
                            <h3 className="label-caps">NEURAL_LOAD</h3>
                        </div>
                        <div className="circular-load">
                            {/* SVG circle loader */}
                            <svg viewBox="0 0 100 100" className="load-svg">
                                <circle cx="50" cy="50" r="45" className="load-bg" />
                                <motion.circle 
                                    cx="50" cy="50" r="45" 
                                    className="load-fill"
                                    animate={{ pathLength: telemetry.neuralLoad / 100 }}
                                    transition={{ type: "spring", stiffness: 40, damping: 10 }}
                                />
                            </svg>
                            <div className="load-text">
                                <span className="font-mono text-2xl">{telemetry.neuralLoad.toFixed(1)}</span>
                                <span className="label-caps opacity-40">%</span>
                            </div>
                        </div>
                    </motion.div>

                    <motion.div 
                        className="node-list glass-panel mt-6"
                        whileHover={physicalHover}
                        transition={springTransition}
                    >
                        <h3 className="label-caps p-4 bg-white/5">REGIONAL_DISTRIBUTION</h3>
                        <div className="node-items">
                            <div className="node-item">
                                <span className="data-mono">EU-WEST-01</span>
                                <span className="status-bit green" />
                            </div>
                            <div className="node-item">
                                <span className="data-mono">US-EAST-04</span>
                                <span className="status-bit green" />
                            </div>
                            <div className="node-item">
                                <span className="data-mono">ASIA-NORTH-02</span>
                                <span className="status-bit yellow" />
                            </div>
                        </div>
                    </motion.div>
                </section>
            </main>

            <footer className="sovereign-footer-status">
                <div className="protocol-badge">
                    <Cpu className="w-3 h-3" />
                    <span className="label-caps">MNRCH_PROTOCOL_V4</span>
                </div>
                <div className="stability-meter">
                    <span className="label-caps">CORE_STABILITY</span>
                    <div className="meter-dots">
                        {[...Array(10)].map((_, i) => (
                            <motion.div 
                                key={i} 
                                className={`dot ${i < 9 ? 'active' : 'flicker'}`} 
                                animate={i === 9 ? { opacity: [0.2, 1, 0.2] } : {}}
                                transition={i === 9 ? { duration: 0.8 + Math.random(), repeat: Infinity } : {}}
                            />
                        ))}
                    </div>
                </div>
            </footer>
        </div>
    );
}
