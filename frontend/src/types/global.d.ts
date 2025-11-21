export {};

declare global {
  interface Window {
    electronAPI?: {
      openApp: (appName: string) => Promise<{ success: boolean; app?: string; error?: string }>;
      executeCommand: (command: string) => Promise<{ success: boolean; output?: string; error?: string }>;
    };
  }
}
