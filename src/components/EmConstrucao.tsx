/** Marcador de tela que entra numa fase seguinte. */
export default function EmConstrucao({ titulo, fase }: { titulo: string; fase: number }) {
  return (
    <section className="pilha">
      <h1>{titulo}</h1>
      <div className="cartao texto-suave">Esta tela entra na fase {fase}.</div>
    </section>
  )
}
