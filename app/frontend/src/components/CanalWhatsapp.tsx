'use client';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { api } from '@/lib/api';
import { Ico } from '@/components/Ico';

/** Enlace del canal de WhatsApp del local (Configuración → canal_whatsapp). null = no hay canal. */
export function useCanalWhatsapp() {
  const [canal, setCanal] = useState<string | null>(null);
  useEffect(() => {
    api<{ canalWhatsapp: string | null }>('GET', '/reclamos/proveedor')
      .then((r) => setCanal(r.canalWhatsapp))
      .catch(() => {});
  }, []);
  return canal;
}

/** Imagen QR generada en el navegador (no se envía el contenido a ningún servicio externo). */
export function QrImagen({ contenido, tam = 220, className, alt }: { contenido: string; tam?: number; className?: string; alt: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    QRCode.toDataURL(contenido, { margin: 1, width: tam }).then(setSrc).catch(() => setSrc(''));
  }, [contenido, tam]);
  return src ? <img src={src} alt={alt} className={className} /> : <div className={`animate-pulse bg-slate-100 ${className ?? ''}`} />;
}

/** Botón «Únete a nuestro canal» de la carta. Al unirse, nadie ve el número del cliente. */
export function BotonCanal({ enlace, claro = false }: { enlace: string; claro?: boolean }) {
  return (
    <a
      href={enlace}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 font-bold ${claro ? 'bg-[#25D366] text-[#0b3d22] hover:bg-[#2ee072]' : 'bg-[#128C4A] text-white hover:bg-[#0f7a40]'}`}
    >
      <Ico n="chat" /> Únete a nuestro canal de WhatsApp
    </a>
  );
}
