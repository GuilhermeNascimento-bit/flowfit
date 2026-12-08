import { createContext, useContext } from 'react'

// Função que mostra o aviso "Em breve" (fornecida pelo <EmBreveProvider>).
export type AvisarEmBreve = (rotulo?: string) => void

// Sem provider não quebra a tela: o aviso só não aparece.
export const EmBreveContexto = createContext<AvisarEmBreve>(() => {})

/** Retorna `avisar(rotulo)`, que mostra o aviso "Em breve" por 2 s. */
export function useEmBreve() {
  return useContext(EmBreveContexto)
}
