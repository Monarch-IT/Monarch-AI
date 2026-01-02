import React, { useState, useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { Terminal, Command, Cpu, Activity, Send, Mic, Zap, Layers, Network, ChevronRight, ChevronDown, Sparkles } from 'lucide-react';

interface UiNode {
    id: string;
    name: string;
    class_name: string;
    control_type: string;
    rect: [number, number, number, number] | null;
    children: UiNode[];
}

interface LogEntry {
    type: 'info' | 'error' | 'success' | 'system' | 'thought';
    message: string;
    time: string;
}

export const AgentMonitor: React.FC = () => {
    const [domTree, setDomTree] = useState<UiNode | null>(null);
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

    const scanDom = async () => {
        setIsScanning(true);
        addLog('system', 'Initiating Neural Interface Scan...');
        try {
            const tree: UiNode = await invoke('get_os_dom');
            setDomTree(tree);
            addLog('success', `Interface Locked. Target: ${tree.name || 'Unknown Root'}`);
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
        scanDom();

        const unlistens = [
            listen<any>('agent-action', (event) => {
                setThought(event.payload.thought);
                setStatus(`EXECUTING: ${event.payload.command?.toUpperCase() || 'PROCESSING'}`);
                if (event.payload.thought) addLog('thought', event.payload.thought);
            }),
            listen<UiNode>('dom-update', (event) => {
                setDomTree(event.payload);
                addLog('system', "Visual Cortex Updated");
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
            {/* Cosmic Background */}
            <div className="absolute top-[-20%] right-[-10%] w-[800px] h-[800px] bg-purple-900/10 rounded-full blur-[120px] pointer-events-none animate-pulse-slow" />
            <div className="absolute bottom-[-20%] left-[-10%] w-[600px] h-[600px] bg-blue-900/10 rounded-full blur-[100px] pointer-events-none animate-pulse-slow delay-1000" />
            <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.03] pointer-events-none" />

            <div className="h-full grid grid-rows-[auto_1fr_auto] gap-0 relative z-10 backdrop-blur-sm flex flex-col">

                {/* Header */}
                <header className="px-6 py-4 flex justify-between items-center border-b border-white/[0.06] bg-[#0A0A0A]/80 backdrop-blur-md">
                    <div className="flex items-center gap-4">
                        <div className="relative group cursor-pointer">
                            <div className="absolute inset-0 bg-purple-500 blur-lg opacity-20 group-hover:opacity-40 transition-opacity duration-500" />
                            <div className="w-10 h-10 bg-[#15151A] rounded-xl border border-white/10 flex items-center justify-center relative z-10 shadow-xl group-hover:scale-105 transition-transform duration-300">
                                <Sparkles className="w-5 h-5 text-purple-400" />
                            </div>
                        </div>
                        <div>
                            <h1 className="text-xl font-bold tracking-tight flex items-center gap-2">
                                <span className="bg-clip-text text-transparent bg-gradient-to-r from-purple-200 via-purple-400 to-indigo-400">MONARCH AGENT</span>
                                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20 tracking-wider">V2.0</span>
                            </h1>
                            <div className={`text-[10px] flex items-center gap-2 font-semibold tracking-wider uppercase mt-0.5 ${getStatusColor()}`}>
                                <Activity className="w-3 h-3" />
                                {status}
                            </div>
                        </div>
                    </div>

                    <div className="hidden md:flex gap-8 items-center">
                        <StatItem label="NEURAL LOAD" value="12%" icon={<Cpu className="w-3 h-3" />} color="indigo" />
                        <StatItem label="MEMORY" value="342 MB" icon={<Layers className="w-3 h-3" />} color="purple" />
                        <StatItem label="LATENCY" value="24ms" icon={<Network className="w-3 h-3" />} color="emerald" />
                    </div>

                    <button onClick={scanDom} disabled={isScanning}
                        className={`p-2.5 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] hover:border-purple-500/30 transition-all group ${isScanning ? 'animate-spin' : ''}`}>
                        <Zap className={`w-4 h-4 ${isScanning ? 'text-yellow-400' : 'text-gray-400 group-hover:text-purple-400'}`} />
                    </button>
                </header>

                {/* Main Content */}
                <main className="flex-1 grid grid-cols-12 gap-0 overflow-hidden divide-x divide-white/[0.06]">

                    {/* Visualizer Panel */}
                    <section className="col-span-8 flex flex-col relative bg-[#070709]/50">
                        {thought && (
                            <div className="absolute top-6 left-6 right-6 z-20 pointer-events-none">
                                <div className="bg-[#121212]/90 backdrop-blur-xl border-l-2 border-purple-500 p-4 rounded-r-xl shadow-2xl shadow-purple-900/10 transform transition-all animate-in slide-in-from-top-2">
                                    <div className="flex items-center gap-2 mb-1.5">
                                        <div className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse" />
                                        <span className="text-[10px] font-bold text-purple-400 uppercase tracking-widest">Reasoning</span>
                                    </div>
                                    <p className="text-sm text-gray-200 leading-relaxed font-light tracking-wide">{thought}</p>
                                </div>
                            </div>
                        )}

                        <div className="flex-1 overflow-auto p-6 custom-scrollbar">
                            <div className="mb-6 flex items-center justify-between">
                                <span className="text-xs font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
                                    <Layers className="w-3 h-3" /> Visual Interface Layer
                                </span>
                                <span className="px-2 py-0.5 rounded text-[9px] bg-white/5 text-gray-400 font-mono">{domTree ? 'LIVE_FEED' : 'OFFLINE'}</span>
                            </div>

                            {domTree ? (
                                <div className="space-y-1 pl-1">
                                    <DomNode node={domTree} depth={0} />
                                </div>
                            ) : (
                                <div className="h-full flex flex-col items-center justify-center text-gray-700 gap-4 opacity-70">
                                    <div className="w-12 h-12 rounded-full border-2 border-purple-900/30 border-t-purple-500 animate-spin" />
                                    <p className="text-xs tracking-[0.2em] uppercase text-gray-600">Awaiting Signal</p>
                                </div>
                            )}
                        </div>
                    </section>

                    {/* Logs Panel */}
                    <section className="col-span-4 flex flex-col bg-[#0A0A0C]/80">
                        <div className="p-3 border-b border-white/[0.06] flex items-center justify-between bg-black/20">
                            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
                                <Terminal className="w-3 h-3" /> Operations Log
                            </span>
                        </div>

                        <div className="flex-1 overflow-y-auto p-4 space-y-4 font-mono text-[11px] custom-scrollbar">
                            {logs.map((log, i) => (
                                <div key={i} className="flex gap-3 group animate-in fade-in slide-in-from-left-2 duration-300">
                                    <span className="text-gray-700 shrink-0 select-none font-medium">{log.time}</span>
                                    <div className="flex-1 break-words leading-relaxed">
                                        <span className={`
                                            ${log.type === 'error' ? 'text-red-400 drop-shadow-[0_0_8px_rgba(248,113,113,0.3)]' : ''}
                                            ${log.type === 'success' ? 'text-emerald-400 drop-shadow-[0_0_8px_rgba(52,211,153,0.3)]' : ''}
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
                <footer className="px-6 py-2 bg-[#050505] border-t border-white/[0.06] backdrop-blur-xl relative z-50 mb-1">
                    <form onSubmit={handleCommandSubmit} className="relative w-full max-w-5xl mx-auto flex gap-4 items-end">
                        <div className="flex-1 relative group">
                            <div className="absolute -inset-0.5 bg-gradient-to-r from-purple-600 to-blue-600 rounded-2xl opacity-20 group-hover:opacity-40 transition duration-500 blur"></div>
                            <div className="relative flex items-center bg-[#0F0F12] border border-white/10 rounded-2xl overflow-hidden shadow-2xl transition-all focus-within:border-purple-500/50 focus-within:bg-[#15151A]">
                                <div className="pl-5 pr-4 text-gray-400 group-focus-within:text-purple-400 transition-colors">
                                    <Command className="w-5 h-5" />
                                </div>
                                <input
                                    type="text"
                                    value={inputCmd}
                                    onChange={(e) => setInputCmd(e.target.value)}
                                    placeholder="Command the Agent (e.g., 'Open Chrome', 'Work Mode')..."
                                    className="flex-1 bg-transparent border-none text-base text-white px-2 py-4 focus:ring-0 placeholder:text-gray-600 font-light tracking-wide h-14"
                                />
                                <div className="pr-2 flex gap-1">
                                    <button type="button" className="p-3 hover:bg-white/5 rounded-xl text-gray-500 hover:text-white transition-colors">
                                        <Mic className="w-5 h-5" />
                                    </button>
                                </div>
                            </div>
                        </div>
                        <button type="submit" disabled={!inputCmd.trim() || isProcessing}
                            className="h-14 w-14 flex items-center justify-center bg-purple-600 hover:bg-purple-500 hover:scale-105 active:scale-95 rounded-2xl text-white disabled:opacity-30 disabled:hover:bg-purple-600 transition-all shadow-lg shadow-purple-900/20">
                            <Send className="w-6 h-6 ml-0.5" />
                        </button>
                    </form>
                </footer>
            </div>
        </div>
    );
};

// --- SUBCOMPONENTS ---

const StatItem: React.FC<{ label: string, value: string, icon: React.ReactNode, color: string }> = ({ label, value, icon, color }) => (
    <div className="flex flex-col items-start min-w-[80px]">
        <span className={`text-[9px] font-bold text-gray-500 uppercase mb-1 flex items-center gap-1.5 tracking-wider`}>
            <span className={`text-${color}-400`}>{icon}</span> {label}
        </span>
        <span className="text-xs font-semibold text-gray-200 font-mono tracking-tight">{value}</span>
    </div>
);

const DomNode: React.FC<{ node: UiNode, depth: number }> = ({ node, depth }) => {
    const [isOpen, setIsOpen] = useState(depth < 1); // Only open root by default
    const hasChildren = node.children.length > 0;

    // Enhanced process visualization
    let typeClass = "text-gray-500";
    let icon = <Layers className="w-3 h-3" />;

    if (node.control_type.includes("Button")) { typeClass = "text-yellow-400"; icon = <Zap className="w-3 h-3" />; }
    if (node.control_type.includes("Window")) { typeClass = "text-purple-400"; icon = <Command className="w-3 h-3" />; }
    if (node.control_type.includes("Pane")) { typeClass = "text-blue-400"; icon = <Layers className="w-3 h-3" />; }

    return (
        <div className="relative group/node select-none transition-all">
            {depth > 0 && <div className="absolute left-[9px] top-0 bottom-0 w-px bg-white/[0.04] group-hover/node:bg-white/[0.1]" style={{ left: '-11px' }} />}

            <div
                onClick={() => hasChildren && setIsOpen(!isOpen)}
                style={{ paddingLeft: `${depth * 16}px` }}
                className={`
                    relative flex items-center gap-3 py-2 px-3 rounded-lg cursor-pointer transition-all border border-transparent
                    ${depth === 0 ? 'bg-purple-500/10 border-purple-500/20 mb-3 p-4' : 'hover:bg-white/[0.04] hover:border-white/[0.05]'}
                `}
            >
                <div className={`w-4 flex justify-center text-[10px] ${hasChildren ? 'text-gray-400' : 'text-gray-700'}`}>
                    {hasChildren ? (isOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />) : <div className="w-1 h-1 rounded-full bg-gray-700" />}
                </div>

                <div className={`${typeClass} opacity-80`}>{icon}</div>

                <div className="flex flex-col">
                    <span className="text-[13px] text-gray-200 truncate max-w-[300px] font-medium tracking-wide">
                        {node.name || node.class_name || "Unnamed Element"}
                    </span>
                    {depth === 0 && <span className="text-[9px] text-gray-500 uppercase tracking-widest mt-0.5">Application Root</span>}
                </div>

                {node.id && <span className="ml-auto text-[9px] text-gray-600 font-mono opacity-0 group-hover/node:opacity-100 transition-opacity bg-black/40 px-1.5 py-0.5 rounded">ID: {node.id.substring(0, 4)}...</span>}
            </div>

            {isOpen && hasChildren && (
                <div className="border-l border-white/[0.04] ml-[21px] pl-1 relative">
                    {node.children.map((child, i) => (
                        <div key={child.id + i} className="relative">
                            <DomNode node={child} depth={depth + 1} />
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};
