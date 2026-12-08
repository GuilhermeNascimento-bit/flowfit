import type { Database } from './database.types'

export type Perfil = Database['public']['Enums']['perfil_usuario']

export const NOME_PERFIL: Record<Perfil, string> = {
  gerente: 'Gerente',
  personal: 'Personal',
  recepcao: 'Recepção',
}

/** Página inicial de cada perfil depois do login. */
export const ROTA_INICIAL: Record<Perfil, string> = {
  gerente: '/painel',
  personal: '/inicio',
  recepcao: '/inicio',
}

export interface ItemMenu {
  rota: string
  rotulo: string
}

/** Menu por perfil. Esconder no menu é só conforto: quem garante o acesso é o RLS. */
export const MENU: Record<Perfil, ItemMenu[]> = {
  gerente: [
    { rota: '/painel', rotulo: 'Painel' },
    { rota: '/alunos', rotulo: 'Alunos' },
    { rota: '/equipe', rotulo: 'Equipe' },
    { rota: '/cadastro', rotulo: 'Cadastrar aluno' },
    { rota: '/catraca', rotulo: 'Catraca' },
    { rota: '/catraca-virtual', rotulo: 'Catraca virtual' },
    { rota: '/biometria', rotulo: 'Biometria' },
    { rota: '/auditoria', rotulo: 'Auditoria' },
    { rota: '/regras', rotulo: 'Regras' },
  ],
  personal: [
    { rota: '/inicio', rotulo: 'Início' },
    { rota: '/alunos', rotulo: 'Meus alunos' },
  ],
  recepcao: [
    { rota: '/inicio', rotulo: 'Início' },
    { rota: '/cadastro', rotulo: 'Cadastrar aluno' },
    { rota: '/biometria', rotulo: 'Biometria' },
  ],
}

export function podeAcessar(perfil: Perfil, rota: string) {
  return MENU[perfil].some((item) => rota === item.rota || rota.startsWith(`${item.rota}/`))
}
