import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Use /PawnStar/ for GitHub Pages project sites. Override with VITE_BASE if needed.
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE || '/PawnStar/',
})
