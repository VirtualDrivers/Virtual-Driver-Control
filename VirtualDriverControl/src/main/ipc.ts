import { BrowserWindow, dialog, ipcMain, nativeTheme, shell } from 'electron'
import { t } from '@shared/i18n'
import { MAX_STATIC_DESKTOP_REENCODE_COUNT } from '@shared/types'
import type { AppPreferences, ManagedDriverId, PipeToggleCommand, VddSettings } from '@shared/types'
import type { AudioService } from './services/audio-service'
import type { DisplayService } from './services/display-service'
import type { DriverService } from './services/driver-service'
import type { InstallerService } from './services/installer-service'
import type { LogService } from './services/log-service'
import type { PipeClient } from './services/pipe-client'
import type { PrefsService } from './services/prefs-service'
import type { SettingsService } from './services/settings-service'

const TOGGLE_COMMANDS: ReadonlySet<string> = new Set([
  'HDRPLUS',
  'SDR10',
  'CUSTOMEDID',
  'PREVENTSPOOF',
  'CEAOVERRIDE',
  'HARDWARECURSOR',
  'LOGGING',
  'LOG_DEBUG'
])

const QUERY_COMMANDS: ReadonlySet<string> = new Set(['D3DDEVICEGPU', 'IDDCXVERSION', 'GETASSIGNEDGPU', 'GETALLGPUS', 'GETSETTINGS', 'PING', 'GETIDDCXFEATURES'])

