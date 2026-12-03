import { lazy, Suspense, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { SaveBar } from './components/SaveBar'
import { Sidebar } from './components/Sidebar'
import { TitleBar } from './components/TitleBar'
import { Toasts } from './components/Toasts'
import { DashboardPage } from './pages/DashboardPage'
import { useAudio } from './stores/audio'
import { useDriver } from './stores/driver'
import { useLogs } from './stores/logs'
import { useSettings } from './stores/settings'
import { useUi, type PageId } from './stores/ui'
import type { WindowPresentation } from '@shared/types'

const PAGES = {
  dashboard: DashboardPage,
  displays: lazy(() => import('./pages/DisplaysPage').then(({ DisplaysPage }) => ({ default: DisplaysPage }))),
  color: lazy(() => import('./pages/ColorPage').then(({ ColorPage }) => ({ default: ColorPage }))),
  edid: lazy(() => import('./pages/EdidPage').then(({ EdidPage }) => ({ default: EdidPage }))),
  gpu: lazy(() => import('./pages/GpuPage').then(({ GpuPage }) => ({ default: GpuPage }))),
  audio: lazy(() => import('./pages/AudioPage').then(({ AudioPage }) => ({ default: AudioPage }))),
  console: lazy(() => import('./pages/ConsolePage').then(({ ConsolePage }) => ({ default: ConsolePage }))),
  settings: lazy(() => import('./pages/SettingsPage').then(({ SettingsPage }) => ({ default: SettingsPage })))
} satisfies Record<PageId, React.ComponentType>

export default function App(): React.JSX.Element {
  const page = useUi((s) => s.page)
  const initPrefs = useUi((s) => s.initPrefs)
  const setMaximized = useUi((s) => s.setMaximized)
  const setPage = useUi((s) => s.setPage)
  const [trayMode, setTrayMode] = useState({ trayAvailable: false, trayOnly: false })

  useEffect(() => {
    document.body.dataset.backdrop = window.vdd.env.backdrop
    // Audio init waits for prefs so saved routes can be re-armed.
    void initPrefs().then(() => useAudio.getState().init())
    void useDriver.getState().init()
    void useSettings.getState().load()
    void useLogs.getState().init()
    let active = true
    const showPresentation = (presentation: WindowPresentation): void => {
      if (!active || !presentation) return
      const { trayOnly, trayAvailable } = presentation
      setTrayMode({ trayOnly, trayAvailable })
      setPage(presentation.page)
    }
    const unsubscribe = [
      window.vdd.events.onMaximized(setMaximized),
      window.vdd.events.onWindowPresentation(showPresentation),
      window.vdd.events.onTrayConfigChanged(() => {
        if (!useSettings.getState().dirty) void useSettings.getState().load()
      }),
      useSettings.subscribe((state, previous) => {
        if (state.dirty !== previous.dirty) window.vdd.window.setUnsavedSettings(state.dirty)
      })
    ]
    void window.vdd.window.presentation().then(showPresentation)
    return () => {
      active = false
      unsubscribe.forEach((dispose) => dispose())
    }
  }, [initPrefs, setMaximized, setPage])

  const Page = PAGES[page]

  return (
    <div className={trayMode.trayOnly ? 'app-shell tray-panel' : 'app-shell'}>
      <TitleBar {...trayMode} />
      {!trayMode.trayOnly && <Sidebar />}
      <main className="app-main">
        <AnimatePresence mode="wait">
          <motion.div
            key={page}
            className="page-scroll"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.2, 0.9, 0.25, 1] }}
          >
            <Suspense fallback={null}>
              <Page />
            </Suspense>
          </motion.div>
        </AnimatePresence>
        <SaveBar />
      </main>
      <Toasts />
    </div>
  )
}
