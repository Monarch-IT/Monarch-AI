const API_BASE_URL = 'http://localhost:3001';

export interface TTSRequest {
  text: string;
  voiceId?: string;
}

export interface AppOpenRequest {
  appName: string;
}

export interface CommandRequest {
  command: string;
}

export const apiService = {
  async textToSpeech(text: string, voiceId?: string): Promise<ArrayBuffer> {
    const response = await fetch(`${API_BASE_URL}/api/tts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text, voiceId }),
    });

    if (!response.ok) {
      throw new Error(`TTS request failed: ${response.statusText}`);
    }

    return await response.arrayBuffer();
  },

  async openApp(appName: string): Promise<{ success: boolean; message?: string; error?: string }> {
    const response = await fetch(`${API_BASE_URL}/api/open-app`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ appName }),
    });

    return await response.json();
  },

  async executeCommand(command: string): Promise<{ success: boolean; output?: string; error?: string }> {
    const response = await fetch(`${API_BASE_URL}/api/execute`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ command }),
    });

    return await response.json();
  },

  async getVoices(): Promise<any[]> {
    const response = await fetch(`${API_BASE_URL}/api/voices`);
    const data = await response.json();
    return data.voices;
  },

  async checkHealth(): Promise<boolean> {
    try {
      const response = await fetch(`${API_BASE_URL}/health`);
      return response.ok;
    } catch {
      return false;
    }
  },
};
