import React, { useState, useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { Terminal, Activity, Zap, Layers, ChevronRight, ChevronDown, Sparkles, Box, Trash2 } from 'lucide-react';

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

const ProcessNodeItem: React.FC<{ node: ProcessNode, depth: number }> = ({ node, depth }) => {
    const [isOpen, setIsOpen] = useState(depth < 1);
    const [isHovered, setIsHovered] = useState(false);
    const hasChildren = node.children && node.children.length > 0;

    const handleAction = async (action: string, e: React.MouseEvent) => {
        e.stopPropagation();
        try {
            const res = await invoke(action, { pid: node.pid });
            console.log(res);
        } catch (err) {
            console.error(err);
        }
    };

    if (depth > 50) return null; // Safety against infinite recursion

    return (
        <div className="select-none" onMouseEnter={() => setIsHovered(true)} onMouseLeave={() => setIsHovered(false)}>
            <div
                className={`flex items-center gap-2 py-1.5 px-3 hover:bg-white/5 rounded-lg cursor-pointer transition-colors group ${isOpen ? 'bg-white/[0.02]' : ''}`}
                onClick={() => hasChildren && setIsOpen(!isOpen)}
                style={{ marginLeft: `${depth * 16}px` }}
            >
                {hasChildren ? (
                    isOpen ? <ChevronDown className="w-3 h-3 text-purple-400" /> : <ChevronRight className="w-3 h-3 text-gray-500" />
                ) : (
                    <Box className="w-3 h-3 text-blue-400/50" />
                )}

                <div className="flex-1 flex items-center justify-between overflow-hidden">
                    <div className="flex items-center gap-3 min-w-0">
                        <span className="text-[13px] text-gray-200 font-medium truncate max-w-[300px]">{node.name}</span>
                        {node.pid > 0 && <span className="text-[9px] text-gray-500 font-mono">[{node.pid}]</span>}
                    </div>

                    <div className="flex items-center gap-4 text-[10px] font-mono shrink-0">
                        {isHovered && node.pid > 0 && (
                            <div className="flex bg-black/40 backdrop-blur-md rounded-md border border-white/10 overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
                                <button onClick={(e) => handleAction('suspend_process_command', e)} className="px-2 py-1 hover:bg-amber-500/20 text-amber-500 transition-colors border-r border-white/5" title="Suspend">
                                    <Activity className="w-3 h-3" />
                                </button>
                                <button onClick={(e) => handleAction('resume_process_command', e)} className="px-2 py-1 hover:bg-emerald-500/20 text-emerald-500 transition-colors border-r border-white/5" title="Resume">
                                    <Zap className="w-3 h-3" />
                                </button>
                                <button onClick={(e) => handleAction('kill_process_command', e)} className="px-2 py-1 hover:bg-red-500/20 text-red-500 transition-colors" title="Kill">
                                    <Terminal className="w-3 h-3" />
                                </button>
                            </div>
                        )}
                        <div className="flex items-center gap-1.5 w-24 justify-end">
                            <div className="w-12 h-1 bg-gray-800 rounded-full overflow-hidden">
                                <div className="h-full bg-purple-500" style={{ width: `${Math.min(100, (node.memory_usage / 1024 / 1024 / 100) * 100)}%` }} />
                            </div>
                            <span className="text-gray-400">{(node.memory_usage / 1024 / 1024).toFixed(0)}MB</span>
                        </div>
                    </div>
                </div>
            </div>

            {hasChildren && isOpen && (
                <div className="mt-0.5 border-l border-white/5 ml-4">
                    {node.children.map((child, i) => (
                        <ProcessNodeItem key={`${child.pid}-${i}`} node={child} depth={depth + 1} />
                    ))}
                </div>
            )}
        </div>
    );
};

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
        setLogs(prev => [...prev.slice(-100), { // Extended buffer for history
            type,
            message,
            time: new Date().toLocaleTimeString('en-US', { hour12: false })
        }]);
    };

    const buildTree = (processes: any[]): ProcessNode[] => {
        if (processes.length > 300) return []; // Too many processes, skip tree building for RAM
        const map = new Map();
        const roots: ProcessNode[] = [];

        // 1. First pass: Create all nodes
        processes.forEach(p => {
            map.set(p.pid, { ...p, children: [] });
        });

        // 2. Second pass: Connect children to parents (with cycle prevention)
        processes.forEach(p => {
            const node = map.get(p.pid);
            if (p.parent_pid && p.parent_pid !== p.pid && map.has(p.parent_pid)) {
                map.get(p.parent_pid).children.push(node);
            } else {
                roots.push(node);
            }
        });

        // 3. Recursive sort with cycle protection
        const sortNodes = (nodes: ProcessNode[], seen = new Set<number>()) => {
            nodes.sort((a, b) => b.memory_usage - a.memory_usage);
            nodes.forEach(n => {
                if (!seen.has(n.pid)) {
                    seen.add(n.pid);
                    sortNodes(n.children, seen);
                }
            });
        };
        sortNodes(roots);

        return roots;
    };

    const scanSystem = async () => {
        setIsScanning(true);
        try {
            const snapshot: any = await invoke('get_process_dom');
            const tree = buildTree(snapshot.processes);
            setSystemState({ ...snapshot, processes: tree });
        } catch (e) {
            addLog('error', `Kernel Scan Error: ${e}`);
        } finally {
            setIsScanning(false);
        }
    };

    useEffect(() => {
        if (systemState && logs.length === 0) {
            addLog('success', "Kernel Interface Established.");
        }
    }, [systemState]);

    const handleCommandSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!inputCmd.trim() || isProcessing) return;

        const cmd = inputCmd.trim();
        setInputCmd("");
        setIsProcessing(true);
        addLog('system', `Dispatching: ${cmd}`);

        try {
            const res = await invoke('execute_agent_command', { command: cmd });
            addLog('success', `Cortex Response: ${res}`);
        } catch (err) {
            addLog('error', `Execution Refused: ${err}`);
        } finally {
            setIsProcessing(false);
        }
    };

    useEffect(() => {
        scanSystem();
        const interval = setInterval(scanSystem, 10000); // 10s interval for laptop stability

        const unlistens = [
            listen<any>('agent-action', (event) => {
                setThought(event.payload.thought);
                setStatus(`EXECUTING: ${event.payload.command?.toUpperCase() || 'BUSY'}`);
                if (event.payload.thought) addLog('thought', event.payload.thought);
            }),
            listen<any>('agent-log', (event) => {
                addLog(event.payload.type as any, event.payload.message);
            }),
            listen<any>('agent-status', (event) => {
                if (event.payload.status === "idle") {
                    setThought(null);
                    setStatus("AWAITING COMMAND");
                    addLog('system', "Memory Buffer Cleared.");
                }
            })
        ];

        return () => {
            clearInterval(interval);
            unlistens.forEach(u => u.then(fn => fn()));
        };
    }, []);

    return (
        <div className="h-screen w-full bg-black/40 backdrop-blur-2xl text-white font-outfit overflow-hidden relative">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,_rgba(88,28,135,0.1),_transparent)]" />

            <div className="h-full flex flex-col relative z-10 border border-white/5 m-4 rounded-2xl overflow-hidden bg-black/40 backdrop-blur-3xl shadow-2xl">
                {/* Header */}
                <header className="px-8 py-6 flex justify-between items-center border-b border-white/5 bg-white/[0.02]">
                    <div className="flex items-center gap-6">
                        <div className="relative">
                            <div className="w-12 h-12 bg-purple-600/20 rounded-2xl flex items-center justify-center border border-purple-500/30">
                                <Sparkles className="w-6 h-6 text-purple-400" />
                            </div>
                            <div className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-black animate-pulse" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-white via-purple-200 to-indigo-300 bg-clip-text text-transparent">
                                MONARCH COMMAND CENTER
                            </h1>
                            <div className="flex items-center gap-3 mt-1">
                                <span className={`text-[10px] font-bold tracking-widest uppercase py-0.5 px-2 rounded bg-white/5 ${status.includes('EXECUTING') ? 'text-amber-400' : 'text-emerald-400'}`}>
                                    {status}
                                </span>
                                <span className="text-[10px] text-gray-500 font-mono tracking-tighter">
                                    {new Date().toISOString()}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="flex gap-12 text-right">
                        <div>
                            <p className="text-[9px] text-gray-500 font-bold uppercase tracking-[0.2em] mb-1">Live Processes</p>
                            <p className="text-xl font-mono text-purple-300">{systemState?.processes.length || "--"}</p>
                        </div>
                        <div>
                            <p className="text-[9px] text-gray-500 font-bold uppercase tracking-[0.2em] mb-1">System Memory</p>
                            <p className="text-xl font-mono text-blue-300">
                                {systemState ? `${(systemState.processes.reduce((acc, p) => acc + p.memory_usage, 0) / 1024 / 1024 / 1024).toFixed(1)} GB` : "--"}
                            </p>
                        </div>
                    </div>
                </header>

                {/* Grid */}
                <div className="flex-1 grid grid-cols-12 overflow-hidden min-h-0">
                    {/* Left: Process Tree */}
                    <section className="col-span-8 flex flex-col border-r border-white/5 bg-black/20 min-h-0">
                        <div className="px-6 py-4 flex items-center justify-between border-b border-white/5">
                            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2">
                                <Layers className="w-4 h-4 text-purple-400" /> Kernel Process Matrix
                            </span>
                            {isScanning && <div className="w-3 h-3 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />}
                        </div>

                        <div className="flex-1 overflow-y-auto px-6 py-4 custom-scrollbar">
                            {systemState ? (
                                <div className="space-y-1">
                                    {systemState.processes.map((proc, i) => (
                                        <ProcessNodeItem key={proc.pid + "_" + i} node={proc} depth={0} />
                                    ))}
                                </div>
                            ) : (
                                <div className="h-full flex flex-col items-center justify-center text-gray-600 gap-4">
                                    <div className="w-8 h-8 border-2 border-white/5 border-t-purple-500 rounded-full animate-spin" />
                                    <p className="text-xs tracking-widest">Synchronizing Visual DOM...</p>
                                </div>
                            )}
                        </div>
                    </section>

                    {/* Right: Thought & Logs */}
                    <section className="col-span-4 flex flex-col bg-white/[0.01] min-h-0">
                        {/* reasoning */}
                        <div className="p-6 border-b border-white/5">
                            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2 mb-4">
                                <Zap className="w-4 h-4 text-amber-400" /> Neural Cortex Reasoning
                            </span>
                            <div className="min-h-[100px] p-4 bg-purple-500/5 border border-purple-500/10 rounded-xl relative overflow-hidden">
                                {thought ? (
                                    <p className="text-sm text-purple-100/90 leading-relaxed font-light animate-in fade-in transition-all">
                                        {thought}
                                    </p>
                                ) : (
                                    <div className="flex flex-col items-center justify-center h-full gap-2 opacity-20">
                                        <div className="w-12 h-[1px] bg-purple-500/50" />
                                        <span className="text-[10px] tracking-widest">IDLE</span>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* logs */}
                        <div className="flex-1 flex flex-col overflow-hidden">
                            <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Terminal className="w-4 h-4 text-gray-500" />
                                    <span className="text-[11px] font-bold text-gray-500 uppercase tracking-widest">Command Buffer</span>
                                </div>
                                <button
                                    onClick={() => setLogs([])}
                                    className="p-1 hover:bg-white/5 rounded text-gray-600 hover:text-red-400 transition-colors"
                                    title="Clear Logs"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                </button>
                            </div>
                            <div className="flex-1 overflow-y-auto p-6 font-mono text-[10px] space-y-3 custom-scrollbar relative">
                                {/* Scanline effect */}
                                <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.1)_50%),linear-gradient(90deg,rgba(255,0,0,0.03),rgba(0,255,0,0.01),rgba(0,0,255,0.03))] z-10 bg-[length:100%_2px,3px_100%]" />

                                {logs.map((log, i) => (
                                    <div key={i} className={`flex gap-3 group animate-in slide-in-from-left-2 duration-300 relative z-20`}>
                                        <span className="text-gray-600 shrink-0 font-bold opacity-50 group-hover:opacity-100 transition-opacity">[{log.time}]</span>
                                        <span className={`flex-1 break-words ${log.type === 'error' ? 'text-red-400 drop-shadow-[0_0_5px_rgba(248,113,113,0.5)]' :
                                            log.type === 'success' ? 'text-emerald-400 drop-shadow-[0_0_5px_rgba(52,211,153,0.5)] font-bold' :
                                                log.type === 'thought' ? 'text-purple-400 italic bg-purple-500/5 px-2 py-0.5 rounded border border-purple-500/10' :
                                                    log.type === 'info' ? 'text-blue-400 drop-shadow-[0_0_5px_rgba(96,165,250,0.3)]' :
                                                        log.type === 'system' ? 'text-amber-500/80 font-bold tracking-tighter' :
                                                            'text-gray-400'
                                            }`}>
                                            {log.message}
                                        </span>
                                    </div>
                                ))}
                                <div ref={logsEndRef} />
                            </div>
                        </div>
                    </section>
                </div>

                {/* Footer Command */}
                <footer className="p-8 bg-white/[0.02] border-t border-white/5">
                    <form onSubmit={handleCommandSubmit} className="max-w-4xl mx-auto relative group">
                        <div className="absolute -inset-0.5 bg-gradient-to-r from-purple-600 to-blue-600 rounded-2xl blur opacity-10 group-focus-within:opacity-30 transition-all" />
                        <div className="relative flex items-center bg-[#0C0C10] border border-white/10 rounded-2xl shadow-xl overflow-hidden focus-within:border-purple-500/50 transition-all">
                            <div className="pl-6 text-gray-500 italic font-mono text-sm group-focus-within:text-purple-400 transition-colors">
                                monarch_root@system:~$
                            </div>
                            <input
                                type="text"
                                value={inputCmd}
                                onChange={(e) => setInputCmd(e.target.value)}
                                placeholder="Broadcast direct instruction to kernel..."
                                className="flex-1 bg-transparent border-none text-white px-4 py-4 focus:ring-0 text-sm placeholder:text-gray-700 font-light"
                            />
                            <button
                                type="submit"
                                disabled={!inputCmd.trim() || isProcessing}
                                className="mr-4 px-8 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 rounded-xl text-xs font-bold tracking-widest uppercase transition-all shadow-lg hover:shadow-purple-500/20 disabled:opacity-30"
                            >
                                {isProcessing ? "Executing..." : "Dispatch"}
                            </button>
                        </div>
                    </form>
                </footer>
            </div>
        </div>
    );
};
