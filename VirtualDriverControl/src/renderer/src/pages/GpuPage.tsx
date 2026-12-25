import { useEffect } from 'react'
import { Cpu, Gpu, Loader2, RefreshCw, Zap } from 'lucide-react'
import { Card } from '@renderer/components/ui'
import { useT } from '@renderer/i18n'
import { useDriver } from '@renderer/stores/driver'
import { useSettings } from '@renderer/stores/settings'
import { useUi } from '@renderer/stores/ui'

export function GpuPage(): React.JSX.Element {
  const t = useT()
  const gpus = useDriver((s) => s.gpus)
  const gpusLoading = useDriver((s) => s.gpusLoading)
  const refreshGpus = useDriver((s) => s.refreshGpus)
  const assignGpu = useDriver((s) => s.assignGpu)
  const busy = useDriver((s) => s.busy)
  const online = useDriver((s) => s.status?.pipeConnected === true)
  const assignedName = useSettings((s) => s.draft.gpu.friendlyName)
  const setPage = useUi((s) => s.setPage)

  useEffect(() => {
    if (gpus.length === 0) void refreshGpus()
  }, [gpus.length, refreshGpus])

  const isDefault = assignedName.trim().toLowerCase() === 'default'

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('gpu.title')}</h1>
          <p className="page-subtitle">{t('gpu.subtitle')}</p>
        </div>
        <button type="button" className="btn small" disabled={gpusLoading} onClick={() => void refreshGpus()}>
          {gpusLoading ? <Loader2 size={13} className="spin" /> : <RefreshCw size={13} />}
          {t('common.rescan')}
        </button>
      </div>

      {!online && (
        <div className="banner info">
          <Cpu size={15} />
          {t('gpu.offlineBanner')}
        </div>
      )}

      <Card
        icon={Gpu}
        title={t('gpu.available.title')}
        subtitle={online ? t('gpu.available.subOnline') : t('gpu.available.subOffline')}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className={`gpu-card ${isDefault ? 'assigned' : ''}`}>
            <span className="gpu-icon">
              <Zap size={18} />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 620 }}>{t('common.systemDefault')}</div>
              <div className="faint" style={{ fontSize: 12 }}>
                {t('gpu.systemDefaultSub')}
              </div>
            </div>
            {isDefault ? (
              <span className="badge ok">{t('common.assigned')}</span>
            ) : (
              <button type="button" className="btn small" disabled={busy !== null} onClick={() => void assignGpu('default')}>
                {t('common.assign')}
              </button>
            )}
          </div>

          {gpus.map((gpu) => {
            const assigned = !isDefault && (gpu.assigned || gpu.name.toLowerCase() === assignedName.toLowerCase())
            return (
              <div key={gpu.name} className={`gpu-card ${assigned ? 'assigned' : ''}`}>
                <span className="gpu-icon">
                  <Gpu size={18} />
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 620, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{gpu.name}</div>
                  <div className="faint" style={{ fontSize: 12 }}>
                    {gpu.source === 'pipe' ? t('gpu.reportedByDriver') : t('gpu.reportedByWindows')}
                    {gpu.driverVersion ? ` · ${t('gpu.driverVersion', { version: gpu.driverVersion })}` : ''}
                    {gpu.vramMB ? ` · ${t('gpu.vram', { size: (gpu.vramMB / 1024).toFixed(1) })}` : ''}
                  </div>
                </div>
                {assigned ? (
                  <span className="badge ok">{t('common.assigned')}</span>
                ) : (
                  <button type="button" className="btn small" disabled={busy !== null} onClick={() => void assignGpu(gpu.name)}>
                    {t('common.assign')}
                  </button>
                )}
              </div>
            )
          })}

          {gpus.length === 0 && !gpusLoading && <span className="faint">{t('gpu.none')}</span>}
        </div>
      </Card>

      <Card icon={Cpu} title={t('gpu.diag.title')} subtitle={t('gpu.diag.sub')}>
        <div className="row wrap">
          <button
            type="button"
            className="btn small"
            disabled={!online}
            onClick={() => {
              void window.vdd.pipe.query('D3DDEVICEGPU')
              setPage('console')
            }}
          >
            {t('gpu.diag.device')}
          </button>
          <button
            type="button"
            className="btn small"
            disabled={!online}
            onClick={() => {
              void window.vdd.pipe.query('GETASSIGNEDGPU')
              setPage('console')
            }}
          >
            {t('gpu.diag.assigned')}
          </button>
          <button
            type="button"
            className="btn small"
            disabled={!online}
            onClick={() => {
              void window.vdd.pipe.query('IDDCXVERSION')
              setPage('console')
            }}
          >
            {t('gpu.diag.iddcx')}
          </button>
          <button
            type="button"
            className="btn small"
            disabled={!online}
            onClick={() => {
              void window.vdd.pipe.query('GETALLGPUS')
              setPage('console')
            }}
          >
            {t('gpu.diag.all')}
          </button>
        </div>
      </Card>
    </div>
  )
}
