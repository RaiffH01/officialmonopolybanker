import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { Toaster } from 'sonner'
import './index.css'
import { LocalGame, OnlineGame } from './pages/Game.js'
import { Home } from './pages/Home.js'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/bank" element={<LocalGame />} />
        <Route path="/game/:code" element={<OnlineGame />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
    <Toaster position="top-center" theme="system" richColors />
  </StrictMode>,
)
