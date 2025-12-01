// Sound utility for playing Jarvis-style voice responses
type SoundType = 'ok' | 'greet' | 'run' | 'not_found' | 'thanks' | 'ready';
type VoicePack = 'jarvis-og' | 'jarvis-remake';

class SoundPlayer {
    private voicePack: VoicePack = 'jarvis-remake';

    setVoicePack(pack: VoicePack) {
        this.voicePack = pack;
    }

    async play(soundType: SoundType) {
        try {
            // Get random variant for sounds with multiple versions
            let filename: string = soundType;
            if (soundType === 'ok' || soundType === 'greet') {
                const variant = Math.floor(Math.random() * 4) + 1; // 1-4
                filename = `${soundType}${variant}`;
            }

            const audio = new Audio(`/sounds/${this.voicePack}/${filename}.wav`);
            audio.volume = 0.7;
            await audio.play();
        } catch (error) {
            console.error('Failed to play sound:', error);
        }
    }

    playCustom(filename: string) {
        try {
            const audio = new Audio(`/sounds/${this.voicePack}/${filename}`);
            audio.volume = 0.7;
            audio.play();
        } catch (error) {
            console.error('Failed to play custom sound:', error);
        }
    }
}

export const soundPlayer = new SoundPlayer();
