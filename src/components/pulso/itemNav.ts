import type { NomeIcone } from './Icone'

// Item de navegação usado pela NavInferior (celular) e pelo MenuLateral (PC).
export interface ItemNav {
  rotulo: string
  icone: NomeIcone
  /** Rota do react-router. */
  para?: string
  /** Só fica ativo na rota exata (use na rota raiz, ex.: "/"). */
  exato?: boolean
  /** Bloco da referência sem função ainda: visual igual, aria-disabled, avisa "Em breve". */
  emBreve?: boolean
  aoTocar?: () => void
}
