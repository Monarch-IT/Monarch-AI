import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],

  // Ensure assets are loaded relatively
  base: './',

  // Tauri expects a fixed port, failOnPortConflict: false
  server: {
    port: 5173,
    strictPort: false,
  },

  // Build optimizations for production
  build: {
    // Tauri uses Chromium-based webview, target modern browsers
    target: 'esnext',
    minify: 'esbuild',
    // Reduce chunk size for faster loading
    chunkSizeWarningLimit: 1000,
  },

  // Prevent vite from obscuring rust errors
  clearScreen: false,
})
