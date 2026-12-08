/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string
}

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  base: '/weekly-meal-planner/',
  plugins: [react()],
  define: {
    // בפיתוח מקומי מוצג "dev", ובבנייה מספר הגרסה מתוך package.json (DESIGN §10)
    __APP_VERSION__: JSON.stringify(command === 'serve' ? 'dev' : pkg.version),
  },
  test: {
    environment: 'node',
  },
}))
