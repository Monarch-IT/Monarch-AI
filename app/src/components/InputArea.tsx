import { Mic, Send } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { cn } from '../lib/utils';

interface InputAreaProps {
    onSend: (text: string) => void;
    disabled?: boolean;
}

export function InputArea({ onSend, disabled }: InputAreaProps) {
    const [input, setInput] = useState('');
    const [isListening, setIsListening] = useState(false);
    const recognitionRef = useRef<any>(null);

    useEffect(() => {
        if ('webkitSpeechRecognition' in window) {
            // @ts-ignore
            const recognition = new webkitSpeechRecognition();
            recognition.continuous = false;
            recognition.lang = 'ru-RU';

            recognition.onresult = (event: any) => {
                const text = event.results[0][0].transcript;
                setInput(text);
                handleSend(text);
            };

            recognition.onend = () => {
                setIsListening(false);
            };

            recognitionRef.current = recognition;
        }
    }, []);

    const handleSend = (text: string = input) => {
        if (!text.trim() || disabled) return;
        onSend(text);
        setInput('');
    };

    const toggleMic = () => {
        if (!recognitionRef.current) return;

        if (isListening) {
            recognitionRef.current.stop();
        } else {
            recognitionRef.current.start();
            setIsListening(true);
        }
    };

    return (
        <div className="p-4 bg-bg-primary pb-6">
            <div className="bg-bg-secondary rounded-lg p-2 flex items-center gap-2">
                <button
                    onClick={toggleMic}
                    className={cn(
                        "p-2 rounded-full transition-all hover:text-white",
                        isListening ? "text-red-500 animate-pulse bg-red-500/10" : "text-text-muted"
                    )}
                >
                    <Mic className="w-5 h-5" />
                </button>

                <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                    placeholder="Написать сообщение #general-chat"
                    className="flex-1 bg-transparent border-none outline-none text-text-normal placeholder:text-text-muted"
                    disabled={disabled}
                />

                <button
                    onClick={() => handleSend()}
                    disabled={!input.trim() || disabled}
                    className="p-2 text-text-muted hover:text-accent transition-colors disabled:opacity-50"
                >
                    <Send className="w-5 h-5" />
                </button>
            </div>
        </div>
    );
}
