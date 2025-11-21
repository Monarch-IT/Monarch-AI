"use strict";
const electron = require("electron");
electron.contextBridge.exposeInMainWorld("electronAPI", {
  minimizeWindow: () => electron.ipcRenderer.invoke("minimize-window"),
  maximizeWindow: () => electron.ipcRenderer.invoke("maximize-window"),
  closeWindow: () => electron.ipcRenderer.invoke("close-window"),
  openUrl: (url) => electron.ipcRenderer.invoke("open-url", url),
  launchDesktopApp: (path) => electron.ipcRenderer.invoke("launch-desktop-app", path)
});
console.log("Preload script loaded");
