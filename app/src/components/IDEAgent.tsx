import { useState, useEffect } from 'react';
import { Folder, FileCode, Save, RefreshCw, ArrowLeft, Brain } from 'lucide-react';

interface IDEAgentProps {
    onBack?: () => void;
}

export function IDEAgent({ onBack }: IDEAgentProps) {
    const [projects, setProjects] = useState<any[]>([]);
    const [selectedProject, setSelectedProject] = useState<string | null>(null);
    const [files, setFiles] = useState<string[]>([]);
    const [selectedFile, setSelectedFile] = useState<string | null>(null);
    const [fileContent, setFileContent] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [aiResponse, setAiResponse] = useState('');
    const [isThinking, setIsThinking] = useState(false);

    useEffect(() => {
        fetchProjects();
    }, []);

    const fetchProjects = async () => {
        try {
            const res = await fetch('http://127.0.0.1:8765/ide/projects');
            const data = await res.json();
            if (data.success) {
                setProjects(data.projects);
                if (data.projects.length > 0 && !selectedProject) {
                    setSelectedProject(data.projects[0].name);
                    fetchFiles(data.projects[0].name);
                }
            }
        } catch (e) {
            console.error("Failed to fetch projects:", e);
        }
    };

    const fetchFiles = async (projName: string) => {
        setIsLoading(true);
        try {
            const res = await fetch('http://127.0.0.1:8765/ide/file', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ operation: 'list', project: projName })
            });
            const data = await res.json();
            if (data.success) setFiles(data.files);
        } catch (e) {
            console.error("Failed to fetch files:", e);
        }
        setIsLoading(false);
    };

    const readFile = async (projName: string, path: string) => {
        setIsLoading(true);
        try {
            const res = await fetch('http://127.0.0.1:8765/ide/file', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ operation: 'read', project: projName, path })
            });
            const data = await res.json();
            if (data.success) {
                setFileContent(data.content);
                setSelectedFile(path);
            }
        } catch (e) {
            console.error("Failed to read file:", e);
        }
        setIsLoading(false);
    };

    const saveFile = async () => {
        if (!selectedProject || !selectedFile) return;
        setIsLoading(true);
        try {
            await fetch('http://127.0.0.1:8765/ide/file', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    operation: 'write', 
                    project: selectedProject, 
                    path: selectedFile,
                    content: fileContent
                })
            });
            alert('File saved successfully!');
        } catch (e) {
            console.error("Failed to save file:", e);
        }
        setIsLoading(false);
    };

    const thinkAboutFile = async () => {
        if (!selectedFile || !fileContent) return;
        setIsThinking(true);
        try {
            const res = await fetch('http://127.0.0.1:8765/think', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    prompt: `Проанализируй код файла ${selectedFile} и предложи улучшения или исправь ошибки:\n\n${fileContent}` 
                })
            });
            const data = await res.json();
            if (data.success) {
                setAiResponse(data.response);
            }
        } catch (e) {
            console.error("Failed to think:", e);
        }
        setIsThinking(false);
    };

    return (
        <div className="flex h-full bg-[#0A0A15]/90 backdrop-blur-xl text-white font-outfit">
            {/* Sidebar: Projects & Files */}
            <div className="w-80 border-r border-purple-500/20 p-6 flex flex-col gap-6">
                <div>
                    <h2 className="text-xs font-bold text-purple-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                        <Folder className="w-4 h-4" /> Active Projects
                    </h2>
                    <div className="space-y-2">
                        {projects.map(p => (
                            <button
                                key={p.name}
                                onClick={() => { setSelectedProject(p.name); fetchFiles(p.name); }}
                                className={`w-full text-left px-4 py-3 rounded-xl transition-all border ${
                                    selectedProject === p.name 
                                    ? 'bg-purple-600/20 border-purple-500/50 text-purple-200' 
                                    : 'bg-white/5 border-transparent hover:bg-white/10 text-gray-400'
                                }`}
                            >
                                <div className="font-bold text-sm">{p.name}</div>
                                <div className="text-[10px] opacity-40 truncate">{p.path}</div>
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex-1 overflow-hidden flex flex-col">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-xs font-bold text-purple-400 uppercase tracking-widest flex items-center gap-2">
                            <FileCode className="w-4 h-4" /> Files
                        </h2>
                        <button onClick={() => selectedProject && fetchFiles(selectedProject)} className="p-1 hover:text-purple-400">
                            <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
                        </button>
                    </div>
                    <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-1">
                        {files.map(f => (
                            <button
                                key={f}
                                onClick={() => selectedProject && readFile(selectedProject, f)}
                                className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-all ${
                                    selectedFile === f 
                                    ? 'bg-purple-500/30 text-white' 
                                    : 'hover:bg-white/5 text-gray-500'
                                }`}
                            >
                                {f}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Editor Area */}
            <div className="flex-1 flex flex-col">
                <div className="h-16 border-b border-purple-500/20 px-8 flex items-center justify-between bg-black/20">
                    <div className="flex items-center gap-4">
                        {onBack && (
                            <button onClick={onBack} className="p-2 hover:bg-white/5 rounded-lg transition-all mr-2">
                                <ArrowLeft className="w-5 h-5 text-gray-400" />
                            </button>
                        )}
                        <div className="text-sm font-bold text-purple-200">
                            {selectedFile || 'Select a file to edit'}
                        </div>
                        {selectedFile && (
                            <span className="text-[10px] bg-purple-500/20 text-purple-400 px-2 py-0.5 rounded uppercase font-bold">
                                Edited by Monarch
                            </span>
                        )}
                    </div>
                    <div className="flex items-center gap-3">
                        <button 
                            onClick={thinkAboutFile}
                            disabled={!selectedFile || isThinking}
                            className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 rounded-xl transition-all text-sm font-bold border border-white/10"
                        >
                            <Brain className={`w-4 h-4 text-purple-400 ${isThinking ? 'animate-pulse' : ''}`} /> Think
                        </button>
                        <button 
                            onClick={saveFile}
                            disabled={!selectedFile || isLoading}
                            className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-30 rounded-xl transition-all text-sm font-bold shadow-lg shadow-purple-500/20"
                        >
                            <Save className="w-4 h-4" /> Save Changes
                        </button>
                    </div>
                </div>
                <div className="flex-1 flex flex-col p-8 gap-4 overflow-hidden">
                    <div className="flex-1 min-h-0">
                        <textarea
                            value={fileContent}
                            onChange={(e) => setFileContent(e.target.value)}
                            className="w-full h-full bg-black/40 rounded-2xl border border-purple-500/10 p-6 font-mono text-sm text-gray-300 focus:outline-none focus:border-purple-500/30 transition-all resize-none custom-scrollbar"
                            placeholder="Select a file from the sidebar to start autonomous development..."
                        />
                    </div>
                    
                    {/* Console / AI Feedback */}
                    <div className={`h-48 bg-black/60 rounded-2xl border border-purple-500/20 flex flex-col transition-all ${aiResponse ? 'opacity-100' : 'opacity-30 hover:opacity-50'}`}>
                        <div className="px-4 py-2 border-b border-purple-500/10 flex items-center justify-between">
                            <span className="text-[10px] font-bold text-purple-400 uppercase tracking-widest">Monarch Intelligence Console</span>
                            {aiResponse && <button onClick={() => setAiResponse('')} className="text-[10px] hover:text-white text-gray-500">Clear</button>}
                        </div>
                        <div className="flex-1 p-4 font-mono text-[11px] overflow-y-auto custom-scrollbar whitespace-pre-wrap text-purple-200/80">
                            {isThinking ? (
                                <div className="flex items-center gap-2 animate-pulse">
                                    <div className="w-1.5 h-1.5 bg-purple-500 rounded-full" />
                                    <span>Monarch is analyzing the codebase...</span>
                                </div>
                            ) : (
                                aiResponse || "Awaiting autonomous command or analysis request..."
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
