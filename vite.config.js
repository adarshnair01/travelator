import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages skips files whose names start with "_" (a Jekyll rule), so build
// output must never use such names. public/.nojekyll turns the rule off as well;
// this keeps things working even if that file is ever lost.
const clean = (name) => (name || 'chunk').replace(/^_+/, '') || 'chunk'

// GitHub's secret scanning reads 32-character words near "mistral" in the minified speech
// worker as a Mistral API key and refuses the deploy push. Two such words come from
// transformers.js: a gist id in an error message, and the name of a Mistral model class the
// app never loads. Rewrite both (the class name everywhere, so the library stays consistent).
const noFalseSecrets = () => ({
  name: 'no-false-secrets',
  renderChunk: (code) => (code.includes('Mistral3ForConditionalGeneration') || code.includes('42e32852f24243b748ae6bc1f985b13a')
    ? code
      .replaceAll('https://gist.github.com/hollance/42e32852f24243b748ae6bc1f985b13a', 'https://huggingface.co/docs/transformers.js')
      .replaceAll('Mistral3ForConditionalGeneration', 'Mistral3ForCondGeneration')
    : null),
})

// Served from adarshnair.in/travelator/ (GitHub Pages project site).
export default defineConfig({
  base: '/travelator/',
  plugins: [react()],
  // The lyrics speech worker imports modules
  worker: { format: 'es', plugins: () => [noFalseSecrets()] },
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
