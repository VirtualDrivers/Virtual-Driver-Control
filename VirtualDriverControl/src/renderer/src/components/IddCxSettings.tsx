import { useEffect, useState } from 'react'
import { Cpu, FileUp, RefreshCw } from 'lucide-react'
import { MAX_STATIC_DESKTOP_REENCODE_COUNT, type DriverIddCxFeatures } from '@shared/types'
import { Card, NumberField, Toggle } from '@renderer/components/ui'
import { useT } from '@renderer/i18n'
import { useDriver } from '@renderer/stores/driver'
import { useSettings } from '@renderer/stores/settings'
import { useUi } from '@renderer/stores/ui'

export function IddCxSettings(): React.JSX.Element {
  const t = useT()
  const online = useDriver((s) => s.status?.pipeConnected === true)
  const busy = useDriver((s) => s.busy !== null)
  const edid = useSettings((s) => s.draft.edid)
  const savedDisplayId = useSettings((s) => s.saved.edid.customDisplayId)
  const dirty = useSettings((s) => s.dirty)
  const iddCx = useSettings((s) => s.draft.iddCx)
  const patch = useSettings((s) => s.patch)
  const toast = useUi((s) => s.toast)
  const [features, setFeatures] = useState<DriverIddCxFeatures | null>(null)
  const [checking, setChecking] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [importing, setImporting] = useState(false)
  const [applying, setApplying] = useState(false)
  const [descriptorImported, setDescriptorImported] = useState(false)
  const [restarting, setRestarting] = useState(false)

  useEffect(() => {
    setFeatures(null)
    setChecking(online)
    if (!online) return
    let active = true
    void window.vdd.pipe.getIddCxFeatures().then(
      (result) => { if (active) setFeatures(result) },
      () => { if (active) setFeatures(null) }
    ).finally(() => { if (active) setChecking(false) })
    return () => { active = false }
  }, [online, refresh])

  const importDisplayId = async (): Promise<void> => {
    setImporting(true)
    try {
      const result = await window.vdd.settings.importDisplayId()
      if (!result) return
      if (!result.ok) {
        toast('error', t('iddcx.toast.importFailed'), result.error)
        return
      }
      setDescriptorImported(savedDisplayId)
      patch((draft) => (draft.edid.customDisplayId = true))
      toast('success', t('iddcx.toast.imported'), savedDisplayId
        ? t('iddcx.toast.importedRestart')
        : t('iddcx.toast.importedSave'))
    } catch (error) {
      toast('error', t('iddcx.toast.importFailed'), error instanceof Error ? error.message : String(error))
    } finally {
      setImporting(false)
    }
  }

  const restartForDisplayId = async (): Promise<void> => {
    setRestarting(true)
    try {
      const result = await window.vdd.installer.restartDevice('display')
      if (result.ok) {
        setDescriptorImported(false)
        if (result.rebootRequired) toast('info', t('iddcx.toast.restartToApply'))
        else toast('success', t('iddcx.toast.driverRestarted'))
      } else {
        toast('error', t('iddcx.toast.restartFailed'), result.error)
      }
    } catch (error) {
      toast('error', t('iddcx.toast.restartFailed'), error instanceof Error ? error.message : String(error))
    } finally {
      setRestarting(false)
    }
  }

  const applyReencodeCount = async (): Promise<void> => {
    setApplying(true)
    try {
      const result = await window.vdd.pipe.setReencodeCount(iddCx.staticDesktopReencodeFrameCount)
      if (result.ok) {
        toast('success', t('iddcx.toast.reencodeQueued'), t('iddcx.toast.reencodeQueuedMsg'))
      } else {
        toast('error', t('iddcx.toast.reencodeFailed'), result.error)
      }
    } catch (error) {
      toast('error', t('iddcx.toast.reencodeFailed'), error instanceof Error ? error.message : String(error))
    } finally {
      setApplying(false)
    }
  }

  const status = !online ? t('iddcx.statusOffline')
    : checking ? t('iddcx.statusChecking')
      : features ? t('iddcx.statusFeatures')
        : t('iddcx.statusUnknown')
  const support = (available: boolean | null | undefined): string => {
    if (available == null) return ''
    return available ? t('iddcx.available') : t('iddcx.unavailable')
  }

  return (
    <Card
      icon={Cpu}
      title={t('iddcx.title')}
      subtitle={status}
      actions={(
        <button type="button" className="btn small" disabled={!online || checking} onClick={() => setRefresh((n) => n + 1)}>
          <RefreshCw size={13} /> {t('iddcx.checkSupport')}
        </button>
      )}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
        <Toggle
          checked={iddCx.d3d12SwapChain}
          onChange={(value) => patch((draft) => (draft.iddCx.d3d12SwapChain = value))}
          label={t('iddcx.d3d12.label')}
          sublabel={`${t('iddcx.d3d12.sub')}${support(features?.d3d12)}`}
        />
        <Toggle
          checked={edid.customDisplayId}
          onChange={(value) => patch((draft) => (draft.edid.customDisplayId = value))}
          label={t('iddcx.displayId.label')}
          sublabel={`${t('iddcx.displayId.sub')}${support(features?.displayId)}`}
        />
        <div className="row">
          <button type="button" className="btn small" disabled={importing || busy || restarting} onClick={() => void importDisplayId()}>
            <FileUp size={13} /> {importing ? t('iddcx.importing') : t('iddcx.importDisplayId')}
          </button>
          {descriptorImported && savedDisplayId && !dirty && online && (
            <button type="button" className="btn small" disabled={busy || importing || restarting} onClick={() => void restartForDisplayId()}>
              {restarting ? t('iddcx.restarting') : t('iddcx.restartToApply')}
            </button>
          )}
        </div>
        <Toggle
          checked={iddCx.virtualI2c}
          onChange={(value) => patch((draft) => (draft.iddCx.virtualI2c = value))}
          label={t('iddcx.i2c.label')}
          sublabel={`${t('iddcx.i2c.sub')}${support(features?.atomicI2c)}`}
        />
        <NumberField
          label={t('iddcx.reencode.label')}
          value={iddCx.staticDesktopReencodeFrameCount}
          min={0}
          max={MAX_STATIC_DESKTOP_REENCODE_COUNT}
          step={1}
          hint={t('iddcx.reencode.hint')}
          onChange={(value) => patch((draft) => {
            draft.iddCx.staticDesktopReencodeFrameCount = Math.min(MAX_STATIC_DESKTOP_REENCODE_COUNT, Math.max(0, Math.trunc(value)))
          })}
        />
        {online && features?.staticDesktopReencode && (
          <div className="row">
            <button type="button" className="btn small" disabled={busy || applying || restarting} onClick={() => void applyReencodeCount()}>
              {applying ? t('iddcx.reencode.sending') : t('iddcx.reencode.apply')}
            </button>
          </div>
        )}
      </div>
    </Card>
  )
}
