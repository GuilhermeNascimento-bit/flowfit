/** Mensagem pronta para o WhatsApp. */
export function linkWhatsApp(telefone: string, nome: string, url: string) {
  const primeiroNome = nome.split(' ')[0]
  const msg = `Olá, ${primeiroNome}! Seu treino está neste link: ${url}\nGuarde-o: é por ele que você vê o treino e os avisos.`
  return `https://wa.me/55${telefone}?text=${encodeURIComponent(msg)}`
}
