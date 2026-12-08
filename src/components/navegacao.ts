// Itens de navegação de cada perfil (referência: docs/flowfit-referencia).
// Quem garante o acesso é o RLS + lib/perfil.ts; aqui é só a apresentação.
import type { Perfil } from '../lib/perfil'
import type { ItemNav } from './pulso'

/** Item do celular que abre a folha de menu (Perfil / Ajustes) em vez de navegar. */
export const ABRE_FOLHA = 'folha'

export interface Navegacao {
  /** Menu lateral do PC (null = perfil usado só no celular). */
  lateral: ItemNav[] | null
  /** Barra inferior do celular. Item sem `para` e sem `emBreve` abre a folha. */
  celular: ItemNav[]
  /** Itens extras da folha (o que não coube na barra inferior). */
  folha: ItemNav[]
}

export const NAVEGACAO: Record<Perfil, Navegacao> = {
  // gerente.html (celular) + menu lateral no PC com todas as áreas do gerente.
  gerente: {
    lateral: [
      { rotulo: 'Painel', icone: 'painel', para: '/painel' },
      { rotulo: 'Alunos', icone: 'aluno', para: '/alunos' },
      { rotulo: 'Equipe', icone: 'equipe', para: '/equipe' },
      { rotulo: 'Cadastrar aluno', icone: 'cadastro', para: '/cadastro' },
      { rotulo: 'Catraca', icone: 'catraca', para: '/catraca' },
      { rotulo: 'Catraca virtual', icone: 'catraca-virtual', para: '/catraca-virtual' },
      { rotulo: 'Biometria', icone: 'biometria', para: '/biometria' },
      { rotulo: 'Auditoria', icone: 'auditoria', para: '/auditoria' },
      { rotulo: 'Regras', icone: 'regras', para: '/regras' },
    ],
    celular: [
      { rotulo: 'Painel', icone: 'painel', para: '/painel' },
      { rotulo: 'Equipe', icone: 'equipe', para: '/equipe' },
      { rotulo: 'Alunos', icone: 'aluno', para: '/alunos' },
      { rotulo: 'Ajustes', icone: 'ajustes' },
    ],
    folha: [
      { rotulo: 'Regras', icone: 'regras', para: '/regras' },
      { rotulo: 'Cadastrar aluno', icone: 'cadastro', para: '/cadastro' },
      { rotulo: 'Catraca', icone: 'catraca', para: '/catraca' },
      { rotulo: 'Catraca virtual', icone: 'catraca-virtual', para: '/catraca-virtual' },
      { rotulo: 'Biometria', icone: 'biometria', para: '/biometria' },
      { rotulo: 'Auditoria', icone: 'auditoria', para: '/auditoria' },
    ],
  },
  // personal.html: app de celular, também no PC.
  personal: {
    lateral: null,
    celular: [
      { rotulo: 'Início', icone: 'inicio', para: '/inicio' },
      { rotulo: 'Alunos', icone: 'alunos', para: '/alunos' },
      { rotulo: 'Agenda', icone: 'agenda', emBreve: true },
      { rotulo: 'Perfil', icone: 'perfil' },
    ],
    folha: [],
  },
  // recepcao-desktop.html (PC) + barra inferior no celular.
  recepcao: {
    lateral: [
      { rotulo: 'Início', icone: 'inicio', para: '/inicio' },
      { rotulo: 'Cadastro', icone: 'cadastro', para: '/cadastro' },
      { rotulo: 'Atribuir personal', icone: 'atribuir', emBreve: true },
      { rotulo: 'Anamneses', icone: 'anamneses', emBreve: true },
      { rotulo: 'Personal externo', icone: 'qr', emBreve: true },
      { rotulo: 'Alunos', icone: 'alunos', emBreve: true },
      { rotulo: 'Biometria', icone: 'biometria', para: '/biometria' },
    ],
    celular: [
      { rotulo: 'Início', icone: 'inicio', para: '/inicio' },
      { rotulo: 'Cadastro', icone: 'cadastro', para: '/cadastro' },
      { rotulo: 'Biometria', icone: 'biometria', para: '/biometria' },
      { rotulo: 'Perfil', icone: 'perfil' },
    ],
    folha: [],
  },
}
