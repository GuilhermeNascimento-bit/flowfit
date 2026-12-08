import type { ReactNode } from 'react'

/**
 * Ícones da referência (docs/flowfit-referencia): 24×24, traço 2, pontas redondas.
 * Os marcados "novo" não existem na referência e foram desenhados no mesmo estilo.
 */
const DESENHOS = {
  inicio: <path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z" />,
  treinos: <path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12" />,
  evolucao: <path d="M5 20V11M12 20V4M19 20v-6" />,
  perfil: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4 5-6 8-6s6.5 2 8 6" />
    </>
  ),
  alunos: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2 20c1-3.5 4-5 7-5s6 1.5 7 5" />
      <path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 15c2 .8 3.4 2.4 4 5" />
    </>
  ),
  agenda: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  ajustes: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" />
    </>
  ),
  cadastro: <path d="M12 5v14M5 12h14" />,
  atribuir: <path d="M8 12h8M10 7H7a5 5 0 0 0 0 10h3M14 7h3a5 5 0 0 1 0 10h-3" />,
  anamneses: (
    <>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 4h6v3H9zM9 12h6M9 16h4" />
    </>
  ),
  qr: (
    <>
      <rect x="3" y="3" width="7" height="7" />
      <rect x="14" y="3" width="7" height="7" />
      <rect x="3" y="14" width="7" height="7" />
      <path d="M14 14h3v3M21 14v7h-7" />
    </>
  ),
  busca: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-4-4" />
    </>
  ),
  // novo: catraca (poste, base e braços)
  catraca: <path d="M8 3v18M5 21h6M8 8h12M8 8l9 8" />,
  // novo: catraca virtual (celular com confirmação)
  'catraca-virtual': (
    <>
      <rect x="6" y="2" width="12" height="20" rx="2" />
      <path d="M10 18h4M9 10l2 2 4-4" />
    </>
  ),
  // novo: biometria (rosto dentro da moldura de leitura)
  biometria: (
    <path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3M9 10h.01M15 10h.01M9.5 15a3.5 3.5 0 0 0 5 0" />
  ),
  // novo: auditoria (relógio com seta de histórico)
  auditoria: <path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2" />,
  // novo: sair (porta com seta para fora)
  sair: <path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3M16 17l5-5-5-5M21 12H9" />,
} satisfies Record<string, ReactNode>

// Apelidos: mesmo desenho, nome do contexto.
const APELIDOS = {
  painel: 'evolucao',
  equipe: 'alunos',
  aluno: 'perfil',
  regras: 'ajustes',
} as const satisfies Record<string, keyof typeof DESENHOS>

export type NomeIcone = keyof typeof DESENHOS | keyof typeof APELIDOS

interface Props {
  nome: NomeIcone
  tamanho?: 22 | 20 | 40
  className?: string
}

export default function Icone({ nome, tamanho = 22, className }: Props) {
  const chave = nome in APELIDOS ? APELIDOS[nome as keyof typeof APELIDOS] : (nome as keyof typeof DESENHOS)
  return (
    <svg
      className={className}
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {DESENHOS[chave]}
    </svg>
  )
}
