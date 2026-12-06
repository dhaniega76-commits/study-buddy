import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { AuthProvider } from './hooks/useAuth.jsx'
import './styles/tokens.css'
import './styles/base.css'
import './styles/layout.css'
import './styles/components.css'
import './styles/pages.css'
import './styles/dashboard.css'
import './styles/booking.css'
import './styles/interactions.css'
import './styles/scene.css'
import { startThemeClock } from './lib/timeTheme'

startThemeClock() // terapkan palet sesuai jam sebelum halaman tampil

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <AuthProvider>
      <App />
    </AuthProvider>
  </BrowserRouter>
)
