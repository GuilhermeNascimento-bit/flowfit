export type Tom = 'perigo' | 'alerta' | 'sucesso' | 'neutro' | 'info'

/** Status curto, na cor da anilha. O texto sempre diz o status; a cor só reforça. */
export default function Etiqueta({ tom, children }: { tom: Tom; children: React.ReactNode }) {
  return <span className={`etiqueta ${tom}`}>{children}</span>
}
