// Service for AI command processing (Mock/Simple Logic)

export class AIService {
    async processCommand(text: string): Promise<string> {
        const lowerText = text.toLowerCase();

        // Basic command matching
        if (lowerText.includes('привет') || lowerText.includes('здравствуй')) {
            return 'Привет! Как я могу помочь вам сегодня?';
        }

        if (lowerText.includes('как дела')) {
            return 'У меня всё отлично, спасибо! Готова к работе.';
        }

        if (lowerText.includes('открой') || lowerText.includes('запусти')) {
            // This will be handled by the UI to trigger app launcher logic if needed, 
            // but here we just acknowledge.
            return `Пытаюсь открыть то, что вы просили: ${text.replace('открой', '').replace('запусти', '').trim()}`;
        }

        if (lowerText.includes('время') || lowerText.includes('который час')) {
            return `Сейчас ${new Date().toLocaleTimeString()}`;
        }

        // Default response (Mocking an AI response)
        return `Вы сказали: "${text}". Я пока учусь понимать сложные команды, но я стараюсь!`;
    }
}

export const aiService = new AIService();
