import { useEffect, useState } from 'react'
import {
  ArrowUpCircle,
  Download,
  ExternalLink,
  Layers,
  Loader2,
  PackageCheck,
  PackageOpen,
  Power,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2
} from 'lucide-react'
import type { MessageKey } from '@shared/i18n'
import type { ManagedDriverId } from '@shared/types'
import { Card, Segmented } from '@renderer/components/ui'
import { useT } from '@renderer/i18n'
import { useDriver } from '@renderer/stores/driver'
import { useInstaller } from '@renderer/stores/installer'

const TITLE_KEYS: Record<ManagedDriverId, MessageKey> = {
  display: 'lifecycle.display.title',
  audio: 'lifecycle.audio.title'
}

const REPOS: Record<ManagedDriverId, string> = {
  display: 'VirtualDrivers/Virtual-Display-Driver',
  audio: 'VirtualDrivers/Virtual-Audio-Driver'
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

function formatDate(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString()
}

export function DriverLifecycle(props: { driver: ManagedDriverId }): React.JSX.Element {
  const { driver } = props
  const t = useT()
  const multiInstance = driver === 'audio'

  const state = useInstaller((s) => s.drivers[driver])
  const working = useInstaller((s) => s.working)
  const progress = useInstaller((s) => s.progress)
  const init = useInstaller((s) => s.init)
  const checkLatest = useInstaller((s) => s.checkLatest)
  const install = useInstaller((s) => s.install)
  const uninstallDriver = useInstaller((s) => s.uninstallDriver)
  const restartDevice = useInstaller((s) => s.restartDevice)
  const setInstances = useInstaller((s) => s.setInstances)
  const testSigning = useInstaller((s) => s.testSigning)
  const setTestSigning = useInstaller((s) => s.setTestSigning)
  const displayStatus = useDriver((s) => s.status)

  const [instanceChoice, setInstanceChoice] = useState<number | null>(null)

  useEffect(() => {
    init()
    if (!useInstaller.getState().drivers[driver].latest && !useInstaller.getState().drivers[driver].checking) {
      void checkLatest(driver)
    }
  }, [init, checkLatest, driver])

  const { latest, device, checking, checkError } = state
  const installedTag = device?.releaseTag
  const boundVersions = device?.versions.join(', ')
  const installed = (device?.count ?? 0) > 0
  const updateAvailable = installed && latest !== null && installedTag !== undefined && latest.tag !== installedTag
  const busy = working !== null
  const busyHere = working?.driver === driver
  const deviceCount = device?.count ?? 0
  const selectedInstances = instanceChoice ?? Math.max(deviceCount, 1)

  const installLabel = !installed
    ? latest
      ? t('lifecycle.installTag', { tag: latest.tag })
      : t('lifecycle.installLatest')
    : updateAvailable
      ? t('lifecycle.updateTo', { tag: latest?.tag ?? '' })
      : t('lifecycle.reinstallLatest')

  const installedDetail = (): string => {
    if (!installed) return t('lifecycle.noDevice')
    const statuses = device?.statuses.join(', ') ?? ''
    if (installedTag && boundVersions) return t('lifecycle.windowsVersion', { version: boundVersions })
    if (driver === 'display') {
      return displayStatus?.dllDate
        ? `MttVDD.dll · ${displayStatus.dllDate}`
        : t('lifecycle.deviceStatus', { status: statuses })
    }
    return deviceCount === 1
      ? t('lifecycle.deviceStatusSingle', { status: statuses })
      : t('lifecycle.devicesStatus', { count: deviceCount, status: statuses })
  }

  return (
    <Card
      icon={PackageOpen}
      title={t(TITLE_KEYS[driver])}
      subtitle={t('lifecycle.subtitle', { repo: REPOS[driver] })}
      actions={
        <button type="button" className="btn ghost small" disabled={checking || busy} onClick={() => void checkLatest(driver)}>
          {checking ? <Loader2 size={13} className="spin" /> : <RefreshCw size={13} />} {t('lifecycle.checkUpdates')}
        </button>
      }
    >
      <div className="lifecycle-grid">
        <div className="lifecycle-block">
          <span className="stat-label">
            <PackageCheck size={11} /> {t('lifecycle.installed')}
          </span>
          <span className="stat-value" style={{ color: installed ? 'var(--success)' : 'var(--danger)' }}>
            {installed ? installedTag ?? (boundVersions || t('lifecycle.installed')) : t('lifecycle.notInstalled')}
          </span>
          <span className="stat-sub">{installedDetail()}</span>
        </div>

        <div className="lifecycle-block">
          <span className="stat-label">
            <Download size={11} /> {t('lifecycle.latestRelease')}
          </span>
          <span className="stat-value">{checking ? t('common.checking') : latest?.tag ?? '—'}</span>
          <span className="stat-sub">
            {checkError
              ? t('lifecycle.checkFailed', { error: checkError })
              : latest
                ? `${formatDate(latest.publishedAt)}${latest.asset ? ` · ${latest.asset.name} (${formatSize(latest.asset.sizeBytes)})` : ` · ${t('lifecycle.noPackage')}`}`
                : t('lifecycle.fetching')}
          </span>
          {latest && (
            <button
              type="button"
              className="btn ghost small"
              style={{ padding: '1px 6px', marginLeft: -6, alignSelf: 'flex-start' }}
              onClick={() => void window.vdd.system.openExternal(latest.htmlUrl)}
            >
              {t('lifecycle.releaseNotes')} <ExternalLink size={11} />
            </button>
          )}
        </div>
      </div>

      {driver === 'audio' && (
        <div className={`banner ${testSigning === true ? 'info' : 'warn'}`} style={{ marginTop: 12 }}>
          {testSigning === true ? <ShieldCheck size={16} style={{ flexShrink: 0 }} /> : <ShieldAlert size={16} style={{ flexShrink: 0 }} />}
          <span style={{ flex: 1 }}>
            {t('lifecycle.testSigning.intro')}{' '}
            {testSigning === true && t('lifecycle.testSigning.stateOn')}
            {testSigning === false && t('lifecycle.testSigning.stateOff')}
            {testSigning === null && t('lifecycle.testSigning.stateUnknown')}
            {testSigning !== null && ` ${t('lifecycle.testSigning.changes')}`}
          </span>
          {testSigning !== null && (
            <button
              type="button"
              className="btn small"
              style={{ flexShrink: 0 }}
              disabled={busy}
              onClick={() => void setTestSigning(!testSigning)}
            >
              {busyHere && working?.op === 'testsigning' ? (
                <Loader2 size={13} className="spin" />
              ) : testSigning ? (
                <ShieldAlert size={13} />
              ) : (
                <ShieldCheck size={13} />
              )}
              {busyHere && working?.op === 'testsigning'
                ? t('common.applying')
                : testSigning
                  ? t('lifecycle.testSigning.disable')
                  : t('lifecycle.testSigning.enable')}
            </button>
          )}
        </div>
      )}

      {busyHere && progress && (
        <div className="lifecycle-progress">
          <div className="progress-track">
            <div
              className={`progress-fill ${progress.percent < 0 ? 'indeterminate' : ''}`}
              style={progress.percent >= 0 ? { width: `${progress.percent}%` } : undefined}
            />
          </div>
          <span className="progress-message">{progress.message}</span>
        </div>
      )}

      <div className="lifecycle-actions">
        <button
          type="button"
          className={`btn small ${!installed || updateAvailable ? 'primary' : ''}`}
          disabled={busy || checking || (latest !== null && latest.asset === null)}
          onClick={() => void install(driver, multiInstance ? selectedInstances : undefined)}
        >
          {busyHere && working?.op === 'install' ? (
            <Loader2 size={13} className="spin" />
          ) : updateAvailable ? (
            <ArrowUpCircle size={13} />
          ) : (
            <Download size={13} />
          )}
          {busyHere && working?.op === 'install' ? t('lifecycle.installing') : installLabel}
        </button>
        {installed && (
          <>
            <button type="button" className="btn ghost small" disabled={busy} onClick={() => void restartDevice(driver)}>
              {busyHere && working?.op === 'restart' ? <Loader2 size={13} className="spin" /> : <Power size={13} />}
              {busyHere && working?.op === 'restart' ? t('lifecycle.restarting') : t('lifecycle.restartDevice')}
            </button>
            <button type="button" className="btn ghost small danger" disabled={busy} onClick={() => void uninstallDriver(driver)}>
              {busyHere && working?.op === 'uninstall' ? <Loader2 size={13} className="spin" /> : <Trash2 size={13} />}
              {busyHere && working?.op === 'uninstall' ? t('lifecycle.removing') : t('lifecycle.uninstall')}
            </button>
          </>
        )}
        {updateAvailable && (
          <span className="lifecycle-hint">
            {t('lifecycle.updateAvailable', { from: installedTag, to: latest?.tag ?? '' })}
          </span>
        )}
      </div>

      {multiInstance && (
        <div className="lifecycle-actions" style={{ marginTop: 10 }}>
          <span className="stat-label" style={{ marginRight: 2 }}>
            <Layers size={11} /> {t('lifecycle.devices')}
          </span>
          <Segmented
            value={String(selectedInstances)}
            options={[1, 2, 3, 4].map((n) => ({ value: String(n), label: String(n) }))}
            onChange={(v) => setInstanceChoice(Number(v))}
          />
          {installed && selectedInstances !== deviceCount && (
            <button
              type="button"
              className="btn small"
              disabled={busy}
              onClick={() => void setInstances(driver, selectedInstances)}
            >
              {busyHere && working?.op === 'instances' ? <Loader2 size={13} className="spin" /> : <Layers size={13} />}
              {busyHere && working?.op === 'instances'
                ? t('common.applying')
                : selectedInstances === 1
                  ? t('lifecycle.setDevicesSingle')
                  : t('lifecycle.setDevices', { count: selectedInstances })}
            </button>
          )}
          <span className="faint" style={{ fontSize: 11.5 }}>
            {t('lifecycle.devicesHint')}
          </span>
        </div>
      )}
    </Card>
  )
}
