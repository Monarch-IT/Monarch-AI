import { apiService } from '@/services/apiService';
import { audioPlayer } from './audioPlayer';
import { containsKeyword } from './fuzzyMatch';

export interface Command {
  keywords: string[];
  action: () => Promise<void>;
  description: string;
  response?: string;
}

async function speak(text: string) {
  try {
    const audioBuffer = await apiService.textToSpeech(text);
    await audioPlayer.playAudio(audioBuffer);
  } catch (error) {
    console.error('Speech error:', error);
  }
}

export const createCommands = (): Command[] => {
  return [
    // Websites
    {
      keywords: ['открой youtube', 'открой ютуб', 'youtube', 'ютуб'],
      action: async () => {
        window.open('https://youtube.com', '_blank');
        await speak('Открываю YouTube');
      },
      description: 'Открыть YouTube',
      response: 'Открываю YouTube',
    },
    {
      keywords: ['открой google', 'открой гугл', 'google', 'гугл'],
      action: async () => {
        window.open('https://google.com', '_blank');
        await speak('Открываю Google');
      },
      description: 'Открыть Google',
      response: 'Открываю Google',
    },
    {
      keywords: ['открой github', 'гитхаб'],
      action: async () => {
        window.open('https://github.com', '_blank');
        await speak('Открываю GitHub');
      },
      description: 'Открыть GitHub',
      response: 'Открываю GitHub',
    },
    {
      keywords: ['открой вконтакте', 'вконтакте', 'вк'],
      action: async () => {
        window.open('https://vk.com', '_blank');
        await speak('Открываю ВКонтакте');
      },
      description: 'Открыть ВКонтакте',
      response: 'Открываю ВКонтакте',
    },
    {
      keywords: ['открой telegram', 'телеграм'],
      action: async () => {
        window.open('https://web.telegram.org', '_blank');
        await speak('Открываю Telegram');
      },
      description: 'Открыть Telegram',
      response: 'Открываю Telegram',
    },

    // Desktop Applications
    {
      keywords: ['открой chrome', 'открой хром', 'chrome', 'хром'],
      action: async () => {
        const result = await apiService.openApp('chrome');
        if (result.success) {
          await speak('Открываю Chrome');
        } else {
          await speak('Не удалось открыть Chrome');
        }
      },
      description: 'Открыть Chrome',
      response: 'Открываю Chrome',
    },
    {
      keywords: ['открой блокнот', 'блокнот', 'notepad'],
      action: async () => {
        const result = await apiService.openApp('notepad');
        if (result.success) {
          await speak('Открываю блокнот');
        } else {
          await speak('Не удалось открыть блокнот');
        }
      },
      description: 'Открыть блокнот',
      response: 'Открываю блокнот',
    },
    {
      keywords: ['открой калькулятор', 'калькулятор', 'calculator'],
      action: async () => {
        const result = await apiService.openApp('calculator');
        if (result.success) {
          await speak('Открываю калькулятор');
        } else {
          await speak('Не удалось открыть калькулятор');
        }
      },
      description: 'Открыть калькулятор',
      response: 'Открываю калькулятор',
    },
    {
      keywords: ['открой проводник', 'проводник', 'explorer'],
      action: async () => {
        const result = await apiService.openApp('explorer');
        if (result.success) {
          await speak('Открываю проводник');
        } else {
          await speak('Не удалось открыть проводник');
        }
      },
      description: 'Открыть проводник',
      response: 'Открываю проводник',
    },
    {
      keywords: ['открой discord', 'дискорд'],
      action: async () => {
        const result = await apiService.openApp('discord');
        if (result.success) {
          await speak('Открываю Discord');
        } else {
          await speak('Не удалось открыть Discord');
        }
      },
      description: 'Открыть Discord',
      response: 'Открываю Discord',
    },
    {
      keywords: ['открой spotify', 'спотифай'],
      action: async () => {
        const result = await apiService.openApp('spotify');
        if (result.success) {
          await speak('Открываю Spotify');
        } else {
          await speak('Не удалось открыть Spotify');
        }
      },
      description: 'Открыть Spotify',
      response: 'Открываю Spotify',
    },
    {
      keywords: ['открой steam', 'стим'],
      action: async () => {
        const result = await apiService.openApp('steam');
        if (result.success) {
          await speak('Открываю Steam');
        } else {
          await speak('Не удалось открыть Steam');
        }
      },
      description: 'Открыть Steam',
      response: 'Открываю Steam',
    },
    {
      keywords: ['открой vscode', 'открой код', 'visual studio code'],
      action: async () => {
        const result = await apiService.openApp('vscode');
        if (result.success) {
          await speak('Открываю Visual Studio Code');
        } else {
          await speak('Не удалось открыть Visual Studio Code');
        }
      },
      description: 'Открыть VS Code',
      response: 'Открываю Visual Studio Code',
    },

    // Utility commands
    {
      keywords: ['поиск', 'найди', 'найти'],
      action: async () => {
        await speak('Что найти?');
        const query = prompt('Что найти?');
        if (query) {
          window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, '_blank');
          await speak(`Ищу ${query}`);
        }
      },
      description: 'Поиск в Google',
      response: 'Что найти?',
    },
    {
      keywords: ['погода', 'weather'],
      action: async () => {
        window.open('https://yandex.ru/pogoda', '_blank');
        await speak('Открываю прогноз погоды');
      },
      description: 'Открыть прогноз погоды',
      response: 'Открываю прогноз погоды',
    },
    {
      keywords: ['почта', 'mail', 'gmail'],
      action: async () => {
        window.open('https://mail.google.com', '_blank');
        await speak('Открываю почту');
      },
      description: 'Открыть Gmail',
      response: 'Открываю почту',
    },
    {
      keywords: ['время', 'time', 'который час'],
      action: async () => {
        const time = new Date().toLocaleTimeString('ru-RU');
        await speak(`Текущее время: ${time}`);
      },
      description: 'Показать текущее время',
      response: 'Текущее время',
    },
    {
      keywords: ['дата', 'date', 'какое число'],
      action: async () => {
        const date = new Date().toLocaleDateString('ru-RU');
        await speak(`Сегодня: ${date}`);
      },
      description: 'Показать текущую дату',
      response: 'Текущая дата',
    },
  ];
};

export const processCommand = async (transcript: string, commands: Command[]): Promise<boolean> => {
  const lowerTranscript = transcript.toLowerCase();
  
  for (const command of commands) {
    for (const keyword of command.keywords) {
      // Используем fuzzy matching с расстоянием Левенштейна
      if (containsKeyword(lowerTranscript, keyword, 0.7)) {
        console.log(`Matched keyword "${keyword}" in transcript "${transcript}"`);
        await command.action();
        return true;
      }
    }
  }
  
  return false;
};
