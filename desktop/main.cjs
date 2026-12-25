'use strict'
const {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  ipcMain,
  Menu,
  powerMonitor,
  safeStorage,
  session,
  shell,
} = require('electron')
const path = require('node:path')
const os = require('node:os')
const fs = require('node:fs')
const { pathToFileURL } = require('node:url')
const { Storage, atomicWrite, readFile, backup, restore } = require('./storage.cjs')
const { requireThat } = require('./position.cjs')
const { Engine } = require('./engine.cjs')

const testArg = process.argv.find((s) => s.startsWith('--bw-test='))
const testName = testArg?.slice('--bw-test='.length)
if (testArg && !/^[a-zA-Z0-9_-]{1,80}$/.test(testName)) throw Error('Invalid test profile name.')
const fixtures = !!testName && process.argv.includes('--bw-dialog-fixtures')
const data = testName
  ? path.join(os.tmpdir(), 'Boardwise Test ñ', testName)
  : path.join(app.getPath('appData'), 'Boardwise')
fs.mkdirSync(path.join(data, 'Browser'), { recursive: true })
app.setPath('userData', data)
app.setPath('sessionData', path.join(data, 'Browser'))
if (process.platform === 'win32') app.setAppUserModelId('local.boardwise.desktop')
app.enableSandbox()

const base = path.resolve(__dirname, '..')
const documentPath = path.join(base, 'dist', 'index.html')
const entry = pathToFileURL(documentPath).href
const assets = pathToFileURL(path.dirname(documentPath)).href + '/'
const engine = new Engine(
  path.join(app.isPackaged ? process.resourcesPath : base, 'engine', 'stockfish-19-lite-single.js'),
)
let win, store, directory
const MAX_TEXT = 1024 * 1024
const coach = () => new (require('./coach.cjs').Coach)(directory)
const latestPath = () => (directory ? path.join(directory, 'latest.json') : '')
const textCheck = (text) =>
  requireThat(typeof text === 'string' && Buffer.byteLength(text) <= MAX_TEXT, 'Invalid or oversized text.')
const chessFile = (kind) => requireThat(kind === 'pgn' || kind === 'fen', 'Expected PGN or FEN.')

async function fileDialog(extension, writing) {
  if (fixtures) return path.join(data, 'boardwise.' + extension)
  const name = extension === 'json' ? 'Boardwise backup' : extension.toUpperCase()
  const filters = [{ name, extensions: [extension] }]
  if (!writing) {
    const { filePaths } = await dialog.showOpenDialog(win, { filters, properties: ['openFile'] })
    return filePaths[0]
  }
  const { filePath } = await dialog.showSaveDialog(win, { filters, defaultPath: 'Boardwise.' + extension })
  if (!filePath) return
  requireThat(
    path.extname(filePath).toLowerCase() === '.' + extension,
    'Use the .' + extension + ' extension.',
  )
  return filePath
}

