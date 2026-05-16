import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    Activity, 
    Database, 
    Cpu, 
    Layers, 
    Shield, 
    ArrowUpRight,
    Zap,
    Circle,
    Monitor
} from 'lucide-react';

// Weighted spring physics for "Hardware" feel
const springConfig = { stiffness: 120, damping: 20, mass: 1 };

interface MetricProps {
    label: string;
    value: string | number;
    trend?: string;
    status?: 'stable' | 'warning' | 'critical';
    serial: string;
}

function MetricCard({ label, value, trend, status = 'stable', serial }: MetricProps) {
    return (
        <motion.div 
            whileHover={{ y: -2 }}
            transition={{ type: "spring", ...springConfig }}
            className="p-5 glass-card relative overflow-hidden flex flex-col gap-2 group"
        >
            {/* Technical Decal */}
            <div className="absolute top-0 left-0 w-8 h-[1px] bg-white/10" />
            <div className="absolute top-0 left-0 w-[1px] h-8 bg-white/10" />
            
            <div className="flex items-center justify-between relative z-10">
                <span className="technical-label">{label}</span>
                <span className="font-mono text-[8px] text-white/10 tracking-widest">{serial}</span>
            </div>
            
            <div className="flex items-baseline gap-3 relative z-10 mt-1">
                <span className="text-2xl font-extralight tracking-tighter text-white/90">{value}</span>
                {trend && (
                    <span className="text-[9px] font-mono text-purple-400/60 tracking-wider">
                        {trend}
                    </span>
                )}
            </div>

            {/* Status indicator - small pulsing dot */}
            <div className="absolute bottom-4 right-4 flex items-center gap-2">
                <motion.div 
                    animate={{ opacity: [0.4, 1, 0.4] }}
                    transition={{ duration: 2, repeat: Infinity }}
                    className={`w-1.5 h-1.5 rounded-full ${
                        status === 'stable' ? 'bg-emerald-500/50' : 
                        status === 'warning' ? 'bg-amber-500/50' : 'bg-red-500/50'
                    }`} 
                />
            </div>
        </motion.div>
    );
}

