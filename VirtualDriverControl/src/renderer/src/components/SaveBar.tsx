import { AnimatePresence, motion } from 'motion/react'
import { Loader2, RotateCcw, Save, Zap } from 'lucide-react'
import { useT } from '@renderer/i18n'
import { useDriver } from '@renderer/stores/driver'
import { useSettings } from '@renderer/stores/settings'

export function SaveBar(): React.JSX.Element {
  const t = useT()
  const dirty = useSettings((s) => s.dirty)
  const discard = useSettings((s) => s.discard)
  const save = useSettings((s) => s.save)
  const busy = useDriver((s) => s.busy)
  const online = useDriver((s) => s.status?.pipeConnected === true)
  const saveAndApply = useDriver((s) => s.saveAndApply)

  return (
    <AnimatePresence>
      {dirty && (
        <motion.div
          className="save-bar"
          initial={{ opacity: 0, y: 26 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.2, ease: [0.2, 0.9, 0.25, 1] }}
        >
          <span className="save-bar-text">{t('saveBar.unsaved')}</span>
          <button type="button" className="btn ghost small" disabled={busy !== null} onClick={discard}>
            <RotateCcw size={13} />
            {t('saveBar.discard')}
          </button>
          <button type="button" className="btn small" disabled={busy !== null} onClick={() => void save()}>
            <Save size={13} />
            {t('common.save')}
          </button>
          <button
            type="button"
            className="btn primary small"
            disabled={busy !== null}
            title={online ? t('saveBar.hintOnline') : t('saveBar.hintOffline')}
            onClick={() => void saveAndApply()}
          >
            {busy !== null ? <Loader2 size={13} className="spin" /> : <Zap size={13} />}
            {t('saveBar.saveApply')}
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
