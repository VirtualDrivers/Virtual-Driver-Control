import { Blend, Palette, Sparkles, SunMedium, Triangle } from 'lucide-react'
import { COLOR_SPACE_PRESETS } from '@shared/defaults'
import type { MessageKey } from '@shared/i18n'
import type { ColourFormat } from '@shared/types'
import { CieDiagram } from '@renderer/components/CieDiagram'
import { Card, Field, NumberField, Segmented, Toggle } from '@renderer/components/ui'
import { useT } from '@renderer/i18n'
import { useSettings } from '@renderer/stores/settings'

const COLOUR_FORMATS: Array<{ value: ColourFormat; label: string; subKey: MessageKey }> = [
  { value: 'RGB', label: 'RGB', subKey: 'color.format.rgbSub' },
  { value: 'YCbCr444', label: 'YCbCr 4:4:4', subKey: 'color.format.444Sub' },
  { value: 'YCbCr422', label: 'YCbCr 4:2:2', subKey: 'color.format.422Sub' },
  { value: 'YCbCr420', label: 'YCbCr 4:2:0', subKey: 'color.format.420Sub' }
]

export function ColorPage(): React.JSX.Element {
  const t = useT()
  const draft = useSettings((s) => s.draft)
  const patch = useSettings((s) => s.patch)

  const primaries = draft.hdrAdvanced.colorPrimaries
  const hdr10 = draft.hdrAdvanced.hdr10StaticMetadata
  const colorSpace = draft.hdrAdvanced.colorSpace

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('color.title')}</h1>
          <p className="page-subtitle">{t('color.subtitle')}</p>
        </div>
      </div>

      <Card icon={Palette} title={t('color.format.title')} subtitle={t('color.format.sub')}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="row wrap" style={{ gap: 9 }}>
            {COLOUR_FORMATS.map((format) => (
              <button
                key={format.value}
                type="button"
                className="preset-card"
                style={{
                  borderColor: draft.colour.colourFormat === format.value ? 'var(--accent)' : undefined,
                  background: draft.colour.colourFormat === format.value ? 'var(--accent-softer)' : undefined,
                  minWidth: 150
                }}
                onClick={() => patch((d) => (d.colour.colourFormat = format.value))}
              >
                <div className="p-dim">{format.label}</div>
                <div className="p-label">{t(format.subKey)}</div>
              </button>
            ))}
          </div>
          <div className="row wrap" style={{ gap: 26 }}>
            <Toggle
              checked={draft.colour.hdrPlus}
              onChange={(v) => patch((d) => (d.colour.hdrPlus = v))}
              label={t('quick.hdrPlus')}
              sublabel={t('color.hdrPlusSub')}
            />
            <Toggle
              checked={draft.colour.sdr10bit}
              onChange={(v) => patch((d) => (d.colour.sdr10bit = v))}
              label={t('quick.sdr10')}
              sublabel={t('color.sdr10Sub')}
            />
          </div>
        </div>
      </Card>

      <Card
        icon={SunMedium}
        title={t('color.hdr10.title')}
        subtitle={t('color.hdr10.sub')}
        actions={<Toggle checked={hdr10.enabled} onChange={(v) => patch((d) => (d.hdrAdvanced.hdr10StaticMetadata.enabled = v))} />}
      >
        <div className="grid-4" style={{ opacity: hdr10.enabled ? 1 : 0.45, pointerEvents: hdr10.enabled ? 'auto' : 'none' }}>
          <NumberField
            label={t('color.hdr10.maxMastering')}
            value={hdr10.maxDisplayMasteringLuminance}
            min={100}
            max={10000}
            step={50}
            onChange={(v) => patch((d) => (d.hdrAdvanced.hdr10StaticMetadata.maxDisplayMasteringLuminance = v))}
          />
          <NumberField
            label={t('color.hdr10.minMastering')}
            value={hdr10.minDisplayMasteringLuminance}
            min={0.0001}
            max={5}
            step={0.01}
            onChange={(v) => patch((d) => (d.hdrAdvanced.hdr10StaticMetadata.minDisplayMasteringLuminance = v))}
          />
          <NumberField
            label={t('color.hdr10.maxCll')}
            value={hdr10.maxContentLightLevel}
            min={100}
            max={10000}
            step={50}
            hint={t('color.hdr10.maxCllHint')}
            onChange={(v) => patch((d) => (d.hdrAdvanced.hdr10StaticMetadata.maxContentLightLevel = v))}
          />
          <NumberField
            label={t('color.hdr10.maxFall')}
            value={hdr10.maxFrameAvgLightLevel}
            min={50}
            max={5000}
            step={50}
            hint={t('color.hdr10.maxFallHint')}
            onChange={(v) => patch((d) => (d.hdrAdvanced.hdr10StaticMetadata.maxFrameAvgLightLevel = v))}
          />
        </div>
      </Card>

      <Card
        icon={Triangle}
        title={t('color.primaries.title')}
        subtitle={t('color.primaries.sub')}
        actions={<Toggle checked={primaries.enabled} onChange={(v) => patch((d) => (d.hdrAdvanced.colorPrimaries.enabled = v))} />}
      >
        <div className="row" style={{ alignItems: 'flex-start', gap: 26, flexWrap: 'wrap' }}>
          <CieDiagram
            value={primaries}
            disabled={!primaries.enabled}
            onChange={(p) =>
              patch((d) => {
                Object.assign(d.hdrAdvanced.colorPrimaries, p)
              })
            }
          />
          <div style={{ flex: 1, minWidth: 260, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Field label={t('color.primaries.preset')}>
              <div className="row wrap" style={{ gap: 7 }}>
                {Object.entries(COLOR_SPACE_PRESETS).map(([name, preset]) => (
                  <button
                    key={name}
                    type="button"
                    className="chip selectable"
                    style={{ background: 'transparent', font: 'inherit' }}
                    disabled={!primaries.enabled}
                    onClick={() =>
                      patch((d) => {
                        Object.assign(d.hdrAdvanced.colorPrimaries, preset)
                      })
                    }
                  >
                    {name}
                  </button>
                ))}
              </div>
            </Field>
            <table className="data-table" style={{ opacity: primaries.enabled ? 1 : 0.5 }}>
              <thead>
                <tr>
                  <th>{t('color.table.primary')}</th>
                  <th>x</th>
                  <th>y</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ color: '#ff5d5d' }}>{t('color.table.red')}</td>
                  <td className="mono">{primaries.redX.toFixed(4)}</td>
                  <td className="mono">{primaries.redY.toFixed(4)}</td>
                </tr>
                <tr>
                  <td style={{ color: '#4ade80' }}>{t('color.table.green')}</td>
                  <td className="mono">{primaries.greenX.toFixed(4)}</td>
                  <td className="mono">{primaries.greenY.toFixed(4)}</td>
                </tr>
                <tr>
                  <td style={{ color: '#60a5fa' }}>{t('color.table.blue')}</td>
                  <td className="mono">{primaries.blueX.toFixed(4)}</td>
                  <td className="mono">{primaries.blueY.toFixed(4)}</td>
                </tr>
                <tr>
                  <td>{t('color.table.white')}</td>
                  <td className="mono">{primaries.whiteX.toFixed(4)}</td>
                  <td className="mono">{primaries.whiteY.toFixed(4)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </Card>

      <div className="card-grid two">
        <Card
          icon={Blend}
          title={t('color.space.title')}
          actions={<Toggle checked={colorSpace.enabled} onChange={(v) => patch((d) => (d.hdrAdvanced.colorSpace.enabled = v))} />}
        >
          <div
            style={{ display: 'flex', flexDirection: 'column', gap: 14, opacity: colorSpace.enabled ? 1 : 0.45, pointerEvents: colorSpace.enabled ? 'auto' : 'none' }}
          >
            <Field label={t('color.space.gamma', { value: colorSpace.gammaCorrection.toFixed(2) })}>
              <input
                type="range"
                min={1.0}
                max={3.0}
                step={0.05}
                value={colorSpace.gammaCorrection}
                onChange={(e) => patch((d) => (d.hdrAdvanced.colorSpace.gammaCorrection = Number(e.target.value)))}
              />
            </Field>
            <Field label={t('color.space.primary')}>
              <select
                value={colorSpace.primaryColorSpace}
                onChange={(e) => patch((d) => (d.hdrAdvanced.colorSpace.primaryColorSpace = e.target.value))}
              >
                {['sRGB', 'DCI-P3', 'AdobeRGB', 'Rec2020', 'Rec709'].map((cs) => (
                  <option key={cs} value={cs}>
                    {cs}
                  </option>
                ))}
              </select>
            </Field>
            <Toggle
              checked={colorSpace.enableMatrixTransform}
              onChange={(v) => patch((d) => (d.hdrAdvanced.colorSpace.enableMatrixTransform = v))}
              label={t('color.space.matrix')}
              sublabel={t('color.space.matrixSub')}
            />
          </div>
        </Card>

        <Card icon={Sparkles} title={t('color.bit.title')}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Toggle
              checked={draft.colorAdvanced.bitDepthManagement.autoSelectFromColorSpace}
              onChange={(v) => patch((d) => (d.colorAdvanced.bitDepthManagement.autoSelectFromColorSpace = v))}
              label={t('color.bit.auto')}
              sublabel={t('color.bit.autoSub')}
            />
            <Field label={t('color.bit.force')}>
              <Segmented
                value={String(draft.colorAdvanced.bitDepthManagement.forceBitDepth) as '8' | '10' | '12' | '16'}
                options={[
                  { value: '8', label: '8-bit' },
                  { value: '10', label: '10-bit' },
                  { value: '12', label: '12-bit' },
                  { value: '16', label: '16-bit' }
                ]}
                onChange={(v) => patch((d) => (d.colorAdvanced.bitDepthManagement.forceBitDepth = Number(v)))}
              />
            </Field>
            <Toggle
              checked={draft.colorAdvanced.bitDepthManagement.fp16SurfaceSupport}
              onChange={(v) => patch((d) => (d.colorAdvanced.bitDepthManagement.fp16SurfaceSupport = v))}
              label={t('color.bit.fp16')}
              sublabel={t('color.bit.fp16Sub')}
            />
            <NumberField
              label={t('color.bit.sdrWhite')}
              value={draft.colorAdvanced.colorFormatExtended.sdrWhiteLevel}
              min={40}
              max={480}
              step={10}
              onChange={(v) => patch((d) => (d.colorAdvanced.colorFormatExtended.sdrWhiteLevel = v))}
            />
          </div>
        </Card>
      </div>
    </div>
  )
}
