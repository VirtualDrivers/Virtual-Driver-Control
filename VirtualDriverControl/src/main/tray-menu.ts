import type { MenuItemConstructorOptions } from 'electron'
import { t } from '@shared/i18n'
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
        label: t('tray.menu.displays'),
        submenu: [
          {
            label: t('tray.menu.displayCount'),
            submenu: [
              ...displayCounts.slice(0, 5),
              { label: t('tray.menu.fiveToSixteen'), submenu: displayCounts.slice(5) }
            ]
          },
          toggle(t('tray.menu.hardwareCursor'), 'HARDWARECURSOR', settings?.cursor.hardwareCursor),
          page(t('tray.menu.layout'), 'displays')
        ]
      },
      {
        label: t('tray.menu.hdrColor'),
        submenu: [
          toggle('HDR+', 'HDRPLUS', settings?.colour.hdrPlus),
          toggle(t('quick.sdr10'), 'SDR10', settings?.colour.sdr10bit),
          page(t('tray.menu.colorSettings'), 'color')
        ]
      },
      {
        label: 'EDID',
        submenu: [toggle(t('tray.menu.customEdid'), 'CUSTOMEDID', settings?.edid.customEdid), page(t('tray.menu.edidLab'), 'edid')]
      },
      page(t('tray.menu.gpu'), 'gpu'),
      page(t('tray.menu.audio'), 'audio'),
      {
        label: t('tray.menu.diagnostics'),
        submenu: [
          toggle(t('tray.menu.fileLogging'), 'LOGGING', settings?.logging.logging),
          toggle(t('tray.menu.debugLogging'), 'LOG_DEBUG', settings?.logging.debugLogging),
          page(t('tray.menu.console'), 'console')
        ]
      },
      { label: t('tray.menu.restartDriver'), enabled: options.canRestartDriver, click: options.restart },
      page(t('tray.menu.driverStatus'), 'dashboard'),
      page(t('tray.menu.settings'), 'settings')
    )
  }

  menu.push(
    { type: 'separator' },
    {
      label: trayOnly ? t('tray.menu.fullWindow') : t('tray.menu.trayOnly'),
      enabled: !busy,
      click: () => options.setMode(!trayOnly)
    }
  )
  if (!trayOnly) menu.push(page(t('tray.menu.open'), 'dashboard'))
  menu.push({ label: t('tray.menu.quit'), enabled: !busy, click: options.quit })
  return menu
}
