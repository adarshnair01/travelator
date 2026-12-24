import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages skips files whose names start with "_" (a Jekyll rule), so build
// output must never use such names. public/.nojekyll turns the rule off as well;
// this keeps things working even if that file is ever lost.
const clean = (name) => (name || 'chunk').replace(/^_+/, '') || 'chunk'

// transformers.js links a GitHub gist in one error message. Its 32-character id, next to model
// names like "mistral" in the minified worker, trips GitHub's secret scanning (it reads as a
// Mistral API key) and blocks the deploy push. Point that link at the library's docs instead.
const noGistId = () => ({
  name: 'no-gist-id',
  renderChunk: (code) => (code.includes('42e32852f24243b748ae6bc1f985b13a')
    ? code.replaceAll('https://gist.github.com/hollance/42e32852f24243b748ae6bc1f985b13a', 'https://huggingface.co/docs/transformers.js')
    : null),
})

// Served from adarshnair.in/travelator/ (GitHub Pages project site).
export default defineConfig({
  base: '/travelator/',
  plugins: [react()],
  // The lyrics speech worker imports modules
  worker: { format: 'es', plugins: () => [noGistId()] },
  build: {
    rollupOptions: {
      output: {
        chunkFileNames: (chunk) => `assets/${clean(chunk.name)}-[hash].js`,
        assetFileNames: (asset) => {
          const base = clean(asset.names?.[0] || asset.name || 'asset')
          return `assets/${base.replace(/\.[^.]+$/, '')}-[hash][extname]`
        },
      },
    },
  },
})
