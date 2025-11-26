import { Mic, MicOff } from 'lucide-react';

interface VoiceStatusProps {
    isListening: boolean;
    isAwake: boolean;
    transcript: string;
    onToggle: () => void;
}

export const VoiceStatus = ({ isListening, isAwake, transcript, onToggle }: VoiceStatusProps) => {
    return (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-4 z-50 w-full max-w-md px-4">
            <button
                onClick={onToggle}
                className={`rounded-full w-16 h-16 flex items-center justify-center transition-all duration-300 shadow-lg ${isListening
                        ? 'bg-purple-600 hover:bg-purple-500 shadow-purple-500/50'
                        : 'bg-gray-800 hover:bg-gray-700 border border-gray-700'
                    }`}
            >
                {isListening ? <Mic size={28} className="text-white" /> : <MicOff size={28} className="text-gray-400" />}
            </button>

            {isListening && (
                <div className="bg-gray-900/80 backdrop-blur-md border border-purple-500/30 rounded-lg px-6 py-3 w-full max-w-sm animate-in slide-in-from-bottom-4 fade-in duration-300">
                    <div className="flex items-center gap-3">
                        <div className={`w-3 h-3 rounded-full shrink-0 ${isAwake ? 'bg-purple-500 animate-pulse' : 'bg-gray-500'
                            }`} />
                        <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-white">
                                {isAwake ? 'Слушаю команду...' : 'Ожидаю "Монарх"...'}
                            </div>
                            {transcript && (
                                <div className="text-xs text-purple-200/70 mt-1 truncate">
                                    {transcript}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            <div className="text-center text-sm text-gray-400">
                <div>Скажите "Монарх" для активации</div>
                <div className="text-xs mt-1 opacity-70">Затем произнесите команду</div>
            </div>
        </div>
    );
};
