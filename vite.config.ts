import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

export default defineConfig(({ mode }) => {
  // Build de produção nunca sai com as contas demo (a senha do seed iria junto).
  // A flag mora em .env.development.local; se aparecer num build de produção, falha aqui.
  if (mode === 'production' && loadEnv(mode, process.cwd(), 'VITE_').VITE_MODO_DEMO === 'true') {
    throw new Error('VITE_MODO_DEMO=true num build de produção. Tire a flag de .env.local/.env.production*.')
  }
  return {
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
}
})
