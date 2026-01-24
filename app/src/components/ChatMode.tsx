import { useState, useRef, useEffect } from 'react';
import { Send, Trash2, Volume2, ArrowLeft, Image as ImageIcon, X, Globe, Zap } from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';


interface Message {
    role: 'user' | 'assistant';
    content: string;
    imageUrl?: string;
    isGenerating?: boolean;
}

interface ChatModeProps {
    onBack: () => void;
}

export function ChatMode({ onBack }: ChatModeProps) {
    const [input, setInput] = useState('');
    const [messages, setMessages] = useState<Message[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [status, setStatus] = useState<string | null>(null);
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Auto-scroll to bottom
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const handleSend = async () => {
        if ((!input.trim() && !selectedImage) || isLoading) return;

        const userMsg = input;
        const currentImage = selectedImage;
        setInput('');
        setSelectedImage(null);
        setMessages(prev => [...prev, { role: 'user', content: userMsg, imageUrl: currentImage || undefined }]);
        setIsLoading(true);
        setStatus("Thinking...");

        try {
            // Build context from last 3 exchanges (6 messages)
            const context = messages.slice(-6).map(m =>
                `${m.role === 'user' ? 'User' : 'AI'}: ${m.content}`
            ).join('\n');

            // Call Rust backend with context
            const response = await invoke('chat_with_ai', {
                message: userMsg,
                context: context || null
            });

            // SANITIZATION: Hyper-Aggressive Zero-Noise filtration
            let finalContent = response as string;
            let aiImageUrl: string | undefined = undefined;

            // 1. Try to extract valid JSON blocks (non-greedy)
            const jsonBlocks = finalContent.match(/\{[\s\S]*?\}/g);
            if (jsonBlocks && jsonBlocks.length > 0) {
                try {
                    // Take the last block as it likely contains the final conclusion
                    const lastBlock = jsonBlocks[jsonBlocks.length - 1];
                    const parsed = JSON.parse(lastBlock);
                    if (parsed.response) {
                        finalContent = parsed.response;
                        if (parsed.image_url) aiImageUrl = parsed.image_url;
                        if (parsed.url) aiImageUrl = parsed.url;
                    } else if (parsed.results) {
                        finalContent = parsed.results;
                    }
                } catch (e) {
                    console.warn("Soft-parse failed, falling back to aggressive cleanup");
                }
            }

            // 2. ABSOLUTE CLEANUP: Remove any remaining tech noise
            finalContent = finalContent
                .replace(/\{"thought":.*?"response":"/g, '')
                .replace(/\{"thought":.*?,"response":"/g, '')
                .replace(/\{"thought":.*?,"action":.*?,"response":"/g, '')
                .replace(/","action":.*?\}/g, '')
                .replace(/","target":.*?\}/g, '')
                .replace(/\{[\s\S]*?\}/g, '') // Remove ANY remaining JSON blocks
                .replace(/<\|end_of_text\|>/g, '')
                .replace(/<\|end_of_answer\|>/g, '')
                .replace(/```json/g, '')
                .replace(/```/g, '')
                .replace(/Thought:/gi, '')
                .replace(/Action:/gi, '')
                .replace(/AI Response:/gi, '')
                .trim();

            // If the cleanup left an empty string, show the original but warn
            if (!finalContent && response) finalContent = response as string;

            const aiMessage: Message = {
                role: 'assistant',
                content: finalContent,
                imageUrl: aiImageUrl
            };
            setMessages(prev => [...prev, aiMessage]);
        } catch (error) {
            console.error('AI Error:', error);
            const errorMessage: Message = {
                role: 'assistant',
                content: `Ошибка: ${error}. Убедитесь, что Ollama запущен.`
            };
            setMessages(prev => [...prev, errorMessage]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };


    return (
        <div className="fixed inset-0 bg-black flex flex-col z-50 animate-in slide-in-from-right duration-300">
            {/* Header */}
            <div className="border-b border-white/10 backdrop-blur-xl bg-black/80 p-4 shrink-0">
                <div className="max-w-4xl mx-auto flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={onBack}
                            className="p-2 hover:bg-white/10 rounded-full transition-colors"
                        >
                            <ArrowLeft className="w-5 h-5 text-white" />
                        </button>
                        <div>
                            <h2 className="text-xl font-bold bg-gradient-to-r from-purple-400 via-pink-400 to-purple-600 bg-clip-text text-transparent">
                                Монарх AI
                            </h2>
                            <p className="text-xs text-gray-400">Чат с искусственным интеллектом</p>
                        </div>
                    </div>
                    <button
                        onClick={() => setMessages([])}
                        disabled={messages.length === 0}
                        className="p-2 text-gray-400 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors disabled:opacity-50"
                    >
                        <Trash2 className="w-5 h-5" />
                    </button>
                </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4" ref={scrollRef}>
                <div className="max-w-4xl mx-auto space-y-6">
                    {messages.length === 0 && (
                        <div className="text-center py-20 text-gray-500">
                            <Volume2 className="w-16 h-16 mx-auto mb-4 opacity-30" />
                            <p className="text-lg font-medium">Начните диалог с Монархом</p>
                            <p className="text-sm mt-2 opacity-70">Попробуйте: "Что такое квантовая физика?", "Открой блокнот" или "Расскажи шутку"</p>
                        </div>
                    )}

                    {messages.map((msg, idx) => (
                        <div
                            key={idx}
                            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                        >
                            <div
                                className={`max-w-[80%] rounded-2xl px-5 py-3 shadow-lg ${msg.role === 'user'
                                    ? 'bg-purple-600 text-white'
                                    : 'bg-gray-800/80 backdrop-blur-sm border border-white/10 text-gray-100'
                                    }`}
                            >
                                <p className="text-sm md:text-base whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                                {msg.imageUrl && (
                                    <img
                                        src={msg.imageUrl}
                                        alt="Generated"
                                        className="mt-3 rounded-lg max-w-full h-auto shadow-md"
                                    />
                                )}
                            </div>
                        </div>
                    ))}

                    {isLoading && (
                        <div className="flex justify-start">
                            <div className="bg-gray-800/80 backdrop-blur-sm border border-white/10 rounded-2xl px-5 py-4">
                                <div className="flex flex-col gap-2">
                                    <div className="flex items-center gap-2 text-purple-400 text-xs font-bold uppercase tracking-widest mb-1">
                                        {status?.includes("Search") ? <Globe className="w-3 h-3 animate-pulse" /> : <Zap className="w-3 h-3 animate-pulse" />}
                                        {status || "Thinking"}
                                    </div>
                                    <div className="flex space-x-2">
                                        <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" />
                                        <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce delay-100" />
                                        <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce delay-200" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Input Area */}
            <div className="border-t border-white/10 backdrop-blur-xl bg-black/80 p-4 pb-6 shrink-0 space-y-4">
                {selectedImage && (
                    <div className="max-w-4xl mx-auto relative group inline-block">
                        <img src={selectedImage} className="h-20 w-20 object-cover rounded-lg border border-purple-500/50" />
                        <button
                            onClick={() => setSelectedImage(null)}
                            className="absolute -top-2 -right-2 bg-red-500 rounded-full p-1 shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                            <X className="w-3 h-3 text-white" />
                        </button>
                    </div>
                )}
                <div className="max-w-4xl mx-auto flex gap-3">
                    <input
                        type="file"
                        ref={fileInputRef}
                        onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                                const reader = new FileReader();
                                reader.onload = (e) => setSelectedImage(e.target?.result as string);
                                reader.readAsDataURL(file);
                            }
                        }}
                        className="hidden"
                        accept="image/*"
                    />
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        className="p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all text-gray-400 hover:text-white"
                        title="Добавить изображение"
                    >
                        <ImageIcon className="w-5 h-5" />
                    </button>
                    <input
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyPress={handleKeyPress}
                        placeholder="Введите сообщение..."
                        disabled={isLoading}
                        className="flex-1 bg-gray-900/50 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all"
                    />
                    <button
                        onClick={handleSend}
                        disabled={(!input.trim() && !selectedImage) || isLoading}
                        className="bg-purple-600 hover:bg-purple-500 disabled:bg-gray-800 disabled:text-gray-600 text-white rounded-xl p-3 transition-colors shadow-lg shadow-purple-900/20"
                    >
                        <Send className="w-5 h-5" />
                    </button>
                </div>
            </div>
        </div>
    );
}
