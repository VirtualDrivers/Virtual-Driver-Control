import { execFile } from 'child_process'
import { app, BrowserWindow, desktopCapturer, dialog, ipcMain, Menu, nativeImage, nativeTheme, screen, session, shell, Tray } from 'electron'
import { writeFileSync } from 'fs'
import os from 'os'
import { join } from 'path'
import { promisify } from 'util'
import { setActiveLocale, t } from '@shared/i18n'
import type { DriverStatus, DriverStatusLevel, PageId, WindowPresentation } from '@shared/types'
import { registerIpc } from './ipc'
import { AudioService } from './services/audio-service'
import { DisplayService } from './services/display-service'
import { DriverService } from './services/driver-service'
import { InstallerService } from './services/installer-service'
import { LogService } from './services/log-service'
import { PipeClient } from './services/pipe-client'
import { PrefsService } from './services/prefs-service'
import { SettingsService } from './services/settings-service'
import { trayMenu } from './tray-menu'

const HEARTBEAT_INTERVAL_MS = 5_000
const execFileAsync = promisify(execFile)

const RESOURCES_DIR = join(__dirname, '../../resources')

// Taskbar/window icon mirrors driver health: normal when the pipe answers,
// yellow when the device or driver files are present, red when missing.
const STATUS_ICONS: Record<DriverStatusLevel, string> = {
  online: join(RESOURCES_DIR, 'VirtualDisplayDriver.ico'),
  'installed-offline': join(RESOURCES_DIR, 'VDD_Yellow.ico'),
  'files-only': join(RESOURCES_DIR, 'VDD_Yellow.ico'),
  'not-installed': join(RESOURCES_DIR, 'VDD_Red.ico'),
  unknown: join(RESOURCES_DIR, 'VDD_Red.ico')
}

let currentIconLevel = ''

function updateStatusIcon(level: DriverStatusLevel): void {
  if (level === currentIconLevel) return
  const icon = nativeImage.createFromPath(STATUS_ICONS[level] ?? STATUS_ICONS.unknown)
  mainWindow?.setIcon(icon)
  tray?.setImage(icon)
  tray?.setToolTip(t('tray.tooltip', { status: statusLabel(level) }))
  currentIconLevel = level
}

const STATUS_KEYS: Record<DriverStatusLevel, Parameters<typeof t>[0]> = {
  online: 'tray.status.online',
  'installed-offline': 'tray.status.installedOffline',
  'files-only': 'tray.status.filesOnly',
  'not-installed': 'tray.status.notInstalled',
  unknown: 'tray.status.unknown'
}

function statusLabel(level: DriverStatusLevel): string {
  return t(STATUS_KEYS[level] ?? 'tray.status.unknown')
}

// Mica needs Windows 11 22H2+; everywhere else we fall back to a solid Fluent base.
const supportsMica = process.platform === 'win32' && Number(os.release().split('.')[2] ?? 0) >= 22621

/**
 * Relaunches the app elevated through a single UAC prompt. Returns false when
 * the prompt is declined. A .cmd launcher preserves the dev-server URL so the
 * elevated instance still gets HMR during development.
 */
async function relaunchElevated(): Promise<boolean> {
  const lines = ['@echo off', `cd /d "${process.cwd()}"`]
  for (const key of ['ELECTRON_RENDERER_URL', 'NODE_ENV']) {
    const value = process.env[key]
    if (value) lines.push(`set "${key}=${value}"`)
  }
  const args = process.argv
    .slice(1)
    .map((a) => `"${a}"`)
    .join(' ')
  lines.push(`start "" "${process.execPath}" ${args}`)

  const cmdPath = join(app.getPath('temp'), `vdd-elevate-${Date.now()}.cmd`)
  writeFileSync(cmdPath, lines.join('\r\n'), 'utf8')
  try {
    await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-Command', `Start-Process -FilePath '${cmdPath}' -Verb RunAs -WindowStyle Hidden`],
      { windowsHide: true, timeout: 120_000 }
    )
    return true
  } catch {
    // UAC declined
    return false
  }
}

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let quitting = false
let menuOpening = false
let trayBusy = false
let trayResult = ''
let unsavedSettings = false
let selectedPage: PageId = 'dashboard'
let latestStatus: DriverStatus | null = null
let heartbeatBusy = false

const prefs = new PrefsService()
const pipe = new PipeClient()
const settings = new SettingsService(() => prefs.getBaseDir())
const driver = new DriverService(pipe, { getBaseDir: () => prefs.getBaseDir() })
const logs = new LogService(pipe, () => prefs.getBaseDir())
const installer = new InstallerService(
  () => prefs.getBaseDir(),
  () => driver.isAdmin(),
  (progress) => send('push:install-progress', progress)
)
const audio = new AudioService()
const displays = new DisplayService()

