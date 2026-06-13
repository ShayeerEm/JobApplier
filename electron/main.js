const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron')
const path = require('path')
const { spawn } = require('child_process')
const http = require('http')

const isDev = process.env.NODE_ENV !== 'production'
const BACKEND_PORT = 8765
const RENDERER_PORT = 5173

let mainWindow = null
let backendProcess = null

// ── Backend lifecycle ────────────────────────────────────────────────────────

function findPython() {
  const candidates = ['python3', 'python', path.join(process.resourcesPath || '', 'python', 'bin', 'python3')]
  return candidates[0] // simplified; real app would check each
}

async function startBackend() {
  const backendDir = isDev
    ? path.join(__dirname, '..', 'backend')
    : path.join(process.resourcesPath, 'backend')

  const python = findPython()

  return new Promise((resolve, reject) => {
    backendProcess = spawn(python, ['-m', 'uvicorn', 'main:app', '--host', '127.0.0.1', '--port', String(BACKEND_PORT)], {
      cwd: backendDir,
      env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
    })

    backendProcess.stdout.on('data', (data) => {
      const text = data.toString()
      console.log('[backend]', text.trim())
      if (text.includes('Application startup complete')) resolve()
    })

    backendProcess.stderr.on('data', (data) => {
      const text = data.toString()
      console.error('[backend-err]', text.trim())
      // uvicorn logs to stderr too, so also check here
      if (text.includes('Application startup complete')) resolve()
    })

    backendProcess.on('error', (err) => {
      console.error('Failed to start backend:', err)
      reject(err)
    })

    backendProcess.on('exit', (code) => {
      if (code !== 0) console.error(`Backend exited with code ${code}`)
    })

    // Timeout fallback — try polling
    setTimeout(() => pollBackend(resolve, reject), 3000)
  })
}

function pollBackend(resolve, reject, attempts = 0) {
  if (attempts > 20) {
    reject(new Error('Backend did not start in time'))
    return
  }
  const req = http.get(`http://127.0.0.1:${BACKEND_PORT}/api/health`, (res) => {
    if (res.statusCode === 200) resolve()
    else setTimeout(() => pollBackend(resolve, reject, attempts + 1), 500)
  })
  req.on('error', () => setTimeout(() => pollBackend(resolve, reject, attempts + 1), 500))
  req.end()
}

function stopBackend() {
  if (backendProcess) {
    backendProcess.kill('SIGTERM')
    backendProcess = null
  }
}

// ── Window ───────────────────────────────────────────────────────────────────

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1300,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    titleBarStyle: 'hidden',
    trafficLightPosition: { x: -100, y: -100 }, // hide macOS traffic lights (we use custom)
    backgroundColor: '#0E1110',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
    show: false,
    frame: false,
  })

  // Load the frontend
  if (isDev) {
    mainWindow.loadURL(`http://localhost:${RENDERER_PORT}`)
    mainWindow.webContents.openDevTools({ mode: 'detach' })
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

// ── IPC handlers ─────────────────────────────────────────────────────────────

ipcMain.handle('window:minimize', () => mainWindow?.minimize())
ipcMain.handle('window:maximize', () => {
  if (mainWindow?.isMaximized()) mainWindow.unmaximize()
  else mainWindow?.maximize()
})
ipcMain.handle('window:close', () => {
  stopBackend()
  mainWindow?.close()
})

ipcMain.handle('dialog:openFile', async (_, opts) => {
  const result = await dialog.showOpenDialog(mainWindow, opts)
  return result
})

ipcMain.handle('dialog:saveFile', async (_, opts) => {
  const result = await dialog.showSaveDialog(mainWindow, opts)
  return result
})

ipcMain.handle('shell:openExternal', (_, url) => {
  shell.openExternal(url)
})

ipcMain.handle('app:getVersion', () => app.getVersion())

// ── App lifecycle ─────────────────────────────────────────────────────────────

app.whenReady().then(async () => {
  // Start backend before showing window
  try {
    await startBackend()
    console.log('Backend started successfully')
  } catch (err) {
    console.error('Backend failed to start:', err.message)
    // Still show the window — user can run backend manually
  }

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  stopBackend()
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', () => {
  stopBackend()
})
