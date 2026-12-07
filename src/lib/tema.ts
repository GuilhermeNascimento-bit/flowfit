// Tema: 'sistema' segue o sistema operacional; 'claro'/'escuro' forçam. Sem escolha salva, escuro.
export type Tema = 'sistema' | 'claro' | 'escuro'

const CHAVE = 'flowfit:tema'
const ORDEM: Tema[] = ['sistema', 'claro', 'escuro']

export const ROTULO_TEMA: Record<Tema, string> = {
  sistema: 'Tema: automático',
  claro: 'Tema: claro',
  escuro: 'Tema: escuro',
}

export function lerTema(): Tema {
  const salvo = localStorage.getItem(CHAVE)
  return ORDEM.includes(salvo as Tema) ? (salvo as Tema) : 'escuro'
}

export function aplicarTema(tema: Tema) {
  const html = document.documentElement
  if (tema === 'sistema') html.removeAttribute('data-tema')
  else html.setAttribute('data-tema', tema)
  localStorage.setItem(CHAVE, tema)
}

export function proximoTema(tema: Tema): Tema {
  return ORDEM[(ORDEM.indexOf(tema) + 1) % ORDEM.length] ?? 'sistema'
}
