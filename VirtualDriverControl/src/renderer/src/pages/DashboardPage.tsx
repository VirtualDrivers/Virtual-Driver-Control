import {
  Activity,
  Bug,
  Cpu,
  FileText,
  HardDrive,
  Layers,
  MonitorPlay,
  MousePointer2,
  ScanEye,
  ShieldAlert,
  Sparkles,
  Sun
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { MessageKey } from '@shared/i18n'
import type { DriverStatusLevel, PipeToggleCommand } from '@shared/types'
import { Card, Toggle } from '@renderer/components/ui'
import { DisplayCanvas, useDisplayLayout } from '@renderer/components/ArrangementMap'
import { DriverLifecycle } from '@renderer/components/DriverLifecycle'
import { useT } from '@renderer/i18n'
import { useDriver } from '@renderer/stores/driver'
import { useSettings } from '@renderer/stores/settings'
import { useUi } from '@renderer/stores/ui'

interface QuickToggleDef {
  command: PipeToggleCommand
  labelKey: MessageKey
  subKey: MessageKey
  icon: LucideIcon
  get: (s: ReturnType<typeof useSettings.getState>['draft']) => boolean
}

const QUICK_TOGGLES: QuickToggleDef[] = [
  { command: 'HDRPLUS', labelKey: 'quick.hdrPlus', subKey: 'quick.hdrPlusSub', icon: Sparkles, get: (s) => s.colour.hdrPlus },
  { command: 'SDR10', labelKey: 'quick.sdr10', subKey: 'quick.sdr10Sub', icon: Sun, get: (s) => s.colour.sdr10bit },
  {
    command: 'HARDWARECURSOR',
    labelKey: 'quick.hardwareCursor',
    subKey: 'quick.hardwareCursorSub',
    icon: MousePointer2,
    get: (s) => s.cursor.hardwareCursor
  },
  { command: 'CUSTOMEDID', labelKey: 'quick.customEdid', subKey: 'quick.customEdidSub', icon: ScanEye, get: (s) => s.edid.customEdid },
  { command: 'LOGGING', labelKey: 'quick.fileLogging', subKey: 'quick.fileLoggingSub', icon: FileText, get: (s) => s.logging.logging },
  { command: 'LOG_DEBUG', labelKey: 'quick.debugLogging', subKey: 'quick.debugLoggingSub', icon: Bug, get: (s) => s.logging.debugLogging }
]

const LEVEL_KEYS: Record<DriverStatusLevel, MessageKey> = {
  online: 'level.online',
  'installed-offline': 'level.installedOffline',
  'files-only': 'level.filesOnly',
  'not-installed': 'level.notInstalled',
  unknown: 'level.unknown'
}

export function DashboardPage(): React.JSX.Element {
  const t = useT()
  const status = useDriver((s) => s.status)
  const iddcx = useDriver((s) => s.iddcx)
  const busy = useDriver((s) => s.busy)
  const quickToggle = useDriver((s) => s.quickToggle)
  const sysInfo = useDriver((s) => s.sysInfo)
  const draft = useSettings((s) => s.draft)
  const isDefault = useSettings((s) => s.isDefault)
  const setPage = useUi((s) => s.setPage)
  const { displays } = useDisplayLayout()

  const online = status?.pipeConnected === true
  const attachedVirtual = displays.filter((d) => d.isVirtual).length
  const attachedPhysical = displays.length - attachedVirtual

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('dashboard.title')}</h1>
          <p className="page-subtitle">{t('dashboard.subtitle')}</p>
        </div>
      </div>

      {status?.level === 'not-installed' && (
        <div className="banner warn">
          <ShieldAlert size={16} />
          <span>{t('dashboard.notInstalledBanner')}</span>
        </div>
      )}

      {isDefault && status?.level !== 'not-installed' && (
        <div className="banner info">
          <FileText size={16} />
          <span>{t('dashboard.noSettingsBanner')}</span>
        </div>
      )}

      <Card
        icon={MonitorPlay}
        title={t('dashboard.displays.title')}
        subtitle={online ? t('dashboard.displays.subOnline') : t('dashboard.displays.subOffline')}
      >
        <DisplayCanvas />
      </Card>

      <div className="stat-tiles">
        <div className="stat-tile">
          <span className="stat-label">
            <Activity size={11} /> {t('dashboard.stat.driver')}
          </span>
          <span className="stat-value" style={{ color: online ? 'var(--success)' : status?.level === 'not-installed' ? 'var(--danger)' : 'var(--warning)' }}>
            {t(LEVEL_KEYS[status?.level ?? 'unknown'])}
          </span>
          <span className="stat-sub">{status?.deviceName ?? 'Root\\MttVDD'}</span>
        </div>
        <div className="stat-tile">
          <span className="stat-label">
            <Layers size={11} /> {t('dashboard.stat.displays')}
          </span>
          <span className="stat-value">{displays.length > 0 ? displays.length : '—'}</span>
          <span className="stat-sub">
            {displays.length > 0
              ? `${attachedPhysical} ${t('dashboard.stat.physical')} · ${attachedVirtual} ${t('dashboard.stat.virtual')} · `
              : ''}
            {t('dashboard.stat.configured', { count: draft.monitors.count })}
          </span>
        </div>
        <div className="stat-tile">
          <span className="stat-label">
            <Cpu size={11} /> {t('dashboard.stat.gpu')}
          </span>
          <span className="stat-value" title={draft.gpu.friendlyName}>
            {draft.gpu.friendlyName === 'default' ? t('dashboard.gpuDefault') : draft.gpu.friendlyName}
          </span>
          <span className="stat-sub">
            <button type="button" className="btn ghost small" style={{ padding: '1px 6px', marginLeft: -6 }} onClick={() => setPage('gpu')}>
              {t('dashboard.manage')}
            </button>
          </span>
        </div>
        <div className="stat-tile">
          <span className="stat-label">
            <HardDrive size={11} /> {t('dashboard.stat.iddcx')}
          </span>
          <span className="stat-value">{iddcx ?? '—'}</span>
          <span className="stat-sub">
            {status?.dllPresent ? `MttVDD.dll · ${status.dllDate ?? ''}` : t('dashboard.dllMissing')}
          </span>
        </div>
        {sysInfo && (
          <div className="stat-tile">
            <span className="stat-label">
              <ShieldAlert size={11} /> {t('dashboard.stat.session')}
            </span>
            <span className="stat-value">{sysInfo.isAdmin ? t('dashboard.roleAdmin') : t('dashboard.roleUser')}</span>
            <span className="stat-sub">{sysInfo.windowsVersion}</span>
          </div>
        )}
      </div>

      <DriverLifecycle driver="display" />

      <Card
        icon={Sparkles}
        title={t('dashboard.quick.title')}
        subtitle={online ? t('dashboard.quick.subOnline') : t('dashboard.quick.subOffline')}
      >
        <div className="quick-toggles">
          {QUICK_TOGGLES.map((def) => {
            const Icon = def.icon
            const value = def.get(draft)
            const label = t(def.labelKey)
            return (
              <div key={def.command} className={`quick-toggle ${value ? 'on' : ''}`}>
                <span className="qt-icon">
                  <Icon size={16} />
                </span>
                <div className="qt-text">
                  <div className="qt-title">{label}</div>
                  <div className="qt-sub">{t(def.subKey)}</div>
                </div>
                <Toggle checked={value} disabled={busy !== null} onChange={(v) => void quickToggle(def.command, v, label)} />
              </div>
            )
          })}
        </div>
      </Card>
    </div>
  )
}
