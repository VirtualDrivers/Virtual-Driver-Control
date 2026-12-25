import { useCallback, useEffect, useState } from 'react'
import {
  Archive,
  FileCode2,
  FileText,
  FolderOpen,
  History,
  Languages,
  MousePointer2,
  Paintbrush,
  RotateCcw,
  Wand2
} from 'lucide-react'
import { LOCALE_LABELS, type Locale } from '@shared/i18n'
import { DEFAULT_BASE_DIR, type BackupInfo } from '@shared/types'
import { IddCxSettings } from '@renderer/components/IddCxSettings'
import { Card, Field, Modal, NumberField, Segmented, Toggle } from '@renderer/components/ui'
import { useT } from '@renderer/i18n'
import { useSettings } from '@renderer/stores/settings'
import { useUi } from '@renderer/stores/ui'
import { compactDiff, diffLines } from '@renderer/utils/diff'

const ACCENT_PRESETS = ['#4cc2ff', '#36c98e', '#9b7bff', '#f0a04c', '#e96bb0', '#f0566a', '#4dd4d4']

export function SettingsPage(): React.JSX.Element {
  const t = useT()
  const draft = useSettings((s) => s.draft)
  const dirty = useSettings((s) => s.dirty)
  const patch = useSettings((s) => s.patch)
  const load = useSettings((s) => s.load)
  const prefs = useUi((s) => s.prefs)
  const updatePrefs = useUi((s) => s.updatePrefs)
  const toast = useUi((s) => s.toast)

  const [xmlOpen, setXmlOpen] = useState(false)
  const [diff, setDiff] = useState<ReturnType<typeof compactDiff> | null>(null)
  const [rawXml, setRawXml] = useState('')
  const [backups, setBackups] = useState<BackupInfo[]>([])

  const refreshBackups = useCallback(async () => {
    setBackups(await window.vdd.settings.backups())
  }, [])

  useEffect(() => {
    void refreshBackups()
  }, [refreshBackups])

  const openXmlPreview = async (): Promise<void> => {
    const [current, preview] = await Promise.all([window.vdd.settings.raw(), window.vdd.settings.preview(draft)])
    setRawXml(preview)
    setDiff(dirty || current === null ? compactDiff(diffLines(current ?? '', preview)) : null)
    setXmlOpen(true)
  }

  const restoreBackup = async (backup: BackupInfo): Promise<void> => {
    const result = await window.vdd.settings.restore(backup.fileName)
    if (result.ok) {
      await load()
      await refreshBackups()
      toast('success', t('settings.toast.backupRestored'), t('settings.toast.backupRestoredMsg', { file: backup.fileName }))
    } else {
      toast('error', t('settings.toast.restoreFailed'), result.error)
    }
  }

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('settings.title')}</h1>
          <p className="page-subtitle">{t('settings.subtitle')}</p>
        </div>
      </div>

      <IddCxSettings />

      <div className="card-grid two">
        <Card icon={MousePointer2} title={t('settings.cursor.title')}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
            <Toggle
              checked={draft.cursor.hardwareCursor}
              onChange={(v) => patch((d) => (d.cursor.hardwareCursor = v))}
              label={t('settings.cursor.hardware')}
              sublabel={t('settings.cursor.hardwareSub')}
            />
            <Toggle
              checked={draft.cursor.alphaCursorSupport}
              onChange={(v) => patch((d) => (d.cursor.alphaCursorSupport = v))}
              label={t('settings.cursor.alpha')}
            />
            <div className="grid-2">
              <NumberField
                label={t('settings.cursor.maxWidth')}
                value={draft.cursor.cursorMaxX}
                min={16}
                max={512}
                onChange={(v) => patch((d) => (d.cursor.cursorMaxX = v))}
              />
              <NumberField
                label={t('settings.cursor.maxHeight')}
                value={draft.cursor.cursorMaxY}
                min={16}
                max={512}
                onChange={(v) => patch((d) => (d.cursor.cursorMaxY = v))}
              />
            </div>
            <Field label={t('settings.cursor.xor')} hint={t('settings.cursor.xorHint')}>
              <Segmented
                value={String(draft.cursor.xorCursorSupportLevel) as '0' | '1' | '2'}
                options={[
                  { value: '0', label: t('settings.cursor.xorNone') },
                  { value: '1', label: t('settings.cursor.xorEmulated') },
                  { value: '2', label: t('settings.cursor.xorFull') }
                ]}
                onChange={(v) => patch((d) => (d.cursor.xorCursorSupportLevel = Number(v)))}
              />
            </Field>
          </div>
        </Card>

        <Card icon={FileText} title={t('settings.logging.title')}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
            <Toggle
              checked={draft.logging.sendLogsThroughPipe}
              onChange={(v) => patch((d) => (d.logging.sendLogsThroughPipe = v))}
              label={t('settings.logging.pipe')}
              sublabel={t('settings.logging.pipeSub')}
            />
            <Toggle
              checked={draft.logging.logging}
              onChange={(v) => patch((d) => (d.logging.logging = v))}
              label={t('settings.logging.file')}
              sublabel={t('settings.logging.fileSub')}
            />
            <Toggle
              checked={draft.logging.debugLogging}
              onChange={(v) => patch((d) => (d.logging.debugLogging = v))}
              label={t('settings.logging.debug')}
              sublabel={t('settings.logging.debugSub')}
            />
          </div>
        </Card>
      </div>

      <Card
        icon={Wand2}
        title={t('settings.auto.title')}
        subtitle={t('settings.auto.sub')}
        actions={<Toggle checked={draft.autoResolutions.enabled} onChange={(v) => patch((d) => (d.autoResolutions.enabled = v))} />}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 15,
            opacity: draft.autoResolutions.enabled ? 1 : 0.45,
            pointerEvents: draft.autoResolutions.enabled ? 'auto' : 'none'
          }}
        >
          <Field label={t('settings.auto.source')}>
            <Segmented
              value={draft.autoResolutions.sourcePriority as 'manual' | 'edid' | 'combined'}
              options={[
                { value: 'manual', label: t('settings.auto.sourceManual') },
                { value: 'edid', label: t('settings.auto.sourceEdid') },
                { value: 'combined', label: t('settings.auto.sourceCombined') }
              ]}
              onChange={(v) => patch((d) => (d.autoResolutions.sourcePriority = v))}
            />
          </Field>
          <div className="grid-4">
            <NumberField
              label={t('settings.auto.minRefresh')}
              value={draft.autoResolutions.edidModeFiltering.minRefreshRate}
              min={1}
              max={1000}
              onChange={(v) => patch((d) => (d.autoResolutions.edidModeFiltering.minRefreshRate = v))}
            />
            <NumberField
              label={t('settings.auto.maxRefresh')}
              value={draft.autoResolutions.edidModeFiltering.maxRefreshRate}
              min={1}
              max={1000}
              onChange={(v) => patch((d) => (d.autoResolutions.edidModeFiltering.maxRefreshRate = v))}
            />
            <NumberField
              label={t('settings.auto.minWidth')}
              value={draft.autoResolutions.edidModeFiltering.minResolutionWidth}
              min={160}
              max={10240}
              onChange={(v) => patch((d) => (d.autoResolutions.edidModeFiltering.minResolutionWidth = v))}
            />
            <NumberField
              label={t('settings.auto.maxWidth')}
              value={draft.autoResolutions.edidModeFiltering.maxResolutionWidth}
              min={160}
              max={10240}
              onChange={(v) => patch((d) => (d.autoResolutions.edidModeFiltering.maxResolutionWidth = v))}
            />
            <NumberField
              label={t('settings.auto.minHeight')}
              value={draft.autoResolutions.edidModeFiltering.minResolutionHeight}
              min={120}
              max={4320}
              onChange={(v) => patch((d) => (d.autoResolutions.edidModeFiltering.minResolutionHeight = v))}
            />
            <NumberField
              label={t('settings.auto.maxHeight')}
              value={draft.autoResolutions.edidModeFiltering.maxResolutionHeight}
              min={120}
              max={4320}
              onChange={(v) => patch((d) => (d.autoResolutions.edidModeFiltering.maxResolutionHeight = v))}
            />
          </div>
          <Toggle
            checked={draft.autoResolutions.edidModeFiltering.excludeFractionalRates}
            onChange={(v) => patch((d) => (d.autoResolutions.edidModeFiltering.excludeFractionalRates = v))}
            label={t('settings.auto.excludeFractional')}
            sublabel={t('settings.auto.excludeFractionalSub')}
          />
        </div>
      </Card>

      <Card
        icon={FileCode2}
        title={t('settings.config.title')}
        subtitle={`${prefs.baseDir}\\vdd_settings.xml`}
        actions={
          <>
            <button type="button" className="btn ghost small" onClick={() => void window.vdd.system.openPath('base')}>
              <FolderOpen size={13} /> {t('settings.config.openFolder')}
            </button>
            <button type="button" className="btn small" onClick={() => void openXmlPreview()}>
              <FileCode2 size={13} /> {dirty ? t('settings.config.preview') : t('settings.config.viewXml')}
            </button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="row" style={{ gap: 8 }}>
            <History size={14} style={{ color: 'var(--text-faint)' }} />
            <span className="muted" style={{ fontWeight: 580 }}>
              {t('settings.config.backups', { count: backups.length })}
            </span>
            <span className="faint" style={{ fontSize: 12 }}>
              {t('settings.config.backupsAuto')}
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7, maxHeight: 220, overflowY: 'auto' }}>
            {backups.map((backup) => (
              <div key={backup.fileName} className="backup-row">
                <Archive size={14} style={{ color: 'var(--text-faint)', flexShrink: 0 }} />
                <span className="mono" style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {backup.fileName}
                </span>
                <span className="faint">{new Date(backup.createdAt).toLocaleString()}</span>
                <button type="button" className="btn ghost small" onClick={() => void restoreBackup(backup)}>
                  <RotateCcw size={12} /> {t('common.restore')}
                </button>
              </div>
            ))}
            {backups.length === 0 && <span className="faint">{t('settings.config.noBackups')}</span>}
          </div>
        </div>
      </Card>

      <Card icon={Paintbrush} title={t('settings.app.title')}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Field label={t('settings.app.language')}>
            <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
              <span style={{ color: 'var(--text-faint)', display: 'flex' }}>
                <Languages size={14} />
              </span>
              <Segmented
                value={prefs.locale}
                options={[
                  { value: 'system', label: t('settings.locale.system') },
                  ...(['en', 'zh-CN'] as Locale[]).map((locale) => ({ value: locale, label: LOCALE_LABELS[locale] }))
                ]}
                onChange={(v) => void updatePrefs({ locale: v })}
              />
            </div>
          </Field>
          <Field label={t('settings.app.theme')}>
            <Segmented
              value={prefs.theme}
              options={[
                { value: 'dark', label: t('settings.app.themeDark') },
                { value: 'light', label: t('settings.app.themeLight') },
                { value: 'system', label: t('settings.app.themeSystem') }
              ]}
              onChange={(v) => void updatePrefs({ theme: v })}
            />
          </Field>
          <Field label={t('settings.app.accent')}>
            <div className="row wrap" style={{ gap: 8 }}>
              {ACCENT_PRESETS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={t('settings.app.accentChoice', { color })}
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: '50%',
                    background: color,
                    border: prefs.accent === color ? '2px solid var(--text)' : '2px solid transparent',
                    boxShadow: prefs.accent === color ? `0 0 12px ${color}` : 'none'
                  }}
                  onClick={() => void updatePrefs({ accent: color })}
                />
              ))}
              <input type="color" value={prefs.accent} onChange={(e) => void updatePrefs({ accent: e.target.value })} />
            </div>
          </Field>
          <DriverFolderField />
        </div>
      </Card>

      <Modal
        open={xmlOpen}
        title={diff ? t('settings.xml.dirtyTitle') : t('settings.xml.title')}
        icon={FileCode2}
        onClose={() => setXmlOpen(false)}
        wide
        footer={
          <button type="button" className="btn ghost" onClick={() => setXmlOpen(false)}>
            {t('common.close')}
          </button>
        }
      >
        {diff ? (
          <div className="diff-view" style={{ maxHeight: '56vh' }}>
            {diff.map((line, idx) =>
              'count' in line ? (
                <div key={idx} className="diff-line ctx" style={{ opacity: 0.5, fontStyle: 'italic' }}>
                  <span className="gutter">⋯</span>
                  <span> {t('settings.xml.unchanged', { count: line.count })}</span>
                </div>
              ) : (
                <div key={idx} className={`diff-line ${line.type}`}>
                  <span className="gutter">{line.type === 'add' ? '+' : line.type === 'del' ? '−' : ''}</span>
                  <span>{line.text || ' '}</span>
                </div>
              )
            )}
          </div>
        ) : (
          <pre
            className="diff-view selectable-text"
            style={{ maxHeight: '56vh', padding: 14, whiteSpace: 'pre-wrap' }}
          >
            {rawXml}
          </pre>
        )}
      </Modal>
    </div>
  )
}

