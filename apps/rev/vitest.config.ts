import { defineConfig } from 'vitest/config'

// Unit tests cover plain TS in src/lib and src/utils; React Native components are not run here.
export default defineConfig({
  test: { include: ['src/**/*.test.ts'] },
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
})
