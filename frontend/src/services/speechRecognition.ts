// Service for handling speech recognition using Web Speech API

export class SpeechRecognitionService {
    private recognition: SpeechRecognition | null = null;
    private isListening: boolean = false;
    private onResultCallback: ((text: string) => void) | null = null;
    private onEndCallback: (() => void) | null = null;

    constructor() {
        if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            this.recognition = new SpeechRecognition();
            this.recognition.continuous = false;
            this.recognition.interimResults = false;
            this.recognition.lang = 'ru-RU'; // Default to Russian as per previous context

            this.recognition.onresult = (event: SpeechRecognitionEvent) => {
                const transcript = event.results[0][0].transcript;
                if (this.onResultCallback) {
                    this.onResultCallback(transcript);
                }
            };

            this.recognition.onend = () => {
                this.isListening = false;
                if (this.onEndCallback) {
                    this.onEndCallback();
                }
            };

            this.recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
                console.error('Speech recognition error', event.error);
                this.isListening = false;
                if (this.onEndCallback) {
                    this.onEndCallback();
                }
            };
        } else {
            console.error('Speech recognition not supported in this browser');
        }
    }

    start(onResult: (text: string) => void, onEnd: () => void) {
        if (this.recognition && !this.isListening) {
            this.onResultCallback = onResult;
            this.onEndCallback = onEnd;
            try {
                this.recognition.start();
                this.isListening = true;
            } catch (error) {
                console.error('Failed to start recognition:', error);
            }
        }
    }

    stop() {
        if (this.recognition && this.isListening) {
            this.recognition.stop();
            this.isListening = false;
        }
    }
}

export const speechService = new SpeechRecognitionService();
