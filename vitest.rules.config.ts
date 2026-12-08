import { defineConfig } from 'vitest/config'

// בדיקות כללי האבטחה. רצות מול ה-Firestore Emulator: npm run test:rules
export default defineConfig({
  test: {
    include: ['tests/rules/**/*.test.ts'],
    environment: 'node',
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 30000,
  },
})
