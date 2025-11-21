import { useEffect, useRef, useState, useCallback } from 'react';

interface UseVoiceRecognitionOptions {
  wakeWord: string;
  onWakeWordDetected: () => void;
  onCommand: (command: string) => void;
}

export const useVoiceRecognition = ({
  wakeWord,
  onWakeWordDetected,
  onCommand,
}: UseVoiceRecognitionOptions) => {
  const [isListening, setIsListening] = useState(false);
  const [isAwake, setIsAwake] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [audioData, setAudioData] = useState<Uint8Array>();
  
  const recognitionRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext>();
  const analyserRef = useRef<AnalyserNode>();
  const animationFrameRef = useRef<number>();

  // Initialize audio analysis
  const initAudioAnalysis = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const audioContext = new AudioContext();
      const analyser = audioContext.createAnalyser();
      const source = audioContext.createMediaStreamSource(stream);
      
      analyser.fftSize = 256;
      source.connect(analyser);
      
      audioContextRef.current = audioContext;
      analyserRef.current = analyser;

      const updateAudioData = () => {
        if (!analyserRef.current) return;
        
        const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(dataArray);
        setAudioData(dataArray);
        
        animationFrameRef.current = requestAnimationFrame(updateAudioData);
      };

      updateAudioData();
    } catch (error) {
      console.error('Error accessing microphone:', error);
    }
  }, []);


  useEffect(() => {
    // Check if browser supports speech recognition
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      console.error('Speech recognition not supported');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'ru-RU';

    recognition.onstart = () => {
      setIsListening(true);
      initAudioAnalysis();
    };

    recognition.onresult = (event: any) => {
      const current = event.resultIndex;
      const transcriptText = event.results[current][0].transcript.toLowerCase().trim();
      const isFinal = event.results[current].isFinal;
      
      console.log('🎤 Speech recognized:', transcriptText, 'isFinal:', isFinal, 'isAwake:', isAwake);
      setTranscript(transcriptText);

      // Check for wake word
      if (!isAwake && transcriptText.includes(wakeWord.toLowerCase())) {
        console.log('🔔 Wake word detected!');
        setIsAwake(true);
        onWakeWordDetected();
        setTranscript('');
        return;
      }

      // If awake and final result, process command
      if (isAwake && isFinal) {
        console.log('✅ Processing final command:', transcriptText);
        onCommand(transcriptText);
        setIsAwake(false);
        setTranscript('');
      }
    };

    recognition.onerror = (event: any) => {
      // Игнорируем ошибку "aborted" - это нормально при остановке
      if (event.error !== 'aborted') {
        console.error('Speech recognition error:', event.error);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      if (recognitionRef.current) {
        recognition.start(); // Auto-restart
      }
    };

    recognitionRef.current = recognition;

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [wakeWord, isAwake, onWakeWordDetected, onCommand, initAudioAnalysis]);

  const start = useCallback(() => {
    if (recognitionRef.current && !isListening) {
      recognitionRef.current.start();
    }
  }, [isListening]);

  const stop = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      setIsAwake(false);
    }
  }, []);

  return {
    isListening,
    isAwake,
    transcript,
    audioData,
    start,
    stop,
  };
};
