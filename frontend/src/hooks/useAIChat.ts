import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { AIMode } from '@/components/AIMode';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  imageUrl?: string;
}

export const useAIChat = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [currentMode, setCurrentMode] = useState<AIMode>('chat');

  const sendMessage = async (text: string, speakResponse = false, mode?: AIMode, action?: string) => {
    if (!text.trim()) return;

    try {
      setIsLoading(true);
      console.log('💬 Отправка сообщения в AI:', text, 'speakResponse:', speakResponse);
      
      const activeMode = mode || currentMode;
      
      // Add user message to chat
      const userMessage: Message = { role: 'user', content: text };
      setMessages(prev => [...prev, userMessage]);

      // Send to AI
      console.log('🚀 Вызов edge function chat-ai...');
      const { data, error } = await supabase.functions.invoke('chat-ai', {
        body: { 
          message: text,
          history: messages,
          mode: activeMode,
          action: action
        }
      });

      if (error) {
        console.error('❌ Ошибка от chat-ai:', error);
        throw error;
      }
      
      console.log('📨 Получен ответ от AI:', data);

      if (data) {

        if (data.type === 'image') {
          // Handle image generation
          const imageMessage: Message = {
            role: 'assistant',
            content: data.content,
            imageUrl: data.imageUrl
          };
          setMessages(prev => [...prev, imageMessage]);
          toast.success('Изображение сгенерировано!');
        } else if (data.type === 'tool_calls') {
          // Handle tool calls
          for (const result of data.results) {
            if (result.tool === 'open_website') {
              window.open(result.url, '_blank');
              toast.success(result.message);
            } else if (result.tool === 'search_web') {
              const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(result.query)}`;
              window.open(searchUrl, '_blank');
              toast.success(result.message);
            } else if (result.tool === 'generate_image') {
              // Trigger image generation
              await sendMessage(result.prompt, false, activeMode, 'generate_image');
              return; // Exit early as we're recursively calling
            } else {
              toast.info(result.message);
            }
            
            // Add tool result to messages
            const toolMessage: Message = { 
              role: 'assistant', 
              content: result.message 
            };
            setMessages(prev => [...prev, toolMessage]);
          }
        } else if (data.type === 'text') {
          // Add assistant response to chat
          const assistantMessage: Message = { 
            role: 'assistant', 
            content: data.content 
          };
          setMessages(prev => [...prev, assistantMessage]);
          
          // Play audio if provided
          if (data.audio) {
            console.log('Playing audio response from ElevenLabs');
            try {
              const audioData = Uint8Array.from(atob(data.audio), c => c.charCodeAt(0));
              const audioBlob = new Blob([audioData], { type: 'audio/mpeg' });
              const audioUrl = URL.createObjectURL(audioBlob);
              const audio = new Audio(audioUrl);
              
              audio.onended = () => URL.revokeObjectURL(audioUrl);
              await audio.play();
            } catch (audioError) {
              console.error('Error playing audio:', audioError);
              // Fallback to TTS if audio playback fails and speakResponse is true
              if (speakResponse) {
                await speakText(data.content);
              }
            }
          } else if (speakResponse) {
            // Use backup TTS if no audio provided
            await speakText(data.content);
          }
        }
      }
    } catch (error) {
      console.error('Error sending message:', error);
      toast.error('Не удалось отправить сообщение');
      setMessages(prev => prev.slice(0, -1)); // Remove user message on error
    } finally {
      setIsLoading(false);
    }
  };

  const speakText = async (text: string) => {
    try {
      // Добавляем подтверждающую фразу если её еще нет
      const speechText = text.startsWith('Выполняю, сэр') ? text : `Выполняю, сэр. ${text}`;
      console.log('🔊 Generating speech for:', speechText.substring(0, 50));
      
      const { data, error } = await supabase.functions.invoke('tts', {
        body: { text: speechText },
      });

      if (error) {
        console.error('TTS error:', error);
        throw error;
      }

      if (!data) {
        console.error('No audio data received');
        return;
      }

      console.log('✅ Audio received, playing...');
      
      // Создаем Blob из ArrayBuffer или Uint8Array
      const audioBlob = data instanceof Blob ? data : new Blob([data], { type: 'audio/mpeg' });
      const audioUrl = URL.createObjectURL(audioBlob);
      const audio = new Audio(audioUrl);
      
      audio.onended = () => {
        URL.revokeObjectURL(audioUrl);
      };

      await audio.play();
      console.log('✅ Audio playing');
    } catch (error) {
      console.error('❌ Error in text-to-speech:', error);
    }
  };

  const clearMessages = () => {
    setMessages([]);
  };

  const setMode = (mode: AIMode) => {
    setCurrentMode(mode);
    toast.info(`Переключено на режим: ${mode}`);
  };

  return { 
    messages, 
    sendMessage, 
    clearMessages, 
    isLoading, 
    currentMode,
    setMode
  };
};
