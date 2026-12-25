import { Loader2, Minus, Square, X, Copy, ShieldAlert, PanelTopClose } from 'lucide-react'
import type { MessageKey } from '@shared/i18n'
import type { DriverStatusLevel } from '@shared/types'
import { useT } from '@renderer/i18n'
import { useDriver } from '@renderer/stores/driver'
import { useUi } from '@renderer/stores/ui'
import logoOk from '../assets/logo-ok.png'
import logoWarn from '../assets/logo-warn.png'
import logoErr from '../assets/logo-err.png'

const LEVEL_META: Record<DriverStatusLevel, { className: string; labelKey: MessageKey; logo: string }> = {
  online: { className: 'online', labelKey: 'status.online', logo: logoOk },
  'installed-offline': { className: 'offline', labelKey: 'status.installedOffline', logo: logoWarn },
  'files-only': { className: 'offline', labelKey: 'status.filesOnly', logo: logoWarn },
  'not-installed': { className: 'missing', labelKey: 'status.notInstalled', logo: logoErr },
  unknown: { className: 'unknown', labelKey: 'status.unknown', logo: logoErr }
}

export function TitleBar({ trayAvailable, trayOnly }: { trayAvailable: boolean; trayOnly: boolean }): React.JSX.Element {
  const t = useT()
  const status = useDriver((s) => s.status)
  const busy = useDriver((s) => s.busy)
  const sysInfo = useDriver((s) => s.sysInfo)
  const maximized = useUi((s) => s.maximized)

  const meta = LEVEL_META[status?.level ?? 'unknown']
  const label = t(meta.labelKey)

  return (
    <header className="titlebar">
      <div className="brand">
        <img className="brand-mark" src={meta.logo} alt="" title={label} />
        Virtual Driver Control
      </div>

      <div className="titlebar-status" title={status?.deviceName ?? ''}>
        <span className={`status-orb ${meta.className}`} />
        {label}
      </div>

      {busy && (
        <div className="titlebar-status" style={{ color: 'var(--accent-text)' }}>
          <Loader2 size={12} className="spin" />
          {busy}
        </div>
      )}

      {sysInfo && !sysInfo.isAdmin && (
        <div
          className="titlebar-status"
          style={{ color: 'var(--warning)' }}
          title={t('titlebar.notElevatedHint', { path: sysInfo.settingsPath })}
        >
          <ShieldAlert size={12} />
          {t('titlebar.notElevated')}
        </div>
      )}

      <div className="titlebar-spacer" />

      <div className="window-controls">
        {trayAvailable && !trayOnly && (
          <button
            type="button"
            title={t('titlebar.trayOnly')}
            aria-label={t('titlebar.trayOnly')}
            onClick={() => void window.vdd.window.setTrayOnly(true)}
          >
            <PanelTopClose size={16} />
          </button>
        )}
        {!trayOnly && (
          <button type="button" aria-label={t('titlebar.minimize')} onClick={() => window.vdd.window.minimize()}>
            <Minus size={15} />
          </button>
        )}
        <button type="button" aria-label={t('titlebar.maximize')} onClick={() => window.vdd.window.maximizeToggle()}>
          {maximized ? <Copy size={12} style={{ transform: 'scaleX(-1)' }} /> : <Square size={11} />}
        </button>
        <button type="button" aria-label={t('titlebar.close')} className="close" onClick={() => window.vdd.window.close()}>
          <X size={16} />
        </button>
      </div>
    </header>
  )
}