const syncKey = path.join(data, 'sync.key')
function ownerKey() {
  const raw = fs.readFileSync(syncKey)
  // Migrate the one-time provisioned file into the OS key store on first use.
  if (/^[0-9A-HJKMNP-TV-Z]{32}$/.test(raw.toString('utf8'))) {
    const code = raw.toString('utf8')
    if (
      safeStorage.isEncryptionAvailable() &&
      (process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text')
    ) {
      atomicWrite(syncKey, safeStorage.encryptString(code))
    }
    return code
  }
  return safeStorage.decryptString(raw)
}

const operations = {
  ownerKey,
  info: () => ({
    data,
    coach: latestPath(),
    hasSyncKey: fs.existsSync(syncKey),
    battery: powerMonitor.isOnBatteryPower(),
    recovered: store.recovered,
  }),
  load: () => store.load(),
  save: (data) => store.save(data),
  reset: (data) => store.save(data, true),
  backup: async (data) => {
    const file = await fileDialog('json', true)
    if (file) backup(file, data)
    return !!file
  },
  restore: async () => {
    const file = await fileDialog('json', false)
    return file ? restore(file) : null
  },
  copy: (text) => {
    textCheck(text)
    if (fixtures) atomicWrite(path.join(data, 'clipboard.txt'), text)
    else clipboard.writeText(text)
  },
  importText: async (kind) => {
    chessFile(kind)
    const file = await fileDialog(kind, false)
    return file ? readFile(file, MAX_TEXT) : null
  },
  exportText: async (kind, text) => {
    chessFile(kind)
    textCheck(text)
    const file = await fileDialog(kind, true)
    if (file) atomicWrite(file, text)
    return !!file
  },
  search: (input) => engine.search(input, powerMonitor.isOnBatteryPower()),
  cancel: (id) => {
    requireThat(typeof id === 'string' && id.length <= 128, 'Invalid search ID.')
    engine.cancel(id)
  },
  saveSnapshot: (snapshot) => coach().save(snapshot),
  latest: () => (directory ? coach().latest() : null),
  deleteSnapshot: () => coach().remove(),
  reply: (raw) => coach().reply(raw),
  openCoach: async () => {
    coach().ensure()
    const error = await shell.openPath(directory)
    requireThat(!error, 'Could not open the coach folder.')
  },
  chooseCoach: async () => {
    const { filePaths } = await dialog.showOpenDialog(win, {
      title: 'Choose where Boardwise should create its Boardwise/Coach folder',
      properties: ['openDirectory', 'createDirectory'],
    })
    if (!filePaths.length) return null
    const folder = path.join(filePaths[0], 'Boardwise', 'Coach')
    store.setFolder(folder)
    directory = folder
    return latestPath()
  },
}

function start() {
  store = new Storage(data)
  directory = store.getFolder()
  if (!directory) {
    try {
      const documents = testName ? path.join(data, 'Documents') : app.getPath('documents')
      if (documents) directory = path.join(documents, 'Boardwise', 'Coach')
    } catch {
      /* User can choose an alternate Documents folder in Coach. */
    }
  }
  const mac = process.platform === 'darwin'
  Menu.setApplicationMenu(
    mac ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null,
  )
  const ses = session.defaultSession
  ses.setPermissionRequestHandler((_contents, _permission, grant) => grant(false))
  ses.setPermissionCheckHandler(() => false)
  ses.webRequest.onBeforeRequest(({ url, method }, respond) => {
    if (
      url === 'https://boardwise-progress.vercel.app/api/sync' &&
      (method === 'OPTIONS' || method === 'POST')
    )
      return respond({ cancel: false })
    respond({ cancel: !(url.startsWith(assets) || url.startsWith('data:')) })
  })
  ses.on('will-download', (event) => event.preventDefault())
  win = new BrowserWindow({
    width: 1366,
    height: 768,
    minWidth: 820,
    minHeight: 540,
    show: false,
    title: 'Boardwise',
    backgroundColor: '#f6f8fa',
    icon: mac ? undefined : path.join(base, 'build', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  for (const event of ['will-navigate', 'will-frame-navigate', 'will-redirect', 'will-attach-webview']) {
    win.webContents.on(event, (e) => e.preventDefault())
  }
  for (const [name, operation] of Object.entries(operations)) {
    ipcMain.handle('bw:' + name, (event, ...args) => {
      requireThat(
        !win.isDestroyed() &&
          event.sender === win.webContents &&
          event.senderFrame &&
          event.senderFrame === win.webContents.mainFrame &&
          event.senderFrame.url === entry,
        'This action is only available to the local Boardwise window.',
      )
      return operation(...args)
    })
  }
  win.webContents.on('render-process-gone', () => {
    engine.close()
    if (!win.isDestroyed()) win.close()
  })
  win.once('ready-to-show', () => {
    if (!testName) win.maximize()
    win.show()
  })
  return win.loadFile(documentPath)
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    if (!win || win.isDestroyed()) return
    if (win.isMinimized()) win.restore()
    win.focus()
  })
  app.on('window-all-closed', () => app.quit())
  app.on('will-quit', () => {
    engine.close()
    store?.close()
  })
  app
    .whenReady()
    .then(start)
    .catch((error) => {
      dialog.showErrorBox('Boardwise could not open', error.message + '\nYour profile is in ' + data)
      app.quit()
    })
}
