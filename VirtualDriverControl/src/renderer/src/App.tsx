import { lazy, Suspense, useEffect } from 'react'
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

  useEffect(() => {
    document.body.dataset.backdrop = window.vdd.env.backdrop
    // Audio init waits for prefs so saved routes can be re-armed.
    void initPrefs().then(() => useAudio.getState().init())
    void useDriver.getState().init()
    void useSettings.getState().load()
    void useLogs.getState().init()
    const unsubscribe = window.vdd.events.onMaximized(setMaximized)
    return unsubscribe
  }, [initPrefs, setMaximized])

  const Page = PAGES[page]

  return (
    <div className="app-shell">
      <TitleBar />
      <Sidebar />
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
