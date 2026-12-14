import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import '@/index.css'
import { initA11y } from '@/lib/a11y'
import {
  checkForAppUpdate,
  shouldReloadOnControllerChange,
  CONTROLLER_RELOAD_KEY,
} from '@/lib/appUpdate'

initA11y()

ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
)

// PWA + stale-bundle defence (production only, so dev/HMR is never
// served stale; API responses are never cached by sw.js):
//  - register with updateViaCache:'none' so the browser always checks
//    the network for a new sw.js instead of its HTTP cache;
//  - proactively registration.update() on load, on tab refocus, and
//    every 30 minutes (long-lived tabs on low-end phones);
//  - when a NEW worker takes control, reload once (sessionStorage
//    guard; never on first install) so the page runs the new bundle;
//  - compare this bundle's build id against /version.json (no-store)
//    and reload once on mismatch — covers cached shells even before
//    a new worker activates.
if (import.meta.env.PROD) {
  const runVersionCheck = () => {
    checkForAppUpdate({
      currentVersion: typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '',
      storage: window.sessionStorage,
      cachesObj: 'caches' in window ? window.caches : undefined,
      reload: () => window.location.reload(),
    }).catch(() => {})
  }

  if ('serviceWorker' in navigator) {
    const hadController = Boolean(navigator.serviceWorker.controller)
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      let already = false
      try {
        already = window.sessionStorage.getItem(CONTROLLER_RELOAD_KEY) === '1'
        if (shouldReloadOnControllerChange(hadController, already)) {
          window.sessionStorage.setItem(CONTROLLER_RELOAD_KEY, '1')
          window.location.reload()
        }
      } catch { /* storage unavailable — version check still guards */ }
    })

    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js', { updateViaCache: 'none' })
        .then((registration) => {
          registration.update().catch(() => {})
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
              registration.update().catch(() => {})
              runVersionCheck()
            }
          })
          window.setInterval(() => {
            registration.update().catch(() => {})
            runVersionCheck()
          }, 30 * 60 * 1000)
        })
        .catch(() => {})
      runVersionCheck()
    })
  } else {
    window.addEventListener('load', runVersionCheck)
  }
}
