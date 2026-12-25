import { useRef, useState } from 'react'
import {
  BadgeCheck,
  BadgeX,
  FileDown,
  FileUp,
  Fingerprint,
  FolderOpen,
  MonitorCheck,
  ScanEye,
  ShieldCheck,
  Workflow
} from 'lucide-react'
import type { MessageKey } from '@shared/i18n'
import { generateMonitorProfileXml, parseEdid } from '@shared/edid'
import type { ParsedEdid } from '@shared/types'
import { CieDiagram } from '@renderer/components/CieDiagram'
import { Card, Field, Toggle } from '@renderer/components/ui'
import { useT } from '@renderer/i18n'
import { useDriver } from '@renderer/stores/driver'
import { useSettings } from '@renderer/stores/settings'
import { useUi } from '@renderer/stores/ui'

const SOURCE_KEYS: Record<string, MessageKey> = {
  detailed: 'edid.source.detailed',
  standard: 'edid.source.standard',
  established: 'edid.source.established'
}

export function EdidPage(): React.JSX.Element {
  const t = useT()
  const [edid, setEdid] = useState<ParsedEdid | null>(null)
  const [fileName, setFileName] = useState('')
  const [bytes, setBytes] = useState<Uint8Array | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [exporting, setExporting] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  const draft = useSettings((s) => s.draft)
  const patch = useSettings((s) => s.patch)
  const busy = useDriver((s) => s.busy)
  const quickToggle = useDriver((s) => s.quickToggle)
  const toast = useUi((s) => s.toast)

  const loadFile = async (file: File): Promise<void> => {
    if (file.size > 4096) {
      toast('warning', t('edid.toast.notEdid'), t('edid.toast.notEdidMsg'))
      return
    }
    const buffer = new Uint8Array(await file.arrayBuffer())
    const parsed = parseEdid(buffer)
    setBytes(buffer)
    setEdid(parsed)
    setFileName(file.name)
    if (!parsed.valid && parsed.errors.length > 0) {
      toast('error', t('edid.toast.parseFailed'), parsed.errors[0])
    } else {
      toast('success', t('edid.toast.decoded'), t('edid.toast.decodedMsg', { count: parsed.timings.length }))
    }
  }

  const exportProfile = async (): Promise<void> => {
    if (!edid || !bytes) return
    setExporting(true)
    try {
      const xml = generateMonitorProfileXml(edid)
      const result = await window.vdd.settings.saveMonitorProfile(xml, bytes)
      if (result.ok) {
        patch((d) => {
          d.edidIntegration.enabled = true
          d.edidIntegration.autoConfigureFromEdid = true
        })
        toast('success', t('edid.toast.exported'), t('edid.toast.exportedMsg'))
      } else {
        toast('error', t('edid.toast.exportFailed'), result.error)
      }
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('edid.title')}</h1>
          <p className="page-subtitle">{t('edid.subtitle')}</p>
        </div>
      </div>

      <Card icon={ScanEye} title={t('edid.decoder.title')} subtitle={t('edid.decoder.sub')}>
        <input
          ref={fileInput}
          type="file"
          accept=".bin,.edid,.dat,.raw"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void loadFile(file)
            e.target.value = ''
          }}
        />
        <div
          className={`dropzone ${dragOver ? 'over' : ''}`}
          role="button"
          tabIndex={0}
          onClick={() => fileInput.current?.click()}
          onKeyDown={(e) => e.key === 'Enter' && fileInput.current?.click()}
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragOver(false)
            const file = e.dataTransfer.files?.[0]
            if (file) void loadFile(file)
          }}
        >
          <FileUp size={28} strokeWidth={1.6} />
          <div style={{ fontWeight: 600 }}>{fileName || t('edid.drop')}</div>
          <div className="faint" style={{ fontSize: 12 }}>
            {fileName ? t('edid.dropReplace') : t('edid.browse')}
          </div>
        </div>
      </Card>

      {edid && (
        <>
          <div className="card-grid two">
            <Card icon={Fingerprint} title={t('edid.identity.title')} subtitle={fileName}>
              <table className="data-table">
                <tbody>
                  <tr>
                    <td>{t('edid.identity.monitorName')}</td>
                    <td>{edid.displayName ?? '—'}</td>
                  </tr>
                  <tr>
                    <td>{t('edid.identity.manufacturer')}</td>
                    <td className="mono">
                      {edid.manufacturerId} · product {edid.productCode.toString(16).toUpperCase().padStart(4, '0')}h
                    </td>
                  </tr>
                  <tr>
                    <td>{t('edid.identity.serial')}</td>
                    <td className="mono">{edid.serialString ?? edid.serialNumber}</td>
                  </tr>
                  <tr>
                    <td>{t('edid.identity.manufactured')}</td>
                    <td>
                      {edid.manufactureYear}
                      {edid.manufactureWeek > 0 && edid.manufactureWeek <= 54
                        ? `, ${t('edid.identity.week', { week: edid.manufactureWeek })}`
                        : ''}
                    </td>
                  </tr>
                  <tr>
                    <td>{t('edid.identity.version')}</td>
                    <td>
                      {edid.edidVersion} ·{' '}
                      {edid.extensionCount === 1
                        ? t('edid.identity.extensionsSingle')
                        : t('edid.identity.extensions', { count: edid.extensionCount })}
                    </td>
                  </tr>
                  <tr>
                    <td>{t('edid.identity.interface')}</td>
                    <td>
                      {edid.digital
                        ? t('edid.identity.digital', { iface: edid.videoInterface ?? t('edid.identity.unknown') })
                        : t('edid.identity.analog')}
                      {edid.bitDepth ? ` · ${edid.bitDepth}-bit` : ''}
                    </td>
                  </tr>
                  {edid.screenWidthCm && edid.screenHeightCm && (
                    <tr>
                      <td>{t('edid.identity.physicalSize')}</td>
                      <td>
                        {edid.screenWidthCm}×{edid.screenHeightCm} cm (
                        {(Math.hypot(edid.screenWidthCm, edid.screenHeightCm) / 2.54).toFixed(1)}″)
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td>{t('edid.identity.gamma')}</td>
                    <td>{edid.gamma?.toFixed(2) ?? '—'}</td>
                  </tr>
                  <tr>
                    <td>{t('edid.identity.checksum')}</td>
                    <td>
                      {edid.checksumOk ? (
                        <span className="badge ok">
                          <BadgeCheck size={11} /> {t('edid.valid')}
                        </span>
                      ) : (
                        <span className="badge err">
                          <BadgeX size={11} /> {t('edid.invalid')}
                        </span>
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
              <div className="row wrap" style={{ marginTop: 12, gap: 7 }}>
                {edid.hasCeaExtension && <span className="badge neutral">CEA-861</span>}
                {edid.ceaBasicAudio && <span className="badge neutral">{t('edid.badge.audio')}</span>}
                {edid.ceaYcbcr444 && <span className="badge neutral">YCbCr 4:4:4</span>}
                {edid.ceaYcbcr422 && <span className="badge neutral">YCbCr 4:2:2</span>}
                {edid.hdr?.eotfPq && <span className="badge ok">HDR10 (PQ)</span>}
                {edid.hdr?.eotfHlg && <span className="badge ok">HLG</span>}
                {edid.hdr?.maxLuminance && (
                  <span className="badge neutral">{t('edid.badge.peak', { nits: edid.hdr.maxLuminance })}</span>
                )}
              </div>
            </Card>

            <Card icon={Workflow} title={t('edid.gamut.title')} subtitle={t('edid.gamut.sub')}>
              {edid.chromaticity ? (
                <CieDiagram value={edid.chromaticity} onChange={() => undefined} disabled width={320} />
              ) : (
                <span className="faint">{t('edid.noChromaticity')}</span>
              )}
            </Card>
          </div>

          <Card
            icon={MonitorCheck}
            title={t('edid.modes.title', { count: edid.timings.length })}
            subtitle={
              edid.preferred
                ? t('edid.modes.preferred', {
                    width: edid.preferred.width,
                    height: edid.preferred.height,
                    hz: edid.preferred.refreshHz.toFixed(2)
                  })
                : undefined
            }
            actions={
              <button type="button" className="btn primary small" disabled={exporting} onClick={() => void exportProfile()}>
                <FileDown size={13} />
                {t('edid.export')}
              </button>
            }
          >
            <div style={{ maxHeight: 320, overflowY: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t('edid.modes.resolution')}</th>
                    <th>{t('edid.modes.refresh')}</th>
                    <th>{t('edid.modes.source')}</th>
                    <th>{t('edid.modes.pixelClock')}</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {edid.timings.map((timing, i) => (
                    <tr key={i}>
                      <td className="mono">
                        {timing.width}×{timing.height}
                        {timing.interlaced ? 'i' : ''}
                      </td>
                      <td className="mono">{timing.refreshHz.toFixed(timing.refreshHz % 1 === 0 ? 0 : 3)} Hz</td>
                      <td>
                        {timing.source === 'cea-vic'
                          ? `CEA-861 VIC${timing.vic ? ` ${timing.vic}` : ''}`
                          : `${t(SOURCE_KEYS[timing.source] ?? 'edid.source.standard')}${timing.vic ? ` ${timing.vic}` : ''}`}
                      </td>
                      <td className="mono">{timing.pixelClockMHz ? `${timing.pixelClockMHz.toFixed(2)} MHz` : '—'}</td>
                      <td>{timing === edid.preferred && <span className="badge ok">{t('edid.modes.preferredBadge')}</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      <div className="card-grid two">
        <Card icon={ShieldCheck} title={t('edid.controls.title')} subtitle={t('edid.controls.sub')}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
            <Toggle
              checked={draft.edid.customEdid}
              disabled={busy !== null}
              onChange={(v) => void quickToggle('CUSTOMEDID', v, t('quick.customEdid'))}
              label={t('edid.controls.custom')}
              sublabel={t('edid.controls.customSub')}
            />
            <Toggle
              checked={draft.edid.preventSpoof}
              disabled={busy !== null}
              onChange={(v) => void quickToggle('PREVENTSPOOF', v, t('edid.controls.preventSpoof'))}
              label={t('edid.controls.preventSpoof')}
              sublabel={t('edid.controls.preventSpoofSub')}
            />
            <Toggle
              checked={draft.edid.edidCeaOverride}
              disabled={busy !== null}
              onChange={(v) => void quickToggle('CEAOVERRIDE', v, t('edid.controls.cea'))}
              label={t('edid.controls.cea')}
              sublabel={t('edid.controls.ceaSub')}
            />
          </div>
        </Card>

        <Card
          icon={FolderOpen}
          title={t('edid.integration.title')}
          subtitle={t('edid.integration.sub')}
          actions={
            <button type="button" className="btn ghost small" onClick={() => void window.vdd.system.openPath('edid')}>
              <FolderOpen size={13} /> {t('edid.integration.openFolder')}
            </button>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
            <Toggle
              checked={draft.edidIntegration.enabled}
              onChange={(v) => patch((d) => (d.edidIntegration.enabled = v))}
              label={t('edid.integration.enable')}
            />
            <Toggle
              checked={draft.edidIntegration.autoConfigureFromEdid}
              onChange={(v) => patch((d) => (d.edidIntegration.autoConfigureFromEdid = v))}
              label={t('edid.integration.auto')}
              sublabel={t('edid.integration.autoSub')}
            />
            <Toggle
              checked={draft.edidIntegration.overrideManualSettings}
              onChange={(v) => patch((d) => (d.edidIntegration.overrideManualSettings = v))}
              label={t('edid.integration.override')}
            />
            <Toggle
              checked={draft.edidIntegration.fallbackOnError}
              onChange={(v) => patch((d) => (d.edidIntegration.fallbackOnError = v))}
              label={t('edid.integration.fallback')}
            />
            <Field label={t('edid.integration.path')} hint={t('edid.integration.pathHint')}>
              <input
                type="text"
                value={draft.edidIntegration.edidProfilePath}
                onChange={(e) => patch((d) => (d.edidIntegration.edidProfilePath = e.target.value))}
              />
            </Field>
          </div>
        </Card>
      </div>
    </div>
  )
}
