import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  // relative base so the built app works from any folder / GitHub Pages subpath
  base: './',
  plugins: [vue()],
  worker: { format: 'es' },
  test: { environment: 'node' },
})
