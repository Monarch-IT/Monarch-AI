import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Send, Trash2, Volume2, ArrowLeft, Image as ImageIcon, X,
  Globe, Zap, FileText, Code, FolderOpen, Download, Copy, Check
} from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';

const PYTHON_URL = 'http://127.0.0.1:8765';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  imageUrl?: string;
  codeBlocks?: { lang: string; code: string }[];
  fileRef?: string;
  isLoading?: boolean;
}

interface ChatModeProps {
  onBack: () => void;
}

// Extract code blocks from markdown
function parseCodeBlocks(text: string) {
  const blocks: { lang: string; code: string }[] = [];
  const clean = text.replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) => {
    blocks.push({ lang: lang || 'text', code: code.trim() });
    return `[КОД: ${lang || 'text'}]`;
  });
  return { clean, blocks };
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const copy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const saveToFile = async () => {
    const ext: Record<string, string> = { python: 'py', javascript: 'js', typescript: 'ts', rust: 'rs', html: 'html', css: 'css' };
    const extension = ext[lang.toLowerCase()] || 'txt';
    const path = `D:/Programmer/Projects/Monarch-AI/data/generated/code_${Date.now()}.${extension}`;
    try {
      await fetch(`${PYTHON_URL}/file_op`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ operation: 'write', path, content: code }),
      });
      alert(`Сохранено: ${path}`);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="mt-3 rounded-xl overflow-hidden border border-white/10">
      <div className="flex items-center justify-between px-3 py-1.5 bg-black/60">
        <span className="text-xs text-purple-400 font-mono">{lang}</span>
        <div className="flex gap-2">
          <button onClick={copy} className="flex items-center gap-1 text-xs text-gray-400 hover:text-white transition-colors">
            {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
            {copied ? 'Скопировано' : 'Копировать'}
          </button>
          <button onClick={saveToFile} className="flex items-center gap-1 text-xs text-gray-400 hover:text-white transition-colors">
            <Download className="w-3 h-3" />
            Сохранить
          </button>
        </div>
      </div>
      <pre className="p-3 text-xs font-mono text-green-300 bg-gray-950 overflow-x-auto whitespace-pre-wrap">
        {code}
      </pre>
    </div>
  );
}

