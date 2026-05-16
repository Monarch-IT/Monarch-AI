import { invoke as tauriInvoke } from '@tauri-apps/api/core';

/**
 * Safe wrapper for Tauri invoke that handles non-Tauri environments (like browsers)
 * without throwing "Cannot read properties of undefined" errors.
 */
export async function invoke<T>(command: string, args?: Record<string, any>): Promise<T | null> {
    try {
        // Check if we are running inside Tauri
        if (window && (window as any).__TAURI_INTERNALS__) {
            return await tauriInvoke<T>(command, args);
        } else {
            console.warn(`[Tauri Mock] Command "${command}" called in non-Tauri environment with args:`, args);
            
            // Return mock data for specific commands if needed
            if (command === 'get_chat_history') return [] as any;
            if (command === 'atlas_query_knowledge_final') return [] as any;
            if (command === 'get_screen_resolution') return [1920, 1080] as any;
            
            return null;
        }
    } catch (error) {
        console.error(`[Tauri Invoke Error] Command "${command}" failed:`, error);
        return null;
    }
}
