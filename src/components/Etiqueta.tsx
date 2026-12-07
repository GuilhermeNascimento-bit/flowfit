export type Tom = 'perigo' | 'alerta' | 'sucesso' | 'neutro'

export default function Etiqueta({ tom, children }: { tom: Tom; children: React.ReactNode }) {
  return <span className={`etiqueta ${tom}`}>{children}</span>
}
