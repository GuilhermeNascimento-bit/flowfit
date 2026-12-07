/**
 * Fundo vivo atrás do vidro: brasa. Um brilho vermelho forte desce do alto, uma brasa funda
 * respira embaixo e um fio laranja dá calor. Tudo desfocado, flutua devagar e se desloca um
 * pouco com o ponteiro (profundidade). Decorativo.
 */
export default function Cenario() {
  return (
    <div className="cenario" aria-hidden="true">
      <span className="luz luz-topo" />
      <span className="luz luz-base" />
      <span className="luz luz-calor" />
    </div>
  )
}
