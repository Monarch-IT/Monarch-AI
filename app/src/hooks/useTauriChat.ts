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
    const [isListening, setIsListening] = useState(false);

    const loadHistory = useCallback(async () => {
        try {
            const history = await invoke('get_chat_history', { limit: 50 }) as Message[];
            setMessages(history);
        } catch (error) {
            console.error('Failed to load history:', error);
        }
    }, []);

    useEffect(() => {
        loadHistory();
    }, [loadHistory]);

    // Define sendMessage first so it can be used by startListening
    const sendMessage = useCallback(async (content: string) => {
        if (!content.trim()) return;

        setIsLoading(true);

        try {
            // Process via AI Core - returns AiResponse { text, action }
            const response = await invoke('process_voice_command', { input: content }) as any;

            const aiMsg: Message = {
                role: 'ai',
                content: response.text || response, // Handle both new and old format
                timestamp: new Date().toISOString()
            };

            setMessages(prev => [...prev, aiMsg]);

            // Handle Learning Mode
            if (response.action && response.action.type_ === 'propose_learning') {
                console.log("AI requested learning for:", response.action.data);
                // Future: Trigger UI modal to teach AI
            }

        } catch (error) {
            console.error('Error processing message:', error);
            const errorMsg: Message = {
                role: 'ai',
                content: "Произошла ошибка при обработке команды: " + (error as Error).message,
                timestamp: new Date().toISOString()
            };
            setMessages(prev => [...prev, errorMsg]);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const startListening = useCallback(() => {
        if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
            console.error('Speech recognition not supported');
            // Fallback to mock if not supported (e.g. for testing)
            // Or just alert user
            alert("Голосовой ввод не поддерживается в этом окружении.");
            return;
        }

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        const recognition = new SpeechRecognition();

        recognition.lang = 'ru-RU'; // Set language to Russian
        recognition.continuous = false;
        recognition.interimResults = false;

        recognition.onstart = () => {
            setIsListening(true);
        };

        recognition.onend = () => {
            setIsListening(false);
        };

        recognition.onresult = async (event: any) => {
            const rawTranscript = event.results[0][0].transcript;
            // Remove trailing punctuation (period, comma, etc.)
            const transcript = rawTranscript.replace(/[.,!?;:]+$/g, '').trim();
            console.log('Recognized:', transcript);

            if (transcript) {
                // Add user message
                const userMsg: Message = {
                    role: 'user',
                    content: transcript,
                    timestamp: new Date().toISOString()
                };
                setMessages(prev => [...prev, userMsg]);

                // Process the command
                await sendMessage(transcript);
            }
        };

        recognition.onerror = (event: any) => {
            console.error('Speech recognition error:', event.error);
            setIsListening(false);
        };

        recognition.start();
    }, [sendMessage]);


    useEffect(() => {
        loadHistory();
    }, [loadHistory]);

    return {
        messages,
        sendMessage,
        startListening,
        isLoading,
        isListening
    };
}
