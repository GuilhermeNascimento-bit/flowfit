import { useUsuario } from '../auth/sessao'
import InicioPersonal from './InicioPersonal'
import InicioRecepcao from './InicioRecepcao'

/** /inicio: tela inicial do personal e da recepção (o gerente começa no /painel). */
export default function InicioPage() {
  const usuario = useUsuario()
  return usuario.perfil === 'recepcao' ? <InicioRecepcao /> : <InicioPersonal />
}
