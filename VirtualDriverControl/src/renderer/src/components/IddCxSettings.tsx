import { useEffect, useState } from 'react'
import { Cpu, FileUp, RefreshCw } from 'lucide-react'
import { MAX_STATIC_DESKTOP_REENCODE_COUNT, type DriverIddCxFeatures } from '@shared/types'
import { Card, NumberField, Toggle } from '@renderer/components/ui'
import { useDriver } from '@renderer/stores/driver'
import { useSettings } from '@renderer/stores/settings'
import { useUi } from '@renderer/stores/ui'

export function IddCxSettings(): React.JSX.Element {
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
        toast('error', 'DisplayID import failed', result.error)
        return
      }
      setDescriptorImported(savedDisplayId)
      patch((draft) => (draft.edid.customDisplayId = true))
      toast('success', 'DisplayID descriptor imported', savedDisplayId
        ? 'The driver reads the new descriptor on restart.'
        : 'Save and apply the configuration to use it.')
    } catch (error) {
      toast('error', 'DisplayID import failed', error instanceof Error ? error.message : String(error))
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
        if (result.rebootRequired) toast('info', 'Restart Windows to apply DisplayID')
        else toast('success', 'Display driver restarted')
      } else {
        toast('error', 'Display driver restart failed', result.error)
      }
    } catch (error) {
      toast('error', 'Display driver restart failed', error instanceof Error ? error.message : String(error))
    } finally {
      setRestarting(false)
    }
  }

  const applyReencodeCount = async (): Promise<void> => {
    setApplying(true)
    try {
      const result = await window.vdd.pipe.setReencodeCount(iddCx.staticDesktopReencodeFrameCount)
      if (result.ok) {
        toast('success', 'Live reencode change queued', 'The driver applies it to swap chains until its next restart. Save the initial count to keep it.')
      } else {
        toast('error', 'Live reencode change failed', result.error)
      }
    } catch (error) {
      toast('error', 'Live reencode change failed', error instanceof Error ? error.message : String(error))
    } finally {
      setApplying(false)
    }
  }

  const status = !online ? 'Driver offline. You can save settings for its next start.'
    : checking ? 'Checking the running driver…'
      : features ? 'Support reported by the running driver and Windows.'
        : 'The running driver did not report IddCx 1.11 capabilities.'
  const support = (available: boolean | null | undefined): string => {
    if (available == null) return ''
    return available ? ' Available on this system.' : ' Unavailable on this system.'
  }

  return (
    <Card
      icon={Cpu}
      title="IddCx 1.11"
      subtitle={status}
      actions={(
        <button type="button" className="btn small" disabled={!online || checking} onClick={() => setRefresh((n) => n + 1)}>
          <RefreshCw size={13} /> Check support
        </button>
      )}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
        <Toggle
          checked={iddCx.d3d12SwapChain}
          onChange={(value) => patch((draft) => (draft.iddCx.d3d12SwapChain = value))}
          label="Direct3D 12 swap chains"
          sublabel={`Uses D3D12 automatically on compatible Windows runtimes and GPUs. Turn off to force D3D11.${support(features?.d3d12)}`}
        />
        <Toggle
          checked={edid.customDisplayId}
          onChange={(value) => patch((draft) => (draft.edid.customDisplayId = value))}
          label="Use standalone DisplayID"
          sublabel={`Read user_displayid.bin. The driver falls back to EDID if Windows cannot use it.${support(features?.displayId)}`}
        />
        <div className="row">
          <button type="button" className="btn small" disabled={importing || busy || restarting} onClick={() => void importDisplayId()}>
            <FileUp size={13} /> {importing ? 'Importing…' : 'Import DisplayID (.bin)'}
          </button>
          {descriptorImported && savedDisplayId && !dirty && online && (
            <button type="button" className="btn small" disabled={busy || importing || restarting} onClick={() => void restartForDisplayId()}>
              {restarting ? 'Restarting…' : 'Restart to apply DisplayID'}
            </button>
          )}
        </div>
        <Toggle
          checked={iddCx.virtualI2c}
          onChange={(value) => patch((draft) => (draft.iddCx.virtualI2c = value))}
          label="Virtual I²C (DDC/CI)"
          sublabel={`Answer read-only virtual monitor queries using atomic I²C when available.${support(features?.atomicI2c)}`}
        />
        <NumberField
          label="Static desktop reencode frames"
          value={iddCx.staticDesktopReencodeFrameCount}
          min={0}
          max={MAX_STATIC_DESKTOP_REENCODE_COUNT}
          step={1}
          hint="Additional frames requested when the desktop goes idle. Zero disables extra frames."
          onChange={(value) => patch((draft) => {
            draft.iddCx.staticDesktopReencodeFrameCount = Math.min(MAX_STATIC_DESKTOP_REENCODE_COUNT, Math.max(0, Math.trunc(value)))
          })}
        />
        {online && features?.staticDesktopReencode && (
          <div className="row">
            <button type="button" className="btn small" disabled={busy || applying || restarting} onClick={() => void applyReencodeCount()}>
              {applying ? 'Sending…' : 'Apply count to active swap chains'}
            </button>
          </div>
        )}
      </div>
    </Card>
  )
}