/**
 * Driver folder control. The app keeps the VDDPATH registry value (which the
 * driver reads its settings path from) and this preference in lockstep:
 * changes are written to the registry first and only applied once verified.
 */
function DriverFolderField(): React.JSX.Element {
  const t = useT()
  const prefs = useUi((s) => s.prefs)
  const setBaseDir = useUi((s) => s.setBaseDir)
  const toast = useUi((s) => s.toast)
  const load = useSettings((s) => s.load)

  const [value, setValue] = useState(prefs.baseDir)
  const [applying, setApplying] = useState(false)

  // Follow external changes (registry sync at startup, reset, etc.).
  useEffect(() => setValue(prefs.baseDir), [prefs.baseDir])

  const isDefault = prefs.baseDir.toLowerCase() === DEFAULT_BASE_DIR.toLowerCase()
  const edited = value.trim().length > 0 && value.trim().toLowerCase() !== prefs.baseDir.toLowerCase()

  const apply = async (target: string): Promise<void> => {
    setApplying(true)
    try {
      const result = await setBaseDir(target)
      if (result.ok) {
        await load()
        toast('success', t('settings.toast.folderUpdated'), t('settings.toast.folderUpdatedMsg', { path: result.prefs.baseDir }))
      } else {
        toast('error', t('settings.toast.folderNotChanged'), result.error)
      }
    } finally {
      setApplying(false)
    }
  }

  return (
    <Field label={t('settings.app.driverFolder')} hint={t('settings.app.driverFolderHint', { default: DEFAULT_BASE_DIR })}>
      <div className="row" style={{ gap: 8 }}>
        <input
          type="text"
          value={value}
          className="mono"
          style={{ flex: 1 }}
          disabled={applying}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && edited && void apply(value.trim())}
        />
        <button type="button" className="btn small primary" disabled={!edited || applying} onClick={() => void apply(value.trim())}>
          {applying ? t('common.applying') : t('common.apply')}
        </button>
        {!isDefault && (
          <button type="button" className="btn ghost small" disabled={applying} onClick={() => void apply(DEFAULT_BASE_DIR)}>
            {t('settings.app.resetDefault')}
          </button>
        )}
      </div>
    </Field>
  )
}
