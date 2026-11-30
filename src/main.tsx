import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, MemoryRouter } from 'react-router-dom'
import App from './App'
import { LiveProvider } from './live/LiveProvider'
import './styles.css'

const ARTIFACT = import.meta.env.VITE_ARTIFACT === 'on'
// The notebook layout (styles.css) only with ?wide in the address; the phone layout otherwise.
if (new URLSearchParams(location.search).has('wide')) document.documentElement.dataset.wide = ''
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } })

async function start() {
  // 목업은 개발 모드에서 기본으로 켜짐. 실제 서버로 붙이려면 `npm run dev:real`.
  if (ARTIFACT) {
    // demo/film: the Claude artifact build answers the API inside the page (no service worker there).
    const { startInPageMock } = await import('./mocks/inpage')
    await startInPageMock()
  } else if (import.meta.env.DEV && import.meta.env.VITE_MOCK !== 'off') {
    const { worker } = await import('./mocks/browser')
    await worker.start({ onUnhandledFrame: 'bypass' })
  }
  // An artifact page cannot keep its own URL paths, so the routes live in memory there.
  const Router = ARTIFACT ? MemoryRouter : BrowserRouter
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <LiveProvider>
          <Router>
            <App />
          </Router>
        </LiveProvider>
      </QueryClientProvider>
    </StrictMode>,
  )
}

start()