export function ChatMode({ onBack }: ChatModeProps) {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textFileRef = useRef<HTMLInputElement>(null);

  // ESC key — return to main
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onBack]);

  // Auto-scroll
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const speak = useCallback(async (text: string) => {
    if (!ttsEnabled || !text.trim()) return;
    // Truncate very long responses for TTS
    const shortText = text.length > 400 ? text.substring(0, 400) + '...' : text;
    try {
      await invoke('system_speak', { text: shortText, voice: null });
    } catch (e) {
      console.warn('TTS error:', e);
    }
  }, [ttsEnabled]);

  const handleFileUploadToCore = async (file: File) => {
    setStatus('Загружаю в Core-ядро...');
    try {
      const content = await file.text();
      const r = await fetch(`${PYTHON_URL}/learn`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: file.name, content }),
      });
      const data = await r.json();
      const msg = data.response || 'Файл добавлен в ядро знаний.';
      setMessages(prev => [...prev,
        { role: 'user', content: `📄 Загружен файл: ${file.name}` },
        { role: 'assistant', content: msg }
      ]);
      await speak(msg);
    } catch (e) {
      setMessages(prev => [...prev, { role: 'assistant', content: `Ошибка: ${e}` }]);
    } finally {
      setStatus('');
      setSelectedFile(null);
    }
  };

  const handleSend = async () => {
    const text = input.trim();
    if ((!text && !selectedImage && !selectedFile) || isLoading) return;

    // If a text/code file is selected — upload to core
    if (selectedFile && !selectedImage) {
      setInput('');
      await handleFileUploadToCore(selectedFile);
      return;
    }

    setInput('');
    setSelectedImage(null);
    setMessages(prev => [...prev, { role: 'user', content: text, imageUrl: selectedImage || undefined }]);
    setIsLoading(true);
    setStatus('Думаю...');

    try {
      const context = messages.slice(-6).map(m =>
        `${m.role === 'user' ? 'User' : 'AI'}: ${m.content}`
      ).join('\n');

      // Detect file operations from text
      const lower = text.toLowerCase();
      let result: string;

      if (lower.includes('создай файл') || lower.includes('создать файл') || lower.includes('напиши файл')) {
        setStatus('Создаю файл...');
        // Ask AI to generate content then save
        const resp = await invoke<string>('chat_with_ai', { message: text, context: context || null });
        result = typeof resp === 'string' ? resp : JSON.stringify(resp);
      } else if (lower.includes('прочитай файл') || lower.includes('открой файл') || lower.includes('покажи файл')) {
        setStatus('Читаю файл...');
        const pathMatch = text.match(/[A-Za-zА-Яа-я]:[\\/][\w\\/\.\-_ ]+/);
        if (pathMatch) {
          const r = await fetch(`${PYTHON_URL}/file_op`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ operation: 'read', path: pathMatch[0] }),
          });
          const data = await r.json();
          result = data.success ? `Содержимое файла:\n\n${data.response}` : `Ошибка: ${data.error}`;
        } else {
          result = 'Укажите полный путь к файлу (например: D:\\folder\\file.txt)';
        }
      } else if (lower.includes('список файлов') || lower.includes('покажи папку')) {
        setStatus('Читаю директорию...');
        const pathMatch = text.match(/[A-Za-zА-Яа-я]:[\\/][\w\\/\.\-_ ]*/);
        const path = pathMatch?.[0] || 'D:\\Programmer\\Projects\\Monarch-AI';
        const r = await fetch(`${PYTHON_URL}/file_op`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ operation: 'list', path }),
        });
        const data = await r.json();
        result = data.success ? `Файлы в ${path}:\n${data.response}` : `Ошибка: ${data.error}`;
      } else if (lower.includes('найди в интернете') || lower.includes('поищи') || lower.includes('search')) {
        setStatus('Ищу в интернете...');
        const r = await fetch(`${PYTHON_URL}/search`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: text }),
        });
        const data = await r.json();
        result = data.success ? data.results : `Ошибка поиска: ${data.error}`;
      } else if (selectedImage) {
        setStatus('Анализирую изображение...');
        const r = await fetch(`${PYTHON_URL}/vision`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: selectedImage, prompt: text }),
        });
        const data = await r.json();
        result = data.success ? data.response : `Ошибка: ${data.error}`;
      } else {
        setStatus('Обрабатываю...');
        const response = await invoke<string>('chat_with_ai', { message: text, context: context || null });
        result = typeof response === 'string' ? response : JSON.stringify(response);
      }

      // Try parse JSON if Rust returned it
      let finalContent = result;
      let aiImageUrl: string | undefined;
      try {
        const jsonBlocks = result.match(/\{[\s\S]*?\}/g);
        if (jsonBlocks) {
          const parsed = JSON.parse(jsonBlocks[jsonBlocks.length - 1]);
          if (parsed.response) { finalContent = parsed.response; }
          if (parsed.image_url || parsed.url) aiImageUrl = parsed.image_url || parsed.url;
        }
      } catch { /* keep raw */ }

      // Clean junk
      finalContent = finalContent
        .replace(/```json[\s\S]*?```/g, '')
        .replace(/\{"thought":.*?"response":"/g, '')
        .replace(/",\s*"action":.*?\}/g, '')
        .trim();
      if (!finalContent) finalContent = result;

      const { clean, blocks } = parseCodeBlocks(finalContent);

      const aiMsg: Message = {
        role: 'assistant',
        content: clean,
        imageUrl: aiImageUrl,
        codeBlocks: blocks.length > 0 ? blocks : undefined,
      };
      setMessages(prev => [...prev, aiMsg]);
      await speak(clean);

    } catch (error) {
      const errMsg = `Ошибка: ${error}. Убедитесь что Python AI Service запущен.`;
      setMessages(prev => [...prev, { role: 'assistant', content: errMsg }]);
    } finally {
      setIsLoading(false);
      setStatus('');
      setSelectedImage(null);
    }
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  return (
    <div className="fixed inset-0 bg-[#050510] flex flex-col z-50">
      {/* Header */}
      <div className="border-b border-white/10 bg-black/90 backdrop-blur-xl p-4 shrink-0">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={onBack} title="ESC — выход" className="p-2 hover:bg-white/10 rounded-full transition-colors">
              <ArrowLeft className="w-5 h-5 text-white" />
            </button>
            <div>
              <h2 className="text-xl font-bold bg-gradient-to-r from-purple-400 via-pink-400 to-purple-600 bg-clip-text text-transparent">
                Монарх AI
              </h2>
              <p className="text-xs text-gray-500">ESC — главное меню · Enter — отправить</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTtsEnabled(v => !v)}
              title={ttsEnabled ? 'Выключить голос' : 'Включить голос'}
              className={`p-2 rounded-lg border transition-all ${ttsEnabled
                ? 'bg-purple-500/20 border-purple-500/40 text-purple-400'
                : 'bg-white/5 border-white/10 text-gray-500'}`}
            >
              <Volume2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setMessages([])}
              disabled={messages.length === 0}
              className="p-2 text-gray-500 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors disabled:opacity-30"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4" ref={scrollRef}>
        <div className="max-w-4xl mx-auto space-y-5">
          {messages.length === 0 && (
            <div className="text-center py-20 text-gray-600">
              <Volume2 className="w-14 h-14 mx-auto mb-4 opacity-20" />
              <p className="text-lg font-medium text-gray-500">Начните диалог с Монархом</p>
              <div className="mt-4 grid grid-cols-2 gap-2 max-w-md mx-auto text-xs">
                {[
                  '📄 Загрузи файл в ядро знаний',
                  '💻 Напиши код на Python',
                  '🔍 Найди в интернете новости',
                  '📁 Покажи папку D:\\Projects',
                ].map(hint => (
                  <button
                    key={hint}
                    onClick={() => setInput(hint.replace(/^.{2}\s/, ''))}
                    className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-gray-400 hover:text-white transition-all text-left"
                  >
                    {hint}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg, idx) => (
            <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[82%] rounded-2xl px-5 py-3 shadow-lg ${
                msg.role === 'user'
                  ? 'bg-purple-600 text-white'
                  : 'bg-gray-900/90 border border-white/10 text-gray-100'
              }`}>
                <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                {msg.imageUrl && (
                  <img src={msg.imageUrl} alt="Visual" className="mt-3 rounded-xl max-w-full shadow-md" />
                )}
                {msg.codeBlocks?.map((b, i) => (
                  <CodeBlock key={i} lang={b.lang} code={b.code} />
                ))}
                {msg.fileRef && (
                  <div className="mt-2 flex items-center gap-2 text-xs text-purple-300">
                    <FileText className="w-3 h-3" />
                    <span>{msg.fileRef}</span>
                  </div>
                )}
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-gray-900/90 border border-white/10 rounded-2xl px-5 py-4">
                <div className="flex items-center gap-2 text-purple-400 text-xs font-bold uppercase tracking-widest mb-2">
                  {status.includes('интернет') || status.includes('Ищу') ? (
                    <Globe className="w-3 h-3 animate-pulse" />
                  ) : (
                    <Zap className="w-3 h-3 animate-pulse" />
                  )}
                  {status || 'Думаю'}
                </div>
                <div className="flex gap-1.5">
                  {[0, 1, 2].map(i => (
                    <div key={i} className={`w-2 h-2 bg-purple-500 rounded-full animate-bounce`}
                      style={{ animationDelay: `${i * 100}ms` }} />
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Input Area */}
      <div className="border-t border-white/10 bg-black/90 backdrop-blur-xl p-4 pb-6 shrink-0">
        {/* Image preview */}
        {selectedImage && (
          <div className="max-w-4xl mx-auto mb-3 relative inline-block group">
            <img src={selectedImage} className="h-16 w-16 object-cover rounded-lg border border-purple-500/50" />
            <button
              onClick={() => setSelectedImage(null)}
              className="absolute -top-2 -right-2 bg-red-500 rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <X className="w-3 h-3 text-white" />
            </button>
          </div>
        )}
        {/* File preview */}
        {selectedFile && !selectedImage && (
          <div className="max-w-4xl mx-auto mb-3 flex items-center gap-2 p-2 rounded-lg bg-purple-500/10 border border-purple-500/30">
            <FileText className="w-4 h-4 text-purple-400" />
            <span className="text-xs text-purple-300 flex-1">{selectedFile.name}</span>
            <span className="text-xs text-gray-500">→ добавить в Core-ядро</span>
            <button onClick={() => setSelectedFile(null)}>
              <X className="w-3 h-3 text-gray-500 hover:text-white" />
            </button>
          </div>
        )}

        {/* Hidden file inputs */}
        <input type="file" ref={fileInputRef} onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          if (f.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = ev => setSelectedImage(ev.target?.result as string);
            reader.readAsDataURL(f);
          } else {
            setSelectedFile(f);
          }
        }} className="hidden" accept="image/*,.txt,.md,.py,.js,.ts,.json,.csv,.html,.css" />
        <input type="file" ref={textFileRef} onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) setSelectedFile(f);
        }} className="hidden" accept=".txt,.md,.py,.js,.ts,.json,.csv,.html,.css" />

        <div className="max-w-4xl mx-auto flex gap-2">
          {/* Attach button */}
          <button
            onClick={() => fileInputRef.current?.click()}
            className="p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all text-gray-400 hover:text-white"
            title="Прикрепить файл или изображение"
          >
            <FolderOpen className="w-5 h-5" />
          </button>
          {/* Code button */}
          <button
            onClick={() => setInput(prev => prev + '\n```\n\n```')}
            className="p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all text-gray-400 hover:text-white"
            title="Вставить блок кода"
          >
            <Code className="w-5 h-5" />
          </button>
          {/* Text input */}
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Введите сообщение... (ESC — выход, Enter — отправить)"
            disabled={isLoading}
            rows={1}
            className="flex-1 bg-gray-900/70 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all resize-none min-h-[48px] max-h-[150px]"
            style={{ height: Math.min(150, 48 + (input.split('\n').length - 1) * 24) + 'px' }}
          />
          {/* Send */}
          <button
            onClick={handleSend}
            disabled={(!input.trim() && !selectedImage && !selectedFile) || isLoading}
            className="bg-purple-600 hover:bg-purple-500 disabled:bg-gray-800 disabled:text-gray-600 text-white rounded-xl px-4 transition-colors shadow-lg shadow-purple-900/30"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
