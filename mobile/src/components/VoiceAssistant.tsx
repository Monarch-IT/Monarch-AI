import { useState, useEffect } from 'react'
import { Capacitor } from '@capacitor/core'
import { SpeechRecognition } from '@capacitor-community/speech-recognition'
import { TextToSpeech } from '@capacitor/text-to-speech'
import { Haptics, ImpactStyle } from '@capacitor/haptics'
import { Mic, MicOff } from 'lucide-react'

export default function VoiceAssistant() {
    const [isListening, setIsListening] = useState(false)
    const [transcript, setTranscript] = useState('')
    const [response, setResponse] = useState('')
    const [isAvailable, setIsAvailable] = useState(false)

    useEffect(() => {
        // Check if speech recognition is available
        if (Capacitor.isNativePlatform()) {
            SpeechRecognition.available().then(result => {
                setIsAvailable(result.available)
            })
        }
    }, [])

    const startListening = async () => {
        if (!isAvailable) return

        try {
            // Request permissions
            const { speechRecognition } = await SpeechRecognition.requestPermissions()

            if (speechRecognition === 'granted') {
                // Haptic feedback
                await Haptics.impact({ style: ImpactStyle.Light })

                // Start listening
                await SpeechRecognition.start({
                    language: 'ru-RU',
                    maxResults: 1,
                    prompt: 'Говорите...',
                    partialResults: true,
                    popup: false
                })

                setIsListening(true)

                // Listen for results
                SpeechRecognition.addListener('partialResults', (data: any) => {
                    if (data.matches && data.matches.length > 0) {
                        setTranscript(data.matches[0])
                    }
                })
            }
        } catch (error) {
            console.error('Speech recognition error:', error)
        }
    }

    const stopListening = async () => {
        try {
            await SpeechRecognition.stop()
            setIsListening(false)

            // Haptic feedback
            await Haptics.impact({ style: ImpactStyle.Medium })

            // Process command
            if (transcript) {
                processCommand(transcript)
            }
        } catch (error) {
            console.error('Stop listening error:', error)
        }
    }

    const processCommand = async (command: string) => {
        // TODO: Send to cloud backend for processing
        console.log('Processing command:', command)

        // Mock response
        const mockResponse = `Вы сказали: ${command}`
        setResponse(mockResponse)

        // Speak response
        await speak(mockResponse)
    }

    const speak = async (text: string) => {
        try {
            await TextToSpeech.speak({
                text,
                lang: 'ru-RU',
                rate: 1.0,
                pitch: 1.0,
                volume: 1.0
            })
        } catch (error) {
            console.error('TTS error:', error)
        }
    }

    return (
        <div className="voice-assistant">
            <div className="transcript-box">
                {transcript && (
                    <div className="transcript">
                        <p>{transcript}</p>
                    </div>
                )}
                {response && (
                    <div className="response">
                        <p>{response}</p>
                    </div>
                )}
            </div>

            <button
                className={`mic-button ${isListening ? 'listening' : ''}`}
                onClick={isListening ? stopListening : startListening}
                disabled={!isAvailable}
            >
                {isListening ? <MicOff size={48} /> : <Mic size={48} />}
            </button>

            {!isAvailable && (
                <p className="error">Голосовой ввод недоступен на этом устройстве</p>
            )}
        </div>
    )
}
