import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { applyLocalePreference } from './i18n'
import './styles/global.css'

// Pick the language from the Windows locale before the first paint so a
// Chinese system does not flash English; saved preferences refine it once the
// preload bridge has delivered them.
applyLocalePreference('system', window.vdd.env.systemLocale)

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
