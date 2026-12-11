const { app, BrowserWindow, dialog, ipcMain, Menu } = require('electron');
const fs = require('fs');
const path = require('path');

let mainWindow = null;
let pendingOpenFilePath = null;

function extractDryPenArg(argv) {
  for (const arg of argv.slice(1)) {
    if (
      typeof arg === 'string' &&
      !arg.startsWith('-') &&
      arg.toLowerCase().endsWith('.drypen') &&
      fs.existsSync(arg)
    ) {
      return arg;
    }
  }
  return null;
}

pendingOpenFilePath = extractDryPenArg(process.argv);

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    const filePath = extractDryPenArg(argv);
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
      if (filePath) {
        try {
          const content = fs.readFileSync(filePath, 'utf8');
          mainWindow.webContents.send('drypen:open-file', { filePath, content });
        } catch {
          // ignore unreadable arg
        }
      }
    }
  });
}

function getAutosavePath() {
  const dir = path.join(app.getPath('userData'), 'autosave');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, 'recovery.drypen');
}

function createWindow() {
  Menu.setApplicationMenu(null);

  const iconPath = path.join(__dirname, '..', 'assets', 'dry-pen.ico');

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 860,
    minWidth: 960,
    minHeight: 600,
    title: 'Dry-Pen — Hustle Craft',
    backgroundColor: '#0e1013',
    autoHideMenuBar: true,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  const devUrl = process.env.ELECTRON_DEV_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.webContents.on('did-finish-load', () => {
    if (pendingOpenFilePath && mainWindow) {
      try {
        const content = fs.readFileSync(pendingOpenFilePath, 'utf8');
        mainWindow.webContents.send('drypen:open-file', {
          filePath: pendingOpenFilePath,
          content,
        });
      } catch {
        // ignore
      }
      pendingOpenFilePath = null;
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('drypen:save-text', async (_e, { currentPath, defaultName, content, filters }) => {
  let targetPath = currentPath;
  if (!targetPath) {
    const res = await dialog.showSaveDialog(mainWindow, {
      defaultPath: defaultName,
      filters: filters || [{ name: 'Dry-Pen Deck', extensions: ['drypen'] }],
    });
    if (res.canceled || !res.filePath) {
      return { savedPath: currentPath || null, cancelled: true };
    }
    targetPath = res.filePath;
  }
  fs.writeFileSync(targetPath, content, 'utf8');
  return { savedPath: targetPath, cancelled: false };
});

ipcMain.handle('drypen:open-text', async (_e, { filters }) => {
  const res = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: filters || [{ name: 'Dry-Pen Deck', extensions: ['drypen', 'json'] }],
  });
  if (res.canceled || !res.filePaths || res.filePaths.length === 0) {
    return null;
  }
  const filePath = res.filePaths[0];
  const content = fs.readFileSync(filePath, 'utf8');
  return { filePath, content };
});

ipcMain.handle('drypen:save-binary', async (_e, { defaultName, bytes, filters }) => {
  const res = await dialog.showSaveDialog(mainWindow, {
    defaultPath: defaultName,
    filters: filters || [{ name: 'All Files', extensions: ['*'] }],
  });
  if (res.canceled || !res.filePath) {
    return false;
  }
  fs.writeFileSync(res.filePath, Buffer.from(bytes));
  return true;
});

ipcMain.handle('drypen:write-autosave', async (_e, { content }) => {
  fs.writeFileSync(getAutosavePath(), content, 'utf8');
  return true;
});

ipcMain.handle('drypen:read-autosave', async () => {
  const p = getAutosavePath();
  if (!fs.existsSync(p)) return null;
  return fs.readFileSync(p, 'utf8');
});

ipcMain.handle('drypen:set-fullscreen', async (_e, { fullscreen }) => {
  if (mainWindow) {
    mainWindow.setFullScreen(Boolean(fullscreen));
  }
  return true;
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
