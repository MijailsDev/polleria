'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { leerSesion, type Rol } from '@/lib/sesion';
import { esRutaComensal } from '@/lib/modo';

/**
 * Título de la ventana según quién está conectado y en qué pantalla. Es lo que se lee en la
 * pestaña y al pasar el mouse por el ícono de Chrome en la barra de tareas, así cada perfil
 * (Admin, Caja, Mozo, Reparto) se reconoce sin abrirlo. El rol va primero porque Windows
 * recorta los títulos largos.
 */
const MARCA = 'La Brasa Dorada';
const ROL: Record<Rol, string> = { ADMINISTRADOR: 'Administrador', CAJERO: 'Caja', MOZO: 'Mozo', REPARTIDOR: 'Reparto' };
const PANTALLA: [string, string][] = [
  ['/caja', 'Caja'],
  ['/mozo', 'Mozo'],
  ['/cocina', 'Cocina'],
  ['/reparto', 'Reparto'],
  ['/admin', 'Administración'],
  ['/reportes', 'Reportes'],
  ['/whatsapp', 'WhatsApp'],
  ['/impresoras', 'Impresoras'],
  ['/correo', 'Correo'],
  ['/qr', 'Códigos QR'],
  ['/login', 'Ingreso del personal'],
  ['/vincular', 'Vincular equipo'],
];

function calcular(ruta: string): string {
  const mesa = ruta.match(/^\/m\/([^/]+)/);
  if (mesa) return `Mesa ${decodeURIComponent(mesa[1])} · ${MARCA}`;
  if (esRutaComensal(ruta) && ruta !== '/') return MARCA;

  const pantalla = PANTALLA.find(([p]) => ruta === p || ruta.startsWith(`${p}/`))?.[1];
  // La cocina y el ingreso no usan sesión: se nombran por la pantalla
  if (pantalla === 'Cocina' || pantalla === 'Ingreso del personal' || pantalla === 'Vincular equipo') return `${pantalla} · ${MARCA}`;

  const s = leerSesion();
  if (!s) return pantalla ? `${pantalla} · ${MARCA}` : MARCA;
  const rol = ROL[s.usuario.rol] ?? s.usuario.rol;
  const donde = pantalla && pantalla !== rol ? ` · ${pantalla}` : '';
  return `${rol}${donde} (${s.usuario.nombre}) · ${MARCA}`;
}

export function TituloVentana() {
  const ruta = usePathname();
  useEffect(() => {
    const poner = () => {
      const t = calcular(window.location.pathname);
      if (document.title !== t) document.title = t;
    };
    poner();
    // Next.js puede reponer el título de la página al navegar: se vuelve a poner el nuestro
    const titulo = document.querySelector('title');
    const obs = titulo ? new MutationObserver(poner) : null;
    if (titulo && obs) obs.observe(titulo, { childList: true, characterData: true, subtree: true });
    window.addEventListener('polleria:credenciales', poner);
    window.addEventListener('storage', poner);
    return () => {
      obs?.disconnect();
      window.removeEventListener('polleria:credenciales', poner);
      window.removeEventListener('storage', poner);
    };
  }, [ruta]);
  return null;
}
