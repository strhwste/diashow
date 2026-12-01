import { defineConfig } from 'vite'
import { createLanHub } from './server/lan-server.mjs'

function diashowLanPlugin() {
  const hub = createLanHub({ basePath: '/diashow' })
  const attach = (middlewares: {
    use: (fn: unknown) => void
    stack?: Array<{ route: string; handle: unknown }>
  }) => {
    const handle = (req: unknown, res: unknown, next: () => void) => {
      void hub.handleRequest(req, res, next)
    }
    if (Array.isArray(middlewares.stack)) {
      middlewares.stack.unshift({ route: '', handle })
    } else {
      middlewares.use(handle)
    }
  }
  return {
    name: 'diashow-lan-sync',
    configureServer(server: {
      middlewares: { use: (fn: unknown) => void; stack?: Array<{ route: string; handle: unknown }> }
    }) {
      return () => attach(server.middlewares)
    },
    configurePreviewServer(server: {
      middlewares: { use: (fn: unknown) => void; stack?: Array<{ route: string; handle: unknown }> }
    }) {
      return () => attach(server.middlewares)
    }
  }
}

// The app is hosted on GitHub Pages at the /diashow/ subpath.
export default defineConfig({
  base: '/diashow/',
  plugins: [diashowLanPlugin()],
  build: {
    outDir: 'dist',
    sourcemap: false
  },
  server: {
    host: true,
    port: 5173
  },
  preview: {
    host: true,
    port: 4173
  }
})
