"use strict";
const electron = require("electron");
const path = require("path");
const utils = require("@electron-toolkit/utils");
const child_process = require("child_process");
const util = require("util");
const execAsync = util.promisify(child_process.exec);
function createWindow() {
  const mainWindow = new electron.BrowserWindow({
    width: 1200,
    height: 800,
    show: false,
    frame: false,
    titleBarStyle: "hidden",
    autoHideMenuBar: true,
    backgroundColor: "#0a0a0a",
    webPreferences: {
      preload: path.join(__dirname, "../preload/index.js"),
      sandbox: false,
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true
    }
  });
  mainWindow.on("ready-to-show", () => {
    mainWindow.show();
  });
  mainWindow.webContents.setWindowOpenHandler((details) => {
    electron.shell.openExternal(details.url);
    return { action: "deny" };
  });
  if (utils.is.dev && process.env["ELECTRON_RENDERER_URL"]) {
    mainWindow.loadURL(process.env["ELECTRON_RENDERER_URL"]);
  } else {
    mainWindow.loadFile(path.join(__dirname, "../renderer/index.html"));
  }
}
electron.app.whenReady().then(() => {
  utils.electronApp.setAppUserModelId("com.monarchai.app");
  electron.app.on("browser-window-created", (_, window) => {
    utils.optimizer.watchWindowShortcuts(window);
  });
  createWindow();
  electron.app.on("activate", function() {
    if (electron.BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
electron.app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    electron.app.quit();
  }
});
electron.ipcMain.handle("minimize-window", (event) => {
  const win = electron.BrowserWindow.fromWebContents(event.sender);
  if (win) win.minimize();
});
electron.ipcMain.handle("maximize-window", (event) => {
  const win = electron.BrowserWindow.fromWebContents(event.sender);
  if (win) {
    if (win.isMaximized()) {
      win.unmaximize();
    } else {
      win.maximize();
    }
  }
});
electron.ipcMain.handle("close-window", (event) => {
  const win = electron.BrowserWindow.fromWebContents(event.sender);
  if (win) win.close();
});
electron.ipcMain.handle("open-url", async (_event, url) => {
  try {
    await electron.shell.openExternal(url);
    return true;
  } catch (error) {
    console.error("Failed to open URL:", error);
    return false;
  }
});
electron.ipcMain.handle("launch-desktop-app", async (_event, appPath) => {
  try {
    if (appPath.includes("://")) {
      await electron.shell.openExternal(appPath);
      return true;
    }
    if (!appPath.includes("\\") && !appPath.includes("/")) {
      await execAsync(`start "" "${appPath}"`);
      return true;
    }
    await execAsync(`start "" "${appPath}"`);
    return true;
  } catch (error) {
    console.error("Failed to launch desktop app:", error);
    return false;
  }
});
