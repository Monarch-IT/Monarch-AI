import { Bot, User } from 'lucide-react';
import { cn } from '../lib/utils';
import type { Message } from '../hooks/useTauriChat';
import { useEffect, useRef } from 'react';

interface ChatAreaProps {
    messages: Message[];
}

export function ChatArea({ messages }: ChatAreaProps) {
    const bottomRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    return (
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar bg-gradient-to-b from-bg-primary to-bg-secondary">
            {messages.length === 0 && (
                <div className="flex flex-col items-center justify-center h-full text-center space-y-4">
                    <div className="w-20 h-20 rounded-full bg-purple-600/20 flex items-center justify-center">
                        <Bot size={40} className="text-purple-400" />
                    </div>
                    <h3 className="text-2xl font-bold text-white">Monarch AI</h3>
                    <p className="text-gray-400 max-w-md">
                        Ваш королевский ассистент готов к работе. Начните диалог или используйте голосовые команды.
                    </p>
                </div>
            )}

            {messages.map((msg, idx) => (
                <div
                    key={idx}
                    className={cn(
                        "group flex items-start space-x-4 px-6 py-4 rounded-xl transition-all duration-200",
                        msg.role === 'ai'
                            ? "bg-gradient-to-r from-purple-900/20 to-purple-800/10 border border-purple-500/20 hover:border-purple-500/40"
                            : "bg-bg-tertiary/50 hover:bg-bg-tertiary"
                    )}
                >
                    <div className={cn(
                        "w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 shadow-lg transition-transform group-hover:scale-110",
                        msg.role === 'ai'
                            ? "bg-gradient-to-br from-purple-600 to-purple-800 text-white shadow-purple-500/50"
                            : "bg-bg-secondary text-gray-400"
                    )}>
                        {msg.role === 'ai' ? <Bot size={24} /> : <User size={24} />}
                    </div>

                    <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-3 mb-2">
                            <span className={cn(
                                "font-semibold text-lg",
                                msg.role === 'ai' ? "text-purple-300" : "text-gray-200"
                            )}>
                                {msg.role === 'ai' ? 'Monarch' : 'Вы'}
                            </span>
                            <span className="text-xs text-gray-500">
                                {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                        </div>
                        <p className={cn(
                            "text-base leading-relaxed whitespace-pre-wrap",
                            msg.role === 'ai' ? "text-gray-100" : "text-gray-300"
                        )}>
                            {msg.content}
                        </p>
                    </div>
                </div>
            ))}
            <div ref={bottomRef} />
        </div>
    );
}
