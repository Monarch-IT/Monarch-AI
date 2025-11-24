export { };

declare global {
    interface Window {
        __TAURI__?: any;
        webkitSpeechRecognition?: any;
        SpeechRecognition?: any;
    }
}
