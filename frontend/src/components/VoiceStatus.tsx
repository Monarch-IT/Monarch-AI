import { Mic, MicOff } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface VoiceStatusProps {
  isListening: boolean;
  isAwake: boolean;
  transcript: string;
  onToggle: () => void;
}

export const VoiceStatus = ({ isListening, isAwake, transcript, onToggle }: VoiceStatusProps) => {
  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-4 z-50">
      <Button
        onClick={onToggle}
        size="lg"
        className={`rounded-full w-16 h-16 transition-all duration-300 ${
          isListening 
            ? 'bg-primary hover:bg-primary/90 shadow-lg shadow-primary/50' 
            : 'bg-muted hover:bg-muted/90'
        }`}
      >
        {isListening ? <Mic size={28} /> : <MicOff size={28} />}
      </Button>

      {isListening && (
        <div className="bg-card/80 backdrop-blur-md border border-border rounded-lg px-6 py-3 max-w-md">
          <div className="flex items-center gap-3">
            <div className={`w-3 h-3 rounded-full ${
              isAwake ? 'bg-primary animate-pulse' : 'bg-muted'
            }`} />
            <div>
              <div className="text-sm font-medium text-foreground">
                {isAwake ? 'Слушаю команду...' : 'Ожидаю "Монарх"...'}
              </div>
              {transcript && (
                <div className="text-xs text-muted-foreground mt-1">
                  {transcript}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="text-center text-sm text-muted-foreground">
        <div>Скажите "Монарх" для активации</div>
        <div className="text-xs mt-1 opacity-70">Затем произнесите команду</div>
      </div>
    </div>
  );
};
