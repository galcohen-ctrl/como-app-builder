import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages serves the build from https://galcohen-ctrl.github.io/como-app-builder/
// The prototype wires itself into the DOM once, so hot-swapping its scripts or templates left two copies of some sections
// (the phone kept the old one while the panel edited the new one). Reload the page for those files instead.
const reloadPrototype = {
  name: 'reload-prototype',
  handleHotUpdate({ file, server }) {
    if (/\/src\/(experiment|prototype|templates)\/.*\.(js|html)$/.test(file)) { server.ws.send({ type: 'full-reload' }); return []; }
  },
}

export default defineConfig(({ command }) => ({
  plugins: [react(), reloadPrototype],
  base: command === 'build' ? '/como-app-builder/' : '/',
  server: { host: '127.0.0.1', port: 5290, strictPort: true, allowedHosts: ['.ngrok-free.dev', '.ngrok-free.app'] },
  preview: { host: '127.0.0.1', port: 4290, strictPort: true },
}))
