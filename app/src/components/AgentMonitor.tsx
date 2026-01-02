import React, { useState, useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { Terminal, Command, Cpu, Activity, Send, Mic, Zap, Layers, Network, ChevronRight, ChevronDown, Sparkles, Box, CircuitBoard } from 'lucide-react';

interface ProcessNode {
    pid: number;
    name: string;
    cpu_usage: number;
    memory_usage: number;
    parent_pid: number;
    children: ProcessNode[];
}

interface SystemSnapshot {
    processes: ProcessNode[];
    timestamp: number;
}

interface LogEntry {
    type: 'info' | 'error' | 'success' | 'system' | 'thought';
    message: string;
    time: string;
}

export const AgentMonitor: React.FC = () => {
    const [systemState, setSystemState] = useState<SystemSnapshot | null>(null);
    const [status, setStatus] = useState("SYSTEM READY");
    const [logs, setLogs] = useState<LogEntry[]>([]);
    const [isScanning, setIsScanning] = useState(false);
    const [thought, setThought] = useState<string | null>(null);
    const [inputCmd, setInputCmd] = useState("");
    const [isProcessing, setIsProcessing] = useState(false);

    const logsEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [logs]);

    const addLog = (type: LogEntry['type'], message: string) => {
        setLogs(prev => [...prev.slice(-40), {
            type,
            message,
            time: new Date().toLocaleTimeString('en-US', { hour12: false })
        }]);
    };

    const scanSystem = async () => {
        setIsScanning(true);
        try {
            const snapshot: SystemSnapshot = await invoke('get_process_dom');
            // Transform flat list to tree if needed, but backend sends flat list of simplified nodes in this first iteration.
            // Wait, backend sends ProcessNode which has 'children'. The backend logic in process_dom.rs constructed a flat list for now.
            // Let's assume flat list and render it virtualized or just list for now.
            // Actually, for "Process Tree", we prefer a tree. But building it in frontend is expensive.
            // Let's just list active processes sorted by memory for now.
            setSystemState(snapshot);
            if (!systemState) addLog('success', `System Interface Linked. Processes: ${snapshot.processes.length}`);
        } catch (e) {
            addLog('error', `Scan Failed: ${e}`);
        } finally {
            setIsScanning(false);
        }
    };

    const handleCommandSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!inputCmd.trim() || isProcessing) return;

        const cmd = inputCmd;
        setInputCmd("");
        setIsProcessing(true);
        addLog('info', `USER: ${cmd}`);

        try {
            await invoke('chat_with_ai', { message: cmd, initialContext: "[FROM AGENT CONSOLE]" });
        } catch (error) {
            addLog('error', `Execution Error: ${error}`);
        } finally {
            setIsProcessing(false);
        }
    };

    useEffect(() => {
        scanSystem();
        // Polling for real-time updates (every 2s)
        const interval = setInterval(scanSystem, 2000);

        const unlistens = [
            listen<any>('agent-action', (event) => {
                setThought(event.payload.thought);
                setStatus(`EXECUTING: ${event.payload.command?.toUpperCase() || 'PROCESSING'}`);
                if (event.payload.thought) addLog('thought', event.payload.thought);
            }),
            listen<{ type: string, message: string }>('agent-log', (event) => {
                let logType: LogEntry['type'] = 'info';
                if (event.payload.type === 'error') logType = 'error';
                if (event.payload.type === 'success') logType = 'success';
                addLog(logType, event.payload.message);
            }),
            listen<any>('agent-status', (event) => {
                if (event.payload.status === "idle") {
                    setThought(null);
                    setStatus("AWAITING INSTRUCTION");
                    addLog('system', "Cycle Complete.");
                }
            })
        ];

        return () => {
            clearInterval(interval);
            unlistens.forEach(u => u.then(fn => fn()));
        };
    }, []);

    const getStatusColor = () => {
        if (status.includes("SUCCESS") || status.includes("READY")) return "text-emerald-400";
        if (status.includes("ERROR")) return "text-red-500";
        if (status.includes("AWAITING")) return "text-purple-400";
        return "text-amber-400 animate-pulse";
    };

    return (
        <div className="h-screen w-full bg-[#050505] text-white font-sans overflow-hidden relative selection:bg-purple-500/30">
            {/* Improved Background */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-purple-900/10 via-[#050505] to-[#050505]" />
            <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.03] pointer-events-none" />

            <div className="h-full grid grid-rows-[auto_1fr_auto] gap-0 relative z-10 backdrop-blur-sm flex flex-col">

                {/* Header */}
                <header className="px-6 py-4 flex justify-between items-center border-b border-white/[0.06] bg-[#0A0A0A]/80 backdrop-blur-md">
                    <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-gradient-to-br from-purple-500/10 to-blue-500/10 rounded-xl border border-white/10 flex items-center justify-center relative shadow-xl hover:scale-105 transition-transform">
                            <CircuitBoard className="w-5 h-5 text-purple-400" />
                        </div>
                        <div>
                            <h1 className="text-xl font-bold tracking-tight flex items-center gap-2 font-outfit">
                                <span className="bg-clip-text text-transparent bg-gradient-to-r from-purple-200 via-purple-400 to-indigo-400">MONARCH KERNEL</span>
                                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20 tracking-wider">V2.1</span>
                            </h1>
                            <div className={`text-[10px] flex items-center gap-2 font-semibold tracking-wider uppercase mt-0.5 ${getStatusColor()}`}>
                                <Activity className="w-3 h-3" />
                                {status}
                            </div>
                        </div>
                    </div>

                    <div className="hidden md:flex gap-8 items-center bg-black/20 px-4 py-2 rounded-lg border border-white/5">
                        <StatItem label="CPU THREADS" value={systemState ? `${systemState.processes.length}` : "--"} icon={<Cpu className="w-3 h-3" />} color="indigo" />
                        <StatItem label="MEMORY" value={systemState ? `${Math.round(systemState.processes.reduce((acc, p) => acc + p.memory_usage, 0) / 1024 / 1024)} MB` : "--"} icon={<Layers className="w-3 h-3" />} color="purple" />
                        <StatItem label="UPTIME" value="00:00:24" icon={<Network className="w-3 h-3" />} color="emerald" />
                    </div>
                </header>

                {/* Main Content */}
                <main className="flex-1 grid grid-cols-12 gap-0 overflow-hidden divide-x divide-white/[0.06]">

                    {/* Process Visualizer */}
                    <section className="col-span-8 flex flex-col relative bg-[#070709]/50">
                        {thought && (
                            <div className="absolute top-6 left-6 right-6 z-20 pointer-events-none">
                                <div className="bg-[#121212]/90 backdrop-blur-xl border-l-2 border-purple-500 p-4 rounded-r-xl shadow-2xl shadow-purple-900/10 transform transition-all animate-in slide-in-from-top-2">
                                    <div className="flex items-center gap-2 mb-1.5">
                                        <Sparkles className="w-3 h-3 text-purple-400 animate-pulse" />
                                        <span className="text-[10px] font-bold text-purple-400 uppercase tracking-widest">Reasoning Engine</span>
                                    </div>
                                    <p className="text-sm text-gray-200 leading-relaxed font-light tracking-wide">{thought}</p>
                                </div>
                            </div>
                        )}

                        <div className="flex-1 overflow-auto p-6 custom-scrollbar">
                            <div className="mb-4 flex items-center justify-between">
                                <span className="text-xs font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
                                    <Box className="w-3 h-3" /> System Process Tree
                                </span>
                                <span className="px-2 py-0.5 rounded text-[9px] bg-white/5 text-gray-400 font-mono animate-pulse">{isScanning ? 'SCANNING...' : 'LIVE'}</span>
                            </div>

                            <div className="space-y-0.5">
                                {systemState ? (
                                    systemState.processes.slice(0, 50).map((proc, i) => (
                                        <ProcessRow key={proc.pid + "_" + i} process={proc} />
                                    ))
                                ) : (
                                    <div className="h-40 flex items-center justify-center text-gray-600">Initializing Kernel Link...</div>
                                )}
                                {systemState && systemState.processes.length > 50 && (
                                    <div className="text-center py-2 text-xs text-gray-600 italic">
                                        + {systemState.processes.length - 50} background processes hidden
                                    </div>
                                )}
                            </div>
                        </div>
                    </section>

                    {/* Logs Panel */}
                    <section className="col-span-4 flex flex-col bg-[#0A0A0C]/80">
                        <div className="p-3 border-b border-white/[0.06] flex items-center justify-between bg-black/20">
                            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
                                <Terminal className="w-3 h-3" /> Kernel Logs
                            </span>
                        </div>
                        <div className="flex-1 overflow-y-auto p-4 space-y-3 font-mono text-[11px] custom-scrollbar">
                            {logs.map((log, i) => (
                                <div key={i} className="flex gap-3 group animate-in fade-in slide-in-from-left-2 duration-300">
                                    <span className="text-gray-600 shrink-0 select-none opacity-50">{log.time}</span>
                                    <div className="flex-1 break-words">
                                        <span className={`
                                            ${log.type === 'error' ? 'text-red-400' : ''}
                                            ${log.type === 'success' ? 'text-emerald-400' : ''}
                                            ${log.type === 'thought' ? 'text-purple-300 italic opacity-80' : ''}
                                            ${log.type === 'system' ? 'text-blue-400' : ''}
                                            ${log.type === 'info' ? 'text-gray-300' : ''}
                                        `}>
                                            {log.message}
                                        </span>
                                    </div>
                                </div>
                            ))}
                            <div ref={logsEndRef} />
                        </div>
                    </section>
                </main>

                {/* Footer Command Input */}
                <footer className="px-6 py-3 bg-[#050505] border-t border-white/[0.06] backdrop-blur-xl relative z-50">
                    <form onSubmit={handleCommandSubmit} className="relative w-full max-w-5xl mx-auto flex gap-4">
                        <div className="flex-1 relative group bg-[#0F0F12] border border-white/10 rounded-xl flex items-center shadow-lg focus-within:border-purple-500/50 transition-all">
                            <div className="pl-4 text-gray-500">
                                <Command className="w-4 h-4" />
                            </div>
                            <input
                                type="text"
                                value={inputCmd}
                                onChange={(e) => setInputCmd(e.target.value)}
                                placeholder="Execute System Command..."
                                className="flex-1 bg-transparent border-none text-sm text-white px-3 py-3 focus:ring-0 placeholder:text-gray-600 font-light tracking-wide"
                            />
                        </div>
                        <button type="submit" disabled={!inputCmd.trim() || isProcessing}
                            className="px-6 bg-purple-600 hover:bg-purple-500 rounded-xl text-white disabled:opacity-30 transition-all shadow-lg shadow-purple-900/20 text-sm font-medium">
                            EXECUTE
                        </button>
                    </form>
                </footer>
            </div>
        </div>
    );
};