export function MonarchIntelligence() {
    const [stats, setStats] = useState({
        latency: '124ms',
        memory: '442.1MB',
        vectors: 1240500,
        uptime: '12:45:02'
    });

    useEffect(() => {
        const interval = setInterval(() => {
            setStats(prev => ({
                ...prev,
                latency: `${Math.floor(Math.random() * 40 + 120)}ms`,
                memory: `${(Math.random() * 100 + 420).toFixed(1)}MB`,
                vectors: prev.vectors + Math.floor(Math.random() * 5),
            }));
        }, 3000);
        return () => clearInterval(interval);
    }, []);

    return (
        <div className="flex flex-col h-full bg-[#020205] text-white/90 font-outfit p-10 overflow-hidden relative">
            {/* Ambient background glow */}
            <div className="absolute top-[-20%] right-[-10%] w-[600px] h-[600px] bg-purple-600/5 blur-[150px] rounded-full pointer-events-none" />
            <div className="absolute bottom-[-10%] left-[-5%] w-[400px] h-[400px] bg-gold-600/5 blur-[120px] rounded-full pointer-events-none" />

            {/* Header - Asymmetric with metadata */}
            <div className="flex items-end justify-between mb-16 relative z-10">
                <div className="max-w-2xl">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-[1px] bg-white/20" />
                        <span className="technical-label !text-white/20">System Command // Alpha</span>
                    </div>
                    <h1 className="text-4xl font-thin tracking-tighter mb-4 uppercase">
                        Monarch <span className="text-white/40">Intelligence</span>
                    </h1>
                    <div className="flex items-center gap-6 text-[10px] text-white/30 uppercase tracking-[0.25em]">
                        <span className="flex items-center gap-2">
                            <Activity className="w-3 h-3 text-emerald-500/40" /> 
                            Core Active
                        </span>
                        <span className="flex items-center gap-2">
                            <Database className="w-3 h-3 text-purple-500/40" /> 
                            Neural Sync: 99.8%
                        </span>
                        <span className="text-[9px] font-mono opacity-50">MNRCH-SYS-INTEL-88-A</span>
                    </div>
                </div>
                
                <div className="flex flex-col items-end gap-2">
                    <span className="technical-label">Location: 37.77°N 122.41°W</span>
                    <div className="px-4 py-2 glass-panel rounded-sm text-[10px] font-mono text-white/40">
                        BUILD_MANIFEST_V2.4.12
                    </div>
                </div>
            </div>

            {/* Grid Layout - 4 Columns for Metrics */}
            <div className="grid grid-cols-4 gap-6 mb-10 relative z-10">
                <MetricCard label="Inference Latency" value={stats.latency} trend="+2.4ms" serial="LAT-X1" />
                <MetricCard label="Active Memory" value={stats.memory} status="warning" serial="MEM-STACK" />
                <MetricCard label="Knowledge Fragments" value={stats.vectors.toLocaleString()} trend="Syncing..." serial="VEC-ID" />
                <MetricCard label="System Uptime" value={stats.uptime} serial="UP-TME" />
            </div>

            {/* Main Content Area - Asymmetrical split (2/3 and 1/3) */}
            <div className="flex-1 grid grid-cols-5 gap-8 min-h-0 relative z-10">
                
                {/* Main Visualization (Col Span 3) */}
                <div className="col-span-3 flex flex-col gap-6">
                    <motion.div 
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ type: "spring", ...springConfig, delay: 0.1 }}
                        className="flex-1 glass-panel rounded-sm p-8 relative overflow-hidden"
                    >
                        {/* Internal Decals */}
                        <div className="absolute top-4 left-4 flex gap-1">
                            <div className="w-1 h-1 bg-white/20" />
                            <div className="w-1 h-1 bg-white/10" />
                            <div className="w-1 h-1 bg-white/5" />
                        </div>
                        
                        <div className="relative z-10 flex flex-col h-full">
                            <div className="flex items-center justify-between mb-8">
                                <h3 className="technical-label !text-white/60 flex items-center gap-2">
                                    <Layers className="w-3 h-3" /> Neural Topology Mapping
                                </h3>
                                <div className="flex gap-4">
                                    <span className="text-[10px] font-mono text-white/20">X: 124.2</span>
                                    <span className="text-[10px] font-mono text-white/20">Y: 88.1</span>
                                    <span className="text-[10px] font-mono text-white/20">Z: 0.04</span>
                                </div>
                            </div>
                            
                            {/* Abstract Visualization Placeholder */}
                            <div className="flex-1 flex items-center justify-center relative">
                                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(157,80,187,0.03)_0%,transparent_70%)]" />
                                <div className="w-full h-full border border-dashed border-white/5 opacity-40 rounded-full animate-[spin_60s_linear_infinite]" />
                                <div className="absolute w-[60%] h-[60%] border border-dashed border-white/10 opacity-20 rounded-full animate-[spin_40s_linear_infinite_reverse]" />
                                <Monitor className="w-12 h-12 text-white/5" />
                                <div className="absolute bottom-0 w-full h-[1px] bg-gradient-to-r from-transparent via-white/5 to-transparent" />
                            </div>
                        </div>
                    </motion.div>

                    {/* Telemetry Log */}
                    <motion.div 
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ type: "spring", ...springConfig, delay: 0.2 }}
                        className="h-44 glass-panel rounded-sm p-6 overflow-hidden flex flex-col"
                    >
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="technical-label">Clickhouse Telemetry Stream</h3>
                            <div className="flex gap-2">
                                <div className="w-2 h-2 rounded-full bg-emerald-500/20" />
                                <div className="w-2 h-2 rounded-full bg-white/5" />
                            </div>
                        </div>
                        <div className="font-mono text-[9px] text-white/30 space-y-1.5 no-scrollbar overflow-y-auto uppercase tracking-wider">
                            <div className="flex gap-4">
                                <span className="text-white/10">[18:41:01]</span>
                                <span className="text-purple-400/40">INFO</span>
                                <span>Batch index commit successful (4.2k items)</span>
                            </div>
                            <div className="flex gap-4">
                                <span className="text-white/10">[18:41:05]</span>
                                <span className="text-amber-400/40">WARN</span>
                                <span>Context window approaching 80% threshold</span>
                            </div>
                            <div className="flex gap-4">
                                <span className="text-white/10">[18:41:08]</span>
                                <span className="text-purple-400/40">INFO</span>
                                <span>Cold-storage retrieval latency optimization applied</span>
                            </div>
                            <div className="flex gap-4">
                                <span className="text-white/10">[18:41:12]</span>
                                <span className="text-emerald-400/40">SYNC</span>
                                <span>Vector sync complete across 3 clusters</span>
                            </div>
                        </div>
                    </motion.div>
                </div>

                {/* Sidebar (Col Span 2) */}
                <div className="col-span-2 flex flex-col gap-6">
                    <motion.div 
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ type: "spring", ...springConfig, delay: 0.3 }}
                        className="p-8 glass-panel rounded-sm"
                    >
                        <h3 className="technical-label !text-white/60 mb-8 flex items-center justify-between">
                            Resource Allocation <Cpu className="w-3 h-3" />
                        </h3>
                        <div className="space-y-8">
                            {[
                                { label: 'Core Load', value: 42, color: 'bg-white/40' },
                                { label: 'Neural Matrix', value: 88, color: 'bg-purple-500/40' },
                                { label: 'Temporal Cache', value: 65, color: 'bg-amber-500/30' }
                            ].map(r => (
                                <div key={r.label} className="group">
                                    <div className="flex justify-between text-[10px] mb-3 text-white/40 uppercase tracking-[0.2em] group-hover:text-white/70 transition-colors">
                                        <span>{r.label}</span>
                                        <span className="font-mono">{r.value}%</span>
                                    </div>
                                    <div className="h-[1px] bg-white/5 relative">
                                        <motion.div 
                                            initial={{ width: 0 }}
                                            animate={{ width: `${r.value}%` }}
                                            transition={{ duration: 1.5, ease: "easeOut" }}
                                            className={`absolute inset-0 ${r.color}`} 
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </motion.div>

                    <motion.div 
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ type: "spring", ...springConfig, delay: 0.4 }}
                        className="flex-1 p-8 glass-panel rounded-sm flex flex-col"
                    >
                        <h3 className="technical-label !text-white/60 mb-6">Autonomous Workflows</h3>
                        <div className="flex-1 space-y-4">
                            {[
                                { task: 'Self-Optimization Trace #412', id: 'SOT-412' },
                                { task: 'Knowledge Pruning', id: 'KPR-01' },
                                { task: 'IDE Bridge Workspace Scan', id: 'IDE-B' },
                                { task: 'Vector DB Integrity Audit', id: 'VDB-A' }
                            ].map((task, i) => (
                                <div key={i} className="flex items-center justify-between p-4 bg-white/[0.01] hover:bg-white/[0.03] transition-all cursor-pointer group">
                                    <div className="flex flex-col gap-1">
                                        <span className="text-[11px] text-white/60 group-hover:text-white/90 transition-colors">{task.task}</span>
                                        <span className="text-[8px] font-mono text-white/10">{task.id}</span>
                                    </div>
                                    <ArrowUpRight className="w-3 h-3 text-white/10 group-hover:text-white/40 transition-colors" />
                                </div>
                            ))}
                        </div>
                    </motion.div>
                </div>
            </div>
        </div>
    );
}
