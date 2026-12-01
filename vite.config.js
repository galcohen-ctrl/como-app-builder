import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages serves the build from https://galcohen-ctrl.github.io/como-app-builder/
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'build' ? '/como-app-builder/' : '/',
  server: { host: '127.0.0.1', port: 5290, strictPort: true, allowedHosts: ['.ngrok-free.dev', '.ngrok-free.app'] },
  preview: { host: '127.0.0.1', port: 4290, strictPort: true },
}))
