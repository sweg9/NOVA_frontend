import { defineNetwork, InterceptorSource } from 'msw/experimental'
import { FetchInterceptor } from '@mswjs/interceptors/fetch'
import { WebSocketInterceptor } from '@mswjs/interceptors/WebSocket'
import { handlers } from './handlers'

// The mock for the Claude artifact build (demo/film only, `npm run build:artifact`). An artifact
// page cannot run a service worker, so the same handlers answer fetch and the live WebSocket
// inside the page instead. Storage can be refused in an artifact frame; then a memory copy is
// used so the page still opens (display preferences only).

function memoryStorageIfBlocked() {
  try {
    const k = '__nova_probe'
    window.localStorage.setItem(k, '1')
    window.localStorage.removeItem(k)
  } catch {
    const data = new Map<string, string>()
    const mem: Storage = {
      get length() { return data.size },
      clear: () => data.clear(),
      getItem: (k) => data.get(k) ?? null,
      key: (i) => [...data.keys()][i] ?? null,
      removeItem: (k) => void data.delete(k),
      setItem: (k, v) => void data.set(k, String(v)),
    }
    Object.defineProperty(window, 'localStorage', { value: mem, configurable: true })
  }
}

export async function startInPageMock() {
  memoryStorageIfBlocked()
  const network = defineNetwork({
    sources: [new InterceptorSource({ interceptors: [new FetchInterceptor(), new WebSocketInterceptor()] })],
    handlers,
    onUnhandledFrame: 'bypass',
  })
  await network.enable()
}
