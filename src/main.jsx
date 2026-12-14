import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import '@/index.css'
import { initA11y } from '@/lib/a11y'

initA11y()

ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
)

// PWA: installable + offline shell (low-data students). Production only so
// dev/HMR is never served stale. API responses are never cached by sw.js.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
