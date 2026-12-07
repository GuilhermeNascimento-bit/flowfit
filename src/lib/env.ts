export interface ConfigSupabase {
  url: string
  anonKey: string
}

/** Lê e valida as variáveis do Supabase. Falha cedo, com mensagem clara, se faltar algo. */
export function lerConfigSupabase(env: Record<string, string | undefined>): ConfigSupabase {
  const url = env.VITE_SUPABASE_URL?.trim()
  const anonKey = env.VITE_SUPABASE_ANON_KEY?.trim()

  const faltando = [
    !url && 'VITE_SUPABASE_URL',
    !anonKey && 'VITE_SUPABASE_ANON_KEY',
  ].filter(Boolean)

  if (faltando.length > 0 || !url || !anonKey) {
    throw new Error(`Variáveis ausentes: ${faltando.join(', ')}. Veja o .env.example.`)
  }

  try {
    new URL(url)
  } catch {
    throw new Error(`VITE_SUPABASE_URL inválida: "${url}"`)
  }

  return { url, anonKey }
}
