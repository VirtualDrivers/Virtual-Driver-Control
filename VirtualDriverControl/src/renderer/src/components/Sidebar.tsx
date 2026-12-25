import {
  Cpu,
  LayoutDashboard,
  MonitorCog,
  Palette,
  ScanEye,
  SettingsIcon,
  SquareTerminal,
  Volume2
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { MessageKey } from '@shared/i18n'
import { useT } from '@renderer/i18n'
import { useDriver } from '@renderer/stores/driver'
import { useUi, type PageId } from '@renderer/stores/ui'

interface NavEntry {
  id: PageId
  labelKey: MessageKey
  icon: LucideIcon
  sectionKey?: MessageKey
}

const NAV: NavEntry[] = [
  { id: 'dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard },
  { id: 'displays', labelKey: 'nav.displays', icon: MonitorCog, sectionKey: 'nav.section.configure' },
  { id: 'color', labelKey: 'nav.color', icon: Palette },
  { id: 'edid', labelKey: 'nav.edid', icon: ScanEye },
  { id: 'gpu', labelKey: 'nav.gpu', icon: Cpu },
  { id: 'audio', labelKey: 'nav.audio', icon: Volume2 },
  { id: 'console', labelKey: 'nav.console', icon: SquareTerminal, sectionKey: 'nav.section.diagnostics' },
  { id: 'settings', labelKey: 'nav.settings', icon: SettingsIcon }
]

export function Sidebar(): React.JSX.Element {
  const t = useT()
  const page = useUi((s) => s.page)
  const setPage = useUi((s) => s.setPage)
  const sysInfo = useDriver((s) => s.sysInfo)
  const iddcx = useDriver((s) => s.iddcx)

  return (
    <nav className="sidebar">
      {NAV.map((entry) => {
        const Icon = entry.icon
        return (
          <div key={entry.id}>
            {entry.sectionKey && <div className="nav-section">{t(entry.sectionKey)}</div>}
            <button
              type="button"
              className={`nav-item ${page === entry.id ? 'active' : ''}`}
              style={{ width: '100%' }}
              onClick={() => setPage(entry.id)}
            >
              <Icon size={16} strokeWidth={2.1} />
              {t(entry.labelKey)}
            </button>
          </div>
        )
      })}
      <div className="sidebar-footer">
        <span>v{sysInfo?.appVersion ?? '2.0.0'}</span>
        <span className="mono" style={{ fontSize: 10 }}>
          MttVDD · IddCx{iddcx ? ` ${iddcx}` : ''}
        </span>
      </div>
    </nav>
  )
}
