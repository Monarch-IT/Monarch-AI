// Type definitions for Electron API exposed via preload script
export interface ElectronAPI {
    minimizeWindow: () => Promise<void>;
    maximizeWindow: () => Promise<void>;
    closeWindow: () => Promise<void>;
    openUrl: (url: string) => Promise<boolean>;
    launchDesktopApp: (path: string) => Promise<boolean>;
}

declare global {
    interface Window {
        electronAPI: ElectronAPI;
    }
}

export { };
