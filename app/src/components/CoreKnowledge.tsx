import { useState, useCallback } from 'react';
import { Upload, FileText, Trash2, Brain, CheckCircle, AlertCircle, X, ChevronDown, ChevronUp } from 'lucide-react';

interface CoreFile {
  name: string;
  size: number;
  modified: number;
}

interface CoreKnowledgeProps {
  onBack: () => void;
}

export function CoreKnowledge({ onBack }: CoreKnowledgeProps) {
  const [files, setFiles] = useState<CoreFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error' | null; msg: string }>({ type: null, msg: '' });
  const [isDragging, setIsDragging] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  const PYTHON_URL = 'http://127.0.0.1:8765';

  const loadFiles = async () => {
    try {
      const r = await fetch(`${PYTHON_URL}/core/list`);
      const data = await r.json();
      if (data.success) setFiles(data.files || []);
    } catch {
      console.warn('[Core] Service not available');
    }
  };

  useState(() => { loadFiles(); });

  const uploadFile = async (file: File) => {
    setLoading(true);
    setStatus({ type: null, msg: '' });
    try {
      const content = await file.text();
      const r = await fetch(`${PYTHON_URL}/learn`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: file.name, content }),
      });
      const data = await r.json();
      if (data.success) {
        setStatus({ type: 'success', msg: data.response });
        await loadFiles();
      } else {
        setStatus({ type: 'error', msg: data.error || 'Ошибка загрузки' });
      }
    } catch (e) {
      setStatus({ type: 'error', msg: `Ошибка: ${e}` });
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFiles = Array.from(e.dataTransfer.files);
    droppedFiles.forEach(uploadFile);
  }, []);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    selected.forEach(uploadFile);
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} Б`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
  };

  return (
    <div className="fixed inset-0 bg-[#050510] flex flex-col z-50">
      {/* Header */}
      <div className="border-b border-purple-500/20 bg-black/80 backdrop-blur-xl p-4 flex items-center gap-4">
        <button onClick={onBack} className="p-2 hover:bg-white/10 rounded-full transition-colors">
          <X className="w-5 h-5 text-white" />
        </button>
        <div>
          <h2 className="text-xl font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">
            Core-Ядро Знаний
          </h2>
          <p className="text-xs text-gray-400">Загружайте файлы — Монарх обучится на них</p>
        </div>
        <div className="ml-auto flex items-center gap-2 text-xs text-gray-500">
          <Brain className="w-4 h-4 text-purple-400" />
          <span>{files.length} файлов в ядре</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 max-w-3xl mx-auto w-full space-y-6">
        {/* Drop Zone */}
        <div
          onDrop={handleDrop}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          className={`relative border-2 border-dashed rounded-2xl p-12 text-center transition-all duration-300
            ${isDragging
              ? 'border-purple-400 bg-purple-500/10 scale-[1.02]'
              : 'border-purple-500/30 bg-white/2 hover:border-purple-500/60 hover:bg-purple-500/5'
            }`}
        >
          <input
            type="file"
            multiple
            accept=".txt,.md,.py,.js,.ts,.json,.csv,.html,.css,.pdf"
            onChange={handleFileInput}
            className="absolute inset-0 opacity-0 cursor-pointer"
          />
          <Upload className={`w-12 h-12 mx-auto mb-4 transition-colors ${isDragging ? 'text-purple-400' : 'text-gray-500'}`} />
          <p className="text-white font-medium mb-1">Перетащите файлы или нажмите для выбора</p>
          <p className="text-gray-500 text-sm">TXT, MD, PY, JS, TS, JSON, CSV, HTML, CSS</p>
          {loading && (
            <div className="mt-4 flex items-center justify-center gap-2 text-purple-400 text-sm">
              <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" />
              <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce delay-100" />
              <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce delay-200" />
              <span>Загрузка в ядро...</span>
            </div>
          )}
        </div>

        {/* Status */}
        {status.type && (
          <div className={`flex items-start gap-3 p-4 rounded-xl border ${
            status.type === 'success'
              ? 'bg-green-500/10 border-green-500/30 text-green-400'
              : 'bg-red-500/10 border-red-500/30 text-red-400'
          }`}>
            {status.type === 'success' ? <CheckCircle className="w-5 h-5 mt-0.5 shrink-0" /> : <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" />}
            <p className="text-sm">{status.msg}</p>
            <button onClick={() => setStatus({ type: null, msg: '' })} className="ml-auto opacity-60 hover:opacity-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Info panel */}
        <div className="p-4 rounded-xl bg-purple-500/5 border border-purple-500/20">
          <h3 className="text-purple-300 font-medium mb-2 flex items-center gap-2">
            <Brain className="w-4 h-4" /> Как работает Core-ядро
          </h3>
          <ul className="text-gray-400 text-sm space-y-1.5">
            <li>• Загружайте технические документы, учебники, справочники</li>
            <li>• Монарх использует их как контекст при ответах</li>
            <li>• Поддерживаются тексты, код, таблицы (CSV), Markdown</li>
            <li>• Файлы хранятся в <code className="text-purple-400 bg-purple-500/10 px-1 rounded">D:\Programmer\Projects\Monarch-AI\data\core_knowledge\</code></li>
          </ul>
        </div>

        {/* Files List */}
        {files.length > 0 && (
          <div>
            <h3 className="text-white font-medium mb-3 flex items-center gap-2">
              <FileText className="w-4 h-4 text-purple-400" />
              Файлы в ядре знаний
            </h3>
            <div className="space-y-2">
              {files.map((file) => (
                <div
                  key={file.name}
                  className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/8 transition-all"
                >
                  <FileText className="w-5 h-5 text-purple-400 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-medium truncate">{file.name}</p>
                    <p className="text-gray-500 text-xs">{formatSize(file.size)}</p>
                  </div>
                  <button
                    onClick={() => setExpanded(expanded === file.name ? null : file.name)}
                    className="p-1.5 text-gray-500 hover:text-white transition-colors"
                  >
                    {expanded === file.name ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {files.length === 0 && !loading && (
          <div className="text-center py-8 text-gray-600">
            <Brain className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>Ядро пустое. Загрузите файлы для обучения.</p>
          </div>
        )}
      </div>
    </div>
  );
}
