import { MODO } from '@/lib/modo';
import { Portada } from '@/components/comensal/Portada';
import { InicioPersonal } from '@/components/InicioPersonal';

export default function Inicio() {
  // Dominio del comensal: portada del local, sin ninguna pantalla del personal
  if (MODO === 'comensal') return <Portada />;
  // El menú del personal solo se muestra a equipos vinculados o al administrador con sesión
  return <InicioPersonal />;
}
