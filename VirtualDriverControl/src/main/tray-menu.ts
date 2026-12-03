import type { MenuItemConstructorOptions } from 'electron'
import type { PageId, PipeToggleCommand, VddSettings } from '@shared/types'

interface TrayMenuOptions {
  trayOnly: boolean
  busy: boolean
  settings: VddSettings | undefined
  canChangeDriver: boolean
  canRestartDriver: boolean
  status: string
  result: string
  open: (page: PageId) => void
  setMode: (enabled: boolean) => void
  setCount: (count: number) => void
  toggle: (command: PipeToggleCommand, value: boolean, label: string) => void
  restart: () => void
  quit: () => void
}

export function trayMenu(options: TrayMenuOptions): MenuItemConstructorOptions[] {
  const { trayOnly, busy, settings, canChangeDriver } = options
  const page = (label: string, target: PageId): MenuItemConstructorOptions => ({
    label,
    enabled: !busy,
    click: () => options.open(target)
  })
  const toggle = (label: string, command: PipeToggleCommand, checked = false): MenuItemConstructorOptions => ({
    label,
    type: 'checkbox',
    checked,
    enabled: canChangeDriver,
    click: (item) => options.toggle(command, item.checked, label)
  })

  const menu: MenuItemConstructorOptions[] = [{ label: options.status, enabled: false }]
  if (trayOnly) {
    const displayCounts: MenuItemConstructorOptions[] = Array.from({ length: 17 }, (_, count) => ({
      label: String(count),
      type: 'checkbox',
      checked: count === settings?.monitors.count,
      enabled: canChangeDriver,
      click: () => options.setCount(count)
    }))
    if (options.result) menu.push({ label: options.result, enabled: false })
    menu.push(
      { type: 'separator' },
      {
        label: 'Displays',
        submenu: [
          {
            label: 'Virtual display count',
            submenu: [
              ...displayCounts.slice(0, 5),
              { label: '5 to 16', submenu: displayCounts.slice(5) }
            ]
          },
          toggle('Hardware cursor', 'HARDWARECURSOR', settings?.cursor.hardwareCursor),
          page('Layout and display modes…', 'displays')
        ]
      },
      {
        label: 'HDR and color',
        submenu: [
          toggle('HDR+', 'HDRPLUS', settings?.colour.hdrPlus),
          toggle('SDR 10-bit', 'SDR10', settings?.colour.sdr10bit),
          page('Color settings…', 'color')
        ]
      },
      {
        label: 'EDID',
        submenu: [toggle('Custom EDID', 'CUSTOMEDID', settings?.edid.customEdid), page('EDID Lab…', 'edid')]
      },
      page('GPU assignment…', 'gpu'),
      page('Audio controls…', 'audio'),
      {
        label: 'Diagnostics',
        submenu: [
          toggle('File logging', 'LOGGING', settings?.logging.logging),
          toggle('Debug logging', 'LOG_DEBUG', settings?.logging.debugLogging),
          page('Console…', 'console')
        ]
      },
      { label: 'Restart display driver', enabled: options.canRestartDriver, click: options.restart },
      page('Driver status and installation…', 'dashboard'),
      page('Settings and backups…', 'settings')
    )
  }

  menu.push(
    { type: 'separator' },
    {
      label: trayOnly ? 'Use full Control window' : 'Run in tray only',
      enabled: !busy,
      click: () => options.setMode(!trayOnly)
    }
  )
  if (!trayOnly) menu.push(page('Open Virtual Driver Control', 'dashboard'))
  menu.push({ label: 'Quit Virtual Driver Control', enabled: !busy, click: options.quit })
  return menu
}
