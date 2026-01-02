import { useState, useRef, useEffect } from 'react';
import { Send, Trash2, Volume2, ArrowLeft, Brain, MessageCircle } from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';


interface Message {
    role: 'user' | 'assistant';
    content: string;
    imageUrl?: string;
}

interface ChatModeProps {
    onBack: () => void;
}

export function ChatMode({ onBack }: ChatModeProps) {
    const [input, setInput] = useState('');
    const [messages, setMessages] = useState<Message[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);

    // Auto-scroll to bottom
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const handleSend = async () => {
        if (!input.trim() || isLoading) return;

        const userMsg = input;
        setInput('');
        setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
        setIsLoading(true);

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

            const aiMessage: Message = { role: 'assistant', content: response as string };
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
                                <div className="flex space-x-2">
                                    <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" />
                                    <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce delay-100" />
                                    <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce delay-200" />
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Input Area */}
            <div className="border-t border-white/10 backdrop-blur-xl bg-black/80 p-4 pb-6 shrink-0">
                <div className="max-w-4xl mx-auto flex gap-3">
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
                        disabled={!input.trim() || isLoading}
                        className="bg-purple-600 hover:bg-purple-500 disabled:bg-gray-800 disabled:text-gray-600 text-white rounded-xl p-3 transition-colors shadow-lg shadow-purple-900/20"
                    >
                        <Send className="w-5 h-5" />
                    </button>
                </div>
            </div>
        </div>
    );
}
