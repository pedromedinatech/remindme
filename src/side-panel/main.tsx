import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../index.css'
import { LocaleProvider } from '../LocaleContext'
import { SidePanel } from './SidePanel'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LocaleProvider>
      <SidePanel />
    </LocaleProvider>
  </StrictMode>
)
