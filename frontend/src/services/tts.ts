// Service for handling Text-to-Speech using ElevenLabs API

const ELEVENLABS_API_URL = 'https://api.elevenlabs.io/v1/text-to-speech';
// Default voice ID (Rachel) - can be changed
const DEFAULT_VOICE_ID = '21m00Tcm4TlvDq8ikWAM';

export class TTSService {
    private apiKey: string = ''; // Should be set by user or env
    private audioContext: AudioContext | null = null;

    constructor() {
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }

    setApiKey(key: string) {
        this.apiKey = key;
    }

    async speak(text: string, voiceId: string = DEFAULT_VOICE_ID): Promise<void> {
        if (!this.apiKey) {
            console.warn('ElevenLabs API key not set. Using browser fallback.');
            this.speakFallback(text);
            return;
        }

        try {
            const response = await fetch(`${ELEVENLABS_API_URL}/${voiceId}`, {
                method: 'POST',
                headers: {
                    'Accept': 'audio/mpeg',
                    'Content-Type': 'application/json',
                    'xi-api-key': this.apiKey
                },
                body: JSON.stringify({
                    text: text,
                    model_id: "eleven_multilingual_v2",
                    voice_settings: {
                        stability: 0.5,
                        similarity_boost: 0.5
                    }
                })
            });

            if (!response.ok) {
                throw new Error(`ElevenLabs API error: ${response.statusText}`);
            }

            const arrayBuffer = await response.arrayBuffer();
            await this.playAudio(arrayBuffer);

        } catch (error) {
            console.error('TTS Error:', error);
            this.speakFallback(text);
        }
    }

    private async playAudio(arrayBuffer: ArrayBuffer) {
        if (!this.audioContext) return;

        try {
            const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
            const source = this.audioContext.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(this.audioContext.destination);
            source.start(0);
        } catch (error) {
            console.error('Error playing audio:', error);
        }
    }

    private speakFallback(text: string) {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'ru-RU';
        window.speechSynthesis.speak(utterance);
    }
}

export const ttsService = new TTSService();
