import { useState, useCallback } from 'react';
import { ParticleField } from '@/components/ParticleField';
import { StarCrown } from '@/components/StarCrown';
import { VoiceStatus } from '@/components/VoiceStatus';
import { ChatMode } from '@/components/ChatMode';
import { useVoiceRecognition } from '@/hooks/useVoiceRecognition';
import { useAIChat } from '@/hooks/useAIChat';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { MessageSquare, Mic } from 'lucide-react';

const Index = () => {
  const { toast } = useToast();
  const [mode, setMode] = useState<'voice' | 'chat'>('voice');
  
  // Фоновый чат для обработки голосовых команд
  const { sendMessage } = useAIChat();

  const handleWakeWord = useCallback(() => {
    toast({
      title: "Монарх активирован",
      description: "Слушаю вашу команду...",
      duration: 2000,
    });
  }, [toast]);

  const handleVoiceCommand = useCallback(async (command: string) => {
    console.log('🎤 Голосовая команда получена:', command);
    console.log('📤 Отправляю в фоновый чат...');
    // Отправляем команду в фоновый чат для обработки (с озвучкой ответа)
    await sendMessage(command, true);
    console.log('✅ Команда отправлена в фоновый чат');
  }, [sendMessage]);

  const {
    isListening,
    isAwake,
    transcript,
    audioData,
    start,
    stop,
  } = useVoiceRecognition({
    wakeWord: 'монарх',
    onWakeWordDetected: handleWakeWord,
    onCommand: handleVoiceCommand, // Команды теперь обрабатываются через фоновый чат
  });

  const handleToggle = () => {
    if (isListening) {
      stop();
    } else {
      start();
    }
  };

  if (mode === 'chat') {
    return (
      <>
        <ChatMode />
        <Button
          onClick={() => setMode('voice')}
          className="fixed top-4 right-4 z-50"
          variant="outline"
          size="icon"
        >
          <Mic className="w-5 h-5" />
        </Button>
      </>
    );
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      <ParticleField />
      <StarCrown audioData={audioData} isListening={isAwake} />
      
      <Button
        onClick={() => setMode('chat')}
        className="fixed top-4 right-4 z-50"
        variant="outline"
        size="icon"
      >
        <MessageSquare className="w-5 h-5" />
      </Button>

      <div className="relative z-10 flex items-center justify-center min-h-screen">
        <div className="text-center space-y-6 px-4">
          <h1 className="text-6xl font-bold text-foreground tracking-wider animate-fade-in">
            MONARCH
          </h1>
          <p className="text-xl text-muted-foreground animate-fade-in" style={{ animationDelay: '0.2s' }}>
            Голосовой ассистент нового поколения
          </p>
        </div>
      </div>

      <VoiceStatus
        isListening={isListening}
        isAwake={isAwake}
        transcript={transcript}
        onToggle={handleToggle}
      />
    </div>
  );
};

export default Index;
