import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import 'leaflet/dist/leaflet.css'
import App from './App.jsx'

const surfaceError = (label, message) => {
  const el = document.getElementById('root')
  if (!el) return
  const pre = document.createElement('pre')
  pre.style.padding = '24px'
  pre.style.background = '#1f2933'
  pre.style.color = '#f8fafc'
  pre.style.borderRadius = '16px'
  pre.style.fontSize = '14px'
  pre.style.lineHeight = '1.6'
  pre.textContent = `[${label}] ${message}`
  el.innerHTML = ''
  el.appendChild(pre)
}

window.addEventListener('error', (event) => {
  surfaceError('error', `${event.message} (${event.filename}:${event.lineno}:${event.colno})`)
})

window.addEventListener('unhandledrejection', (event) => {
  surfaceError('unhandledrejection', event.reason instanceof Error ? event.reason.stack || event.reason.message : String(event.reason))
})

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
)
