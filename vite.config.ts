import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  // Arquivos estáticos (modelos do reconhecimento facial) também ficam dentro de src/.
  publicDir: 'src/publico',
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['src/**/*.test.{ts,tsx}'],
          environment: 'node',
        },
      },
      {
        extends: true,
        test: {
          name: 'db',
          include: ['supabase/tests/**/*.test.ts'],
          environment: 'node',
          // Testes de banco compartilham o mesmo Postgres local: rodam em série.
          fileParallelism: false,
          testTimeout: 30_000,
        },
      },
    ],
  },
})