/** Raw console commands: known verbs only, conservative charset for arguments. */
const RAW_COMMAND_PATTERN = /^[A-Za-z0-9_]+(?: [A-Za-z0-9_." -]{1,100})?$/

export interface IpcServices {
  pipe: PipeClient
  settings: SettingsService
  driver: DriverService
  logs: LogService
  prefs: PrefsService
  installer: InstallerService
  audio: AudioService
  displays: DisplayService
}

function assertDriverId(value: unknown): asserts value is ManagedDriverId {
  if (value !== 'display' && value !== 'audio') throw new Error(t('error.unknownDriver'))
}

export function registerIpc(
  services: IpcServices,
  getWindow: () => BrowserWindow | null,
  onPrefsChanged?: (prefs: AppPreferences) => void
): void {
  const { pipe, settings, driver, logs, prefs, installer, audio, displays } = services

  // --- Pipe -----------------------------------------------------------------
  ipcMain.handle('pipe:ping', () => pipe.ping())

  ipcMain.handle('pipe:set-display-count', (_e, count: unknown) => {
    const n = Number(count)
    if (!Number.isFinite(n) || n < 0 || n > 16) throw new Error(t('error.displayCountRange'))
    return pipe.setDisplayCount(n)
  })

  ipcMain.handle('pipe:toggle', (_e, name: unknown, value: unknown) => {
    if (typeof name !== 'string' || !TOGGLE_COMMANDS.has(name)) throw new Error(t('error.unknownToggle'))
    return pipe.setToggle(name as PipeToggleCommand, value === true)
  })

  ipcMain.handle('pipe:set-gpu', (_e, name: unknown) => {
    if (typeof name !== 'string' || name.trim().length === 0) throw new Error(t('error.gpuName'))
    return pipe.setGpu(name.trim())
  })

  ipcMain.handle('pipe:query', (_e, command: unknown) => {
    if (typeof command !== 'string' || !QUERY_COMMANDS.has(command)) throw new Error(t('error.unknownQuery'))
    return pipe.send(command)
  })

  ipcMain.handle('pipe:send-raw', (_e, command: unknown) => {
    if (typeof command !== 'string') throw new Error(t('error.commandString'))
    const trimmed = command.trim()
    if (trimmed.length === 0 || trimmed.length > 127) throw new Error(t('error.commandLength'))
    if (!RAW_COMMAND_PATTERN.test(trimmed)) throw new Error(t('error.commandCharset'))
    return pipe.send(trimmed)
  })

  ipcMain.handle('pipe:get-driver-settings', () => pipe.getDriverSettings())
  ipcMain.handle('pipe:get-iddcx-features', () => pipe.getIddCxFeatures())
  ipcMain.handle('pipe:set-reencode-count', (_e, count: unknown) => {
    assertReencodeCount(count)
    return pipe.setReencodeCount(count)
  })

  // --- vdd_settings.xml -------------------------------------------------------
  ipcMain.handle('settings:load', () => settings.load())

  ipcMain.handle('settings:save', (_e, value: unknown) => {
    assertSettingsShape(value)
    return settings.save(value)
  })

  ipcMain.handle('settings:preview', (_e, value: unknown) => {
    assertSettingsShape(value)
    return settings.serialize(value)
  })

  ipcMain.handle('settings:raw', () => settings.rawXml())
  ipcMain.handle('settings:backups', () => settings.listBackups())

  ipcMain.handle('settings:restore', (_e, fileName: unknown) => {
    if (typeof fileName !== 'string') throw new Error(t('error.backupName'))
    return settings.restoreBackup(fileName)
  })

  ipcMain.handle('settings:save-monitor-profile', (_e, xml: unknown, bytes: unknown) => {
    if (typeof xml !== 'string' || !xml.includes('<IddCxMonitorConfig>')) throw new Error(t('error.monitorProfile'))
    const edidBytes = bytes instanceof Uint8Array ? bytes : bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : undefined
    return settings.saveMonitorProfile(xml, edidBytes)
  })

  ipcMain.handle('settings:import-display-id', async () => {
    const options: Electron.OpenDialogOptions = {
      title: t('main.importDisplayIdTitle'),
      filters: [{ name: t('main.displayIdBinary'), extensions: ['bin'] }],
      properties: ['openFile']
    }
    const window = getWindow()
    const selection = await (window ? dialog.showOpenDialog(window, options) : dialog.showOpenDialog(options))
    return selection.canceled || !selection.filePaths[0] ? null : settings.importDisplayId(selection.filePaths[0])
  })

  // --- Driver / system --------------------------------------------------------
  ipcMain.handle('driver:status', (_e, force: unknown) => driver.status(force === true))
  ipcMain.handle('driver:gpus', () => driver.gpus())
  ipcMain.handle('driver:iddcx-version', () => driver.iddcxVersion())
  ipcMain.handle('system:info', () => driver.systemInfo())

  // --- Driver lifecycle (download / install / uninstall / restart) -------------
  ipcMain.handle('installer:latest-release', (_e, driverId: unknown) => {
    assertDriverId(driverId)
    return installer.latestRelease(driverId)
  })
  ipcMain.handle('installer:device-state', (_e, driverId: unknown) => {
    assertDriverId(driverId)
    return installer.deviceState(driverId)
  })
  ipcMain.handle('installer:install', (_e, driverId: unknown, instances: unknown) => {
    assertDriverId(driverId)
    const n = instances === undefined ? 1 : Number(instances)
    if (!Number.isFinite(n) || n < 1 || n > 4) throw new Error(t('error.instancesRange'))
    return installer.downloadAndInstall(driverId, n)
  })
  ipcMain.handle('installer:uninstall', (_e, driverId: unknown) => {
    assertDriverId(driverId)
    return installer.uninstall(driverId)
  })
  ipcMain.handle('installer:restart-device', (_e, driverId: unknown) => {
    assertDriverId(driverId)
    return installer.restartDevice(driverId)
  })
  ipcMain.handle('installer:set-instances', (_e, driverId: unknown, count: unknown) => {
    assertDriverId(driverId)
    const n = Number(count)
    if (!Number.isFinite(n) || n < 1 || n > 4) throw new Error(t('error.instancesRange'))
    return installer.setInstances(driverId, n)
  })
  ipcMain.handle('installer:test-signing', () => installer.testSigningEnabled())
  ipcMain.handle('installer:set-test-signing', (_e, enabled: unknown) => installer.setTestSigning(enabled === true))

  // --- Windows audio endpoints ---------------------------------------------------
  ipcMain.handle('audio:endpoints', () => audio.listEndpoints())
  ipcMain.handle('audio:set-default', (_e, id: unknown) => {
    if (typeof id !== 'string') throw new Error(t('error.endpointId'))
    return audio.setDefaultEndpoint(id)
  })
  ipcMain.handle('audio:set-volume', (_e, id: unknown, volume: unknown) => {
    if (typeof id !== 'string') throw new Error(t('error.endpointId'))
    const v = Number(volume)
    if (!Number.isFinite(v) || v < 0 || v > 1) throw new Error(t('error.volumeRange'))
    return audio.setVolume(id, v)
  })
  ipcMain.handle('audio:set-mute', (_e, id: unknown, muted: unknown) => {
    if (typeof id !== 'string') throw new Error(t('error.endpointId'))
    return audio.setMute(id, muted === true)
  })

  // --- Display layout --------------------------------------------------------------
  ipcMain.handle('system:displays', () => displays.layout())

  // --- Logs --------------------------------------------------------------------
  ipcMain.handle('logs:recent', () => logs.recent())

  // --- Preferences --------------------------------------------------------------
  ipcMain.handle('prefs:get', () => prefs.get())
  ipcMain.handle('prefs:set', (_e, patch: unknown) => {
    if (typeof patch !== 'object' || patch === null) throw new Error(t('error.invalidPrefs'))
    // baseDir changes must go through prefs:set-base-dir so the driver's
    // VDDPATH registry value always stays in sync.
    const rest = { ...(patch as Partial<AppPreferences>) }
    delete rest.baseDir
    delete rest.trayOnly
    const next = prefs.set(rest)
    // Keep the Mica backdrop tint in step with the in-app theme.
    nativeTheme.themeSource = next.theme
    onPrefsChanged?.(next)
    return next
  })
  ipcMain.handle('prefs:set-base-dir', async (_e, baseDir: unknown) => {
    if (typeof baseDir !== 'string' || baseDir.trim().length === 0) throw new Error(t('error.pathRequired'))
    const result = await prefs.setBaseDir(baseDir)
    // Seed the new location with defaults so the driver finds a config there.
    if (result.ok) await settings.ensureDefaults()
    return result
  })

  // --- Shell ----------------------------------------------------------------------
  ipcMain.handle('shell:open-external', (_e, url: unknown) => {
    if (typeof url !== 'string' || !/^https:\/\//.test(url)) throw new Error(t('error.httpsOnly'))
    return shell.openExternal(url)
  })

  ipcMain.handle('shell:open-path', (_e, which: unknown) => {
    const base = prefs.getBaseDir()
    const targets: Record<string, string> = {
      base,
      logs: `${base}\\Logs`,
      backups: `${base}\\Backups`,
      edid: `${base}\\EDID`
    }
    const target = typeof which === 'string' ? targets[which] : undefined
    if (!target) throw new Error(t('error.unknownFolder'))
    return shell.openPath(target)
  })

  // --- Window controls --------------------------------------------------------------
  ipcMain.on('window:minimize', () => getWindow()?.minimize())
  ipcMain.on('window:maximize-toggle', () => {
    const win = getWindow()
    if (!win) return
    if (win.isMaximized()) win.unmaximize()
    else win.maximize()
  })
  ipcMain.on('window:close', () => getWindow()?.close())
}

function assertReencodeCount(count: unknown): asserts count is number {
  if (typeof count !== 'number' || !Number.isInteger(count) || count < 0 || count > MAX_STATIC_DESKTOP_REENCODE_COUNT) {
    throw new Error(t('error.reencodeRange', { max: MAX_STATIC_DESKTOP_REENCODE_COUNT }))
  }
}

function assertSettingsShape(value: unknown): asserts value is VddSettings {
  if (typeof value !== 'object' || value === null) throw new Error(t('error.settingsObject'))
  const v = value as Record<string, unknown>
  for (const key of [
    'monitors',
    'gpu',
    'global',
    'resolutions',
    'logging',
    'colour',
    'cursor',
    'edid',
    'iddCx',
    'edidIntegration',
    'hdrAdvanced',
    'autoResolutions',
    'colorAdvanced'
  ]) {
    if (!(key in v)) throw new Error(t('error.settingsMissing', { key }))
  }
  if (!Array.isArray(v.resolutions)) throw new Error(t('error.resolutionsArray'))
  const iddCx = v.iddCx as Partial<VddSettings['iddCx']> | null
  const edid = v.edid as Partial<VddSettings['edid']> | null
  if (typeof iddCx?.d3d12SwapChain !== 'boolean' || typeof iddCx.virtualI2c !== 'boolean' ||
      typeof edid?.customDisplayId !== 'boolean') {
    throw new Error(t('error.iddcxFeatures'))
  }
  assertReencodeCount(iddCx.staticDesktopReencodeFrameCount)
}