function send(channel: string, payload: unknown): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload)
  }
}

function presentation(): WindowPresentation {
  return { trayAvailable: tray !== null, trayOnly: tray !== null && prefs.get().trayOnly, page: selectedPage }
}

function openControl(page: PageId): void {
  if (trayBusy) return
  selectedPage = page
  send('push:window-presentation', presentation())
  if (!mainWindow) {
    createWindow(true)
    return
  }
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

function setTrayOnly(enabled: boolean): void {
  if (!tray || trayBusy || presentation().trayOnly === enabled) return
  prefs.set({ trayOnly: enabled })
  if (!enabled) {
    mainWindow?.setSkipTaskbar(false)
    openControl('dashboard')
    return
  }
  mainWindow?.hide()
  mainWindow?.setSkipTaskbar(true)
  send('push:window-presentation', presentation())
  tray.displayBalloon({ title: 'Virtual Driver Control', content: t('tray.balloon') })
}

async function runTrayAction(
  pending: string,
  success: string,
  action: () => Promise<{ ok: boolean; error?: string; rebootRequired?: boolean }>
): Promise<void> {
  if (trayBusy || !presentation().trayOnly || unsavedSettings || mainWindow?.isVisible()) return
  trayBusy = true
  trayResult = pending
  try {
    const result = await action()
    if (!result.ok) throw new Error(result.error || t('tray.tryAgain'))
    trayResult = result.rebootRequired ? t('tray.restartWindows', { message: success }) : success
    send('push:tray-config-changed', undefined)
  } catch (error) {
    trayResult = t('tray.actionFailed')
    void dialog.showMessageBox({
      type: 'error',
      title: 'Virtual Driver Control',
      message: t('tray.driverActionFailed'),
      detail: error instanceof Error ? error.message : String(error)
    })
  } finally {
    trayBusy = false
    void heartbeat()
  }
}

async function openTrayMenu(): Promise<void> {
  if (menuOpening || !tray) return
  menuOpening = true
  try {
    const { trayOnly } = presentation()
    const saved = trayOnly ? await settings.load() : undefined
    const canRunAction = !trayBusy && !unsavedSettings && !mainWindow?.isVisible()
    const menu = trayMenu({
      trayOnly,
      busy: trayBusy,
      settings: saved?.settings,
      canChangeDriver: canRunAction && !!saved?.settings && latestStatus?.pipeConnected === true,
      canRestartDriver: canRunAction && latestStatus?.devicePresent === true,
      status: statusLabel(latestStatus?.level ?? 'unknown'),
      result: unsavedSettings ? t('tray.saveOrDiscard') : trayResult,
      open: openControl,
      setMode: setTrayOnly,
      setCount: (count) => {
        if (count === saved?.settings?.monitors.count) return
        void runTrayAction(t('tray.changingCount'), t('tray.countSet', { count }), () => pipe.setDisplayCount(count))
      },
      toggle: (command, enabled, name) => {
        void runTrayAction(
          t('tray.applyingName', { name }),
          `${name} ${t(enabled ? 'common.enabled' : 'common.disabled')}`,
          () => pipe.setToggle(command, enabled)
        )
      },
      restart: () => {
        void runTrayAction(t('tray.restartingDriver'), t('tray.driverRestarted'), () => installer.restartDevice('display'))
      },
      quit: () => app.quit()
    })
    tray?.popUpContextMenu(Menu.buildFromTemplate(menu))
  } finally {
    menuOpening = false
  }
}

function registerTray(): void {
  if (process.platform === 'win32') {
    try {
      const icon = nativeImage.createFromPath(STATUS_ICONS.unknown)
      if (!icon.isEmpty()) {
        tray = new Tray(icon)
        tray.on('right-click', () => void openTrayMenu())
        // The tooltip belongs to the tray, so it can only be localized once the
        // tray exists - force a refresh instead of the constructor placeholder.
        currentIconLevel = ''
        updateStatusIcon(latestStatus?.level ?? 'unknown')
      }
    } catch {
      tray?.destroy()
      tray = null
    }
  }
  ipcMain.handle('window:presentation', (event) => event.sender === mainWindow?.webContents ? presentation() : undefined)
  ipcMain.handle('window:tray-only', (event, enabled: unknown) => {
    if (event.sender === mainWindow?.webContents && typeof enabled === 'boolean') setTrayOnly(enabled)
  })
  ipcMain.on('window:unsaved-settings', (event, dirty: unknown) => {
    if (event.sender === mainWindow?.webContents) unsavedSettings = dirty === true
  })
}

function createWindow(showRequested = false): void {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize
  mainWindow = new BrowserWindow({
    width: Math.min(1320, width),
    height: Math.min(860, height),
    minWidth: Math.min(1000, width),
    minHeight: Math.min(640, height),
    frame: false,
    show: false,
    skipTaskbar: presentation().trayOnly,
    ...(supportsMica ? { backgroundMaterial: 'mica' as const } : { backgroundColor: '#202020' }),
    icon: STATUS_ICONS[latestStatus?.level ?? 'online'],
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      additionalArguments: [
        `--vdd-backdrop=${supportsMica ? 'mica' : 'solid'}`,
        `--vdd-system-locale=${app.getLocale()}`
      ]
    }
  })

  mainWindow.on('ready-to-show', () => {
    // Re-assert the material - it can fail to apply on frameless windows
    // when only passed through the constructor.
    if (supportsMica) mainWindow?.setBackgroundMaterial('mica')
    if (showRequested || !presentation().trayOnly) mainWindow?.show()
  })
  mainWindow.on('close', (event) => {
    if (!quitting && presentation().trayOnly) {
      event.preventDefault()
      mainWindow?.hide()
    }
  })
  mainWindow.on('maximize', () => send('push:maximized', true))
  mainWindow.on('unmaximize', () => send('push:maximized', false))
  mainWindow.on('closed', () => {
    mainWindow = null
  })

  // All external navigation goes through the system browser.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  mainWindow.webContents.on('will-navigate', (event) => event.preventDefault())

  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) {
    void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

/** Re-resolves the UI language and refreshes the tray tooltip. */
function applyLocale(): void {
  setActiveLocale(prefs.resolveLocale(app.getLocale()))
  currentIconLevel = ''
  updateStatusIcon(latestStatus?.level ?? 'unknown')
}

async function heartbeat(): Promise<void> {
  if (heartbeatBusy) return
  heartbeatBusy = true
  try {
    const status = await driver.status()
    latestStatus = status
    updateStatusIcon(status.level)
    send('push:status', status)
  } finally {
    heartbeatBusy = false
  }
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow && !presentation().trayOnly) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(async () => {
    // Ask for elevation up front so the driver folder, VDDPATH registry and
    // device operations all work without per-operation prompts. Declining
    // keeps the app fully usable as a standard user.
    if (!(await driver.isAdmin())) {
      app.releaseSingleInstanceLock()
      if (await relaunchElevated()) {
        if (app.isPackaged) {
          app.exit(0)
        }
        // In dev the parent must stay alive (windowless) so the Vite dev
        // server keeps running for the elevated instance.
        return
      }
      app.requestSingleInstanceLock()
    }

    // Translate UI strings for the Windows locale unless the user picked one.
    applyLocale()

    // Mica's tint follows nativeTheme - align it with the saved app theme.
    nativeTheme.themeSource = prefs.get().theme

    registerIpc({ pipe, settings, driver, logs, prefs, installer, audio, displays }, () => mainWindow, applyLocale)

    // The driver reads vdd_settings.xml from its VDDPATH registry value -
    // follow it so the app always edits the file the driver actually loads,
    // and seed the folder with defaults when it does not exist yet.
    void prefs.syncBaseDirWithDriver().then(() => settings.ensureDefaults())

    // Microphone capture powers the audio router; everything else stays denied.
    session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
      callback(permission === 'media')
    })
    // getDisplayMedia with system audio loopback ("System audio" route source).
    session.defaultSession.setDisplayMediaRequestHandler((_request, callback) => {
      desktopCapturer
        .getSources({ types: ['screen'] })
        .then((sources) => callback({ video: sources[0], audio: 'loopback' }))
        .catch(() => callback({}))
    })

    displays.watch(() => {
      void displays.layout().then((layout) => send('push:displays', layout))
    })

    logs.on('events', (events) => send('push:logs', events))
    pipe.on('result', (result) =>
      send('push:pipe-activity', {
        command: result.command,
        ok: result.ok,
        durationMs: result.durationMs,
        at: Date.now()
      })
    )

    logs.start()
    logs.appInfo(t('main.appStarted'))

    registerTray()
    createWindow()

    void heartbeat()
    setInterval(() => void heartbeat(), HEARTBEAT_INTERVAL_MS)

    app.on('activate', () => {
      if (!mainWindow && !presentation().trayOnly) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    logs.stop()
    app.quit()
  })
  app.on('before-quit', () => {
    quitting = true
    logs.stop()
    tray?.destroy()
    tray = null
  })
}
