import { Mic } from 'lucide-react';
import { ParticleNetwork } from './ParticleNetwork';

interface HomePageProps {
    onStartChat: () => void;
    isListening?: boolean;
    onStartListening?: () => void;
}

export function HomePage({ onStartChat, isListening, onStartListening }: HomePageProps) {
    const handleMicClick = () => {
        if (onStartListening) {
            onStartListening();
        } else {
            onStartChat();
        }
    };

    return (
        <div className="relative w-full h-full overflow-hidden">
            {/* Particle Network Background */}
            <ParticleNetwork />

            {/* Content */}
            <div className="relative z-10 flex flex-col items-center justify-center h-full">
                {/* Main Title */}
                <h1 className="text-8xl font-bold text-white mb-4 tracking-wider">
                    MONARCH
                </h1>

                {/* Subtitle */}
                <p className="text-xl text-purple-300 mb-16">
                    {isListening ? "Слушаю..." : "Голосовой ассистент нового поколения"}
                </p>

                {/* Microphone Button */}
                <button
                    onClick={handleMicClick}
                    className="relative group"
                    aria-label="Activate voice assistant"
                >
                    {/* Pulse animation rings */}
                    <div className={`absolute inset-0 rounded-full bg-purple-500 ${isListening ? 'opacity-50 animate-ping' : 'opacity-20 animate-ping'}`} />
                    <div className={`absolute inset-0 rounded-full bg-purple-500 ${isListening ? 'opacity-60 animate-pulse' : 'opacity-30 animate-pulse'}`} />

                    {/* Main button */}
                    <div className={`relative w-24 h-24 rounded-full flex items-center justify-center shadow-2xl shadow-purple-500/50 transition-transform group-hover:scale-110 ${isListening ? 'bg-purple-500' : 'bg-gradient-to-br from-purple-600 to-purple-800'}`}>
                        <Mic className={`w-12 h-12 text-white ${isListening ? 'animate-bounce' : ''}`} />
                    </div>
                </button>

                {/* Hint Text */}
                <p className="mt-8 text-sm text-gray-400">
                    {isListening ? "Говорите команду..." : "Скажите \"Монарх\" для активации"}
                </p>
            </div>
        </div>
    );
}