const ProcessRow: React.FC<{ process: ProcessNode }> = ({ process }) => (
    <div className="flex items-center gap-3 px-3 py-1.5 hover:bg-white/[0.04] rounded border border-transparent hover:border-white/[0.05] transition-colors group cursor-default">
        <Box className="w-3 h-3 text-blue-400/70" />
        <div className="flex-1 flex justify-between items-center">
            <span className="text-[13px] text-gray-300 font-medium tracking-wide truncate max-w-[200px]">{process.name}</span>
            <div className="flex items-center gap-4 text-[10px] text-gray-600 font-mono">
                <span className="w-16 text-right">{process.pid}</span>
                <span className="w-20 text-right group-hover:text-purple-400 transition-colors">
                    {(process.memory_usage / 1024 / 1024).toFixed(1)} MB
                </span>
            </div>
        </div>
    </div>
);

const StatItem: React.FC<{ label: string, value: string, icon: React.ReactNode, color: string }> = ({ label, value, icon, color }) => (
    <div className="flex flex-col items-start min-w-[80px]">
        <span className={`text-[9px] font-bold text-gray-500 uppercase mb-0.5 flex items-center gap-1.5 tracking-wider`}>
            {icon} {label}
        </span>
        <span className="text-xs font-semibold text-gray-200 font-mono tracking-tight">{value}</span>
    </div>
);

