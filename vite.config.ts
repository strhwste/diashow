import { defineConfig } from 'vite'

// The app is hosted on GitHub Pages at the /diashow/ subpath.
export default defineConfig({
  base: '/diashow/',
  build: {
    outDir: 'dist',
    sourcemap: false
  },
  server: {
    port: 5173
  }
})
