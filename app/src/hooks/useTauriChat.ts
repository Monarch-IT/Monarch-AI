import { useState, useEffect, useCallback } from 'react';
import { invoke } from '@tauri-apps/api/core';

export interface Message {
    id?: number;
    role: 'user' | 'ai';
    content: string;
    timestamp: string;
}

export function useTauriChat() {
    const [messages, setMessages] = useState<Message[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    const loadHistory = useCallback(async () => {
        try {
            const history = await invoke<Message[]>('get_chat_history', { limit: 50 });
            setMessages(history);
        } catch (error) {
            console.error('Failed to load history:', error);
        }
    }, []);

    const sendMessage = useCallback(async (content: string) => {
        if (!content.trim()) return;

        const userMsg: Message = {
            role: 'user',
            content,
            timestamp: new Date().toISOString()
        };

        setMessages(prev => [...prev, userMsg]);
        setIsLoading(true);

        try {
            // Save user message
            await invoke('save_chat_message', { role: 'user', content });

            // Mock AI response for now (replace with actual backend call later)
            // In a real app, you might send this to the Node.js backend or handle it in Rust
            let aiResponse = "Я получил ваше сообщение: " + content;

            if (content.toLowerCase().includes('привет')) {
                aiResponse = "Привет! Я Монарх, ваш AI ассистент.";
            }

            // Speak response
            await invoke('system_speak', { text: aiResponse });

            const aiMsg: Message = {
                role: 'ai',
                content: aiResponse,
                timestamp: new Date().toISOString()
            };

            setMessages(prev => [...prev, aiMsg]);
            await invoke('save_chat_message', { role: 'ai', content: aiResponse });

        } catch (error) {
            console.error('Error sending message:', error);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        loadHistory();
    }, [loadHistory]);

    return {
        messages,
        sendMessage,
        isLoading
    };
}
