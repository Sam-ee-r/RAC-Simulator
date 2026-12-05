import { execSync } from 'node:child_process'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/** Commit of the checkout, marked if there are uncommitted changes. */
function commit() {
  try {
    const git = (args: string) => execSync(`git ${args}`, { encoding: 'utf8' }).trim()
    return git('rev-parse --short HEAD') + (git('status --porcelain -- ../../rac_sim ../backend .') ? '+changes' : '')
  } catch { return 'unknown' }
}

// While building, /api goes to the FastAPI server (python webapp/run.py).
export default defineConfig({
  define: { __BUILD__: JSON.stringify(commit()) },
  plugins: [react(), tailwindcss()],
  server: { port: 5173, proxy: { '/api': { target: 'http://127.0.0.1:8000', changeOrigin: true } } },
  build: { chunkSizeWarningLimit: 900 },
})
