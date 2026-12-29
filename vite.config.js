import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  // GitHub Pages serves this project site from /algopath/
  // (https://satyacomp.github.io/algopath/); dev stays at the root.
  base: command === 'build' ? '/algopath/' : '/',
  plugins: [react()],
  worker: {
    format: 'es',
  },
}))
