import { defineConfig } from 'vitest/config'

// Unit tests cover plain TS in src/lib and src/utils; React Native components are not run here.
export default defineConfig({
  // Exam times are Toronto times; run in that zone so local-time assertions read naturally.
  test: { include: ['src/**/*.test.ts'], env: { TZ: 'America/Toronto' } },
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
})
