import { useState, useEffect } from 'react';
import { Mic, Send, StopCircle } from 'lucide-react';
import { cn } from '../lib/utils';



interface InputAreaProps {
    onSendMessage: (content: string) => void;
    isLoading: boolean;
}

export function InputArea({ onSendMessage, isLoading }: InputAreaProps) {
    const [input, setInput] = useState('');
    const [isListening, setIsListening] = useState(false);
    const [recognition, setRecognition] = useState<any>(null);

    useEffect(() => {
        if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
            // @ts-ignore
            const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
            const recog = new SpeechRecognition();
            recog.continuous = false;
            recog.interimResults = false;
            recog.lang = 'ru-RU';

            recog.onresult = (event: any) => {
                const transcript = event.results[0][0].transcript;
                setInput(transcript);
                onSendMessage(transcript);
                setIsListening(false);
            };

            recog.onerror = (event: any) => {
                console.error('Speech recognition error', event.error);
                setIsListening(false);
            };

            recog.onend = () => {
                setIsListening(false);
            };

            setRecognition(recog);
        }
    }, [onSendMessage]);

    const toggleListening = () => {
        if (isListening) {
            recognition?.stop();
        } else {
            recognition?.start();
            setIsListening(true);
        }
    };

    const handleSend = () => {
        if (input.trim()) {
            onSendMessage(input);
            setInput('');
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    return (
        <div className="p-4 bg-bg-primary border-t border-white/5 flex flex-col items-center gap-4">
            {/* Main Monarch Button */}
            <button
                onClick={toggleListening}
                className={cn(
                    "relative w-16 h-16 rounded-full flex items-center justify-center transition-all duration-300 group",
                    isListening ? "bg-accent shadow-glow-strong scale-110" : "bg-bg-secondary hover:bg-bg-tertiary hover:scale-105 shadow-glow"
                )}
            >
                <div className={cn(
                    "absolute inset-0 rounded-full border-2 border-accent opacity-0 transition-opacity duration-500",
                    isListening ? "animate-ping opacity-50" : "group-hover:opacity-30"
                )} />

                {isListening ? (
                    <StopCircle className="w-8 h-8 text-white animate-pulse" />
                ) : (
                    <Mic className="w-8 h-8 text-accent group-hover:text-white transition-colors" />
                )}
            </button>

            <div className="text-text-muted text-sm font-medium animate-pulse">
                {isListening ? "Слушаю..." : "Нажмите, чтобы говорить"}
            </div>

            {/* Text Input Fallback (Hidden by default or small) */}
            <div className="w-full max-w-2xl flex items-center gap-2 bg-bg-secondary rounded-full px-4 py-2 border border-white/5 focus-within:border-accent/50 transition-colors">
                <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Или введите сообщение..."
                    className="flex-1 bg-transparent border-none outline-none text-text-normal placeholder-text-muted/50"
                    disabled={isLoading}
                />
                <button
                    onClick={handleSend}
                    disabled={!input.trim() || isLoading}
                    className="p-2 text-accent hover:text-white transition-colors disabled:opacity-50"
                >
                    <Send size={20} />
                </button>
            </div>
        </div>
    );
}
