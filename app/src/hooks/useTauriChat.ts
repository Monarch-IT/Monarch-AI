import { useState, useEffect, useCallback } from 'react';



// Check if Tauri API is available
const isTauriAvailable = () => {
    return typeof window !== 'undefined' && window.__TAURI__ !== undefined;
};

// Dynamic import of Tauri API
const getTauriInvoke = async () => {
    if (!isTauriAvailable()) {
        return null;
    }
    try {
        const { invoke } = await import('@tauri-apps/api/core');
        return invoke;
    } catch (error) {
        console.error('Failed to load Tauri API:', error);
        return null;
    }
};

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
    const [invoke, setInvoke] = useState<typeof import('@tauri-apps/api/core').invoke | null>(null);

    useEffect(() => {
        getTauriInvoke().then((invokeFunc) => {
            if (invokeFunc) {
                setInvoke(() => invokeFunc);
            }
        });
    }, []);

    const loadHistory = useCallback(async () => {
        if (!invoke) {
            console.log('Tauri API not available, skipping history load');
            return;
        }

        try {
            const history = await invoke('get_chat_history', { limit: 50 }) as Message[];
            setMessages(history);
        } catch (error) {
            console.error('Failed to load history:', error);
        }
    }, [invoke]);

    // Define sendMessage first so it can be used by startListening
    const sendMessage = useCallback(async (content: string) => {
        if (!content.trim()) return;

        setIsLoading(true);

        try {
            if (!invoke) {
                throw new Error('Tauri API not available');
            }

            // Process via AI Core
            const response = await invoke('process_voice_command', { text: content }) as any;

            const aiMsg: Message = {
                role: 'ai',
                content: response.text,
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
                content: "Произошла ошибка при обработке команды. Убедитесь, что приложение запущено через Tauri.",
                timestamp: new Date().toISOString()
            };
            setMessages(prev => [...prev, errorMsg]);
        } finally {
            setIsLoading(false);
        }
    }, [invoke]);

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
            const transcript = event.results[0][0].transcript;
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
        if (invoke) {
            loadHistory();
        }
    }, [invoke, loadHistory]);

    return {
        messages,
        sendMessage,
        startListening,
        isLoading,
        isListening
    };
}
