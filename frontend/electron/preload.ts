import { contextBridge, ipcRenderer } from 'electron';

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
    minimizeWindow: () => ipcRenderer.invoke('minimize-window'),
    maximizeWindow: () => ipcRenderer.invoke('maximize-window'),
    closeWindow: () => ipcRenderer.invoke('close-window'),
    openUrl: (url: string) => ipcRenderer.invoke('open-url', url),
    launchDesktopApp: (path: string) => ipcRenderer.invoke('launch-desktop-app', path),
});

console.log('Preload script loaded');
