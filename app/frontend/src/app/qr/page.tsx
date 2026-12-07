'use client';
import { Ico } from '@/components/Ico';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { api } from '@/lib/api';
import { MODO, urlComensal } from '@/lib/modo';
import { useSesion } from '@/lib/sesion';
import { QrImagen, useCanalWhatsapp } from '@/components/CanalWhatsapp';
import { Emblema } from '@/components/Logo';


/**
 * Códigos QR de las mesas activas, listos para imprimir y pegar en los parantes acrílicos.
 * Llevan la dirección del sitio del comensal (NEXT_PUBLIC_URL_COMENSAL); en la laptop,
 * la dirección con la que se abrió esta página: ábrela con la IP de la laptop
 * (por ejemplo http://192.168.1.20:3000/qr) para que los celulares de la red puedan entrar.
 */
export default function PaginaQR() {
  const sesion = useSesion(['ADMINISTRADOR']);
  const [base, setBase] = useState('');
  const [imagenes, setImagenes] = useState<Record<string, string>>({});
  const [MESAS, setMesas] = useState<string[]>([]);
  const [cambiando, setCambiando] = useState(false);
  const canal = useCanalWhatsapp();
  // Qué se imprime: los QR de las mesas o la hoja de stickers del canal de WhatsApp
  const [hoja, setHoja] = useState<'mesas' | 'canal'>('mesas');

  useEffect(() => {
    if (!sesion) return;
    const b = urlComensal();
    setBase(b);
    api<{ numero: string; clave: string }[]>('GET', '/qr-mesas').then((mesas) => dibujar(b, mesas));
  }, [sesion]);

  // Cada QR lleva la clave secreta de su mesa: sin ella no se abre la carta desde fuera del local
  function dibujar(b: string, mesas: { numero: string; clave: string }[]) {
    setMesas(mesas.map((m) => m.numero));
    return Promise.all(
      mesas.map(async (m) => [m.numero, await QRCode.toDataURL(`${b}/m/${encodeURIComponent(m.numero)}?k=${m.clave}`, { margin: 1, width: 280 })] as const),
    ).then((l) => setImagenes(Object.fromEntries(l)));
  }

  async function cambiarClaves() {
    if (!confirm('Se generarán QR nuevos para todas las mesas y los QR impresos dejarán de funcionar. Úsalo si una foto de un QR circula fuera del local. ¿Continuar?')) return;
    setCambiando(true);
    try {
      await dibujar(base, await api<{ numero: string; clave: string }[]>('POST', '/qr-mesas/claves'));
    } finally {
      setCambiando(false);
    }
  }

  const esLocalhost = base.includes('localhost') || base.includes('127.0.0.1');

  if (!sesion) return null;
  const faltaDominio = MODO === 'personal' && !process.env.NEXT_PUBLIC_URL_COMENSAL;
  return (
    <main className="mx-auto max-w-5xl p-4">
      <div className="no-imprimir mb-4 flex flex-wrap items-center gap-3">
        <Link href="/" className="font-bold">
          ← Inicio
        </Link>
        <h1 className="text-2xl font-extrabold">{hoja === 'mesas' ? 'Códigos QR de las mesas' : 'Stickers del canal de WhatsApp'}</h1>
        <div className="flex-1" />
        <div className="flex rounded-xl border border-slate-200 bg-white p-1" role="tablist" aria-label="Qué imprimir">
          {(['mesas', 'canal'] as const).map((h) => (
            <button key={h} role="tab" aria-selected={hoja === h} className={`min-h-10 rounded-lg px-3 text-sm font-semibold ${hoja === h ? 'bg-brasa-700 text-white' : 'text-slate-600'}`} onClick={() => setHoja(h)}>
              {h === 'mesas' ? 'Mesas' : 'Canal de WhatsApp'}
            </button>
          ))}
        </div>
        {hoja === 'mesas' && (
          <button className="btn-secundario" disabled={cambiando} onClick={cambiarClaves} title="Los QR impresos dejan de funcionar">
            {cambiando ? 'Cambiando…' : 'Cambiar claves de los QR'}
          </button>
        )}
        <button className="btn-primario" onClick={() => window.print()}>
          <Ico n="impresora" /> Imprimir
        </button>
      </div>
      {hoja === 'canal' ? (
        <HojaCanal canal={canal} />
      ) : (
      <>
      {faltaDominio && (
        <div className="no-imprimir mb-4 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">
          Falta <code>NEXT_PUBLIC_URL_COMENSAL</code> en este proyecto de Vercel: los QR apuntarían al sitio del personal. Agrégala con la dirección del sitio del comensal y vuelve a desplegar.
        </div>
      )}
      <p className="no-imprimir mb-4 text-sm text-slate-600">
        Los QR abren <b>{base || '…'}/m/…</b> con la clave secreta de cada mesa: escribir solo el número de mesa no abre la carta.
      </p>
      {esLocalhost && (
        <div className="no-imprimir mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Estás en <b>localhost</b>: estos QR solo funcionan en esta laptop. Para probar con tu celular, abre esta página con la IP de la laptop en tu red
          WiFi (por ejemplo <code>http://192.168.1.20:3000/qr</code>). Puedes ver la IP con el comando <code>ipconfig</code>.
        </div>
      )}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {MESAS.map((m) => (
          <a key={m} href={`${base}/m/${m}`} className="tarjeta flex flex-col items-center p-4 text-center">
            <div className="text-sm font-semibold text-slate-500">Escanea y pide desde tu celular</div>
            {imagenes[m] ? <img src={imagenes[m]} alt={`QR mesa ${m}`} className="my-2 h-40 w-40" /> : <div className="my-2 h-40 w-40 animate-pulse bg-slate-100" />}
            <div className="text-2xl font-extrabold">Mesa {m}</div>
          </a>
        ))}
      </div>
      </>
      )}
    </main>
  );
}

/**
 * Hoja A4 de stickers con el QR del canal de WhatsApp: 3 × 4 = 12 por hoja, para las mesas,
 * la caja y las bolsas de delivery. Se recortan por la línea punteada.
 */
function HojaCanal({ canal }: { canal: string | null }) {
  if (!canal)
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        Todavía no hay canal de WhatsApp. Pega su enlace en <b>Administración → Configuración → Canal de WhatsApp (enlace)</b>.
      </div>
    );
  return (
    <>
      <p className="no-imprimir mb-4 text-sm text-slate-600">
        12 stickers por hoja A4. Imprime en papel adhesivo y recorta por la línea punteada. El QR abre <b className="break-all">{canal}</b>
      </p>
      <div className="hoja-stickers grid grid-cols-3 gap-0 bg-white">
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i} className="flex flex-col items-center justify-center border border-dashed border-slate-300 px-2 py-3 text-center">
            <div className="flex items-center gap-1.5">
              <Emblema className="h-7 w-7" />
              <span className="font-titulo text-lg uppercase leading-none tracking-wide text-brasa-900">La Brasa Dorada</span>
            </div>
            <QrImagen contenido={canal} tam={300} alt="QR del canal de WhatsApp" className="my-2 h-32 w-32" />
            <div className="text-sm font-extrabold leading-tight text-[#0f7a40]">¡Únete a nuestro canal de WhatsApp!</div>
            <div className="text-xs text-slate-600">Promos y combos del día · Nadie ve tu número</div>
          </div>
        ))}
      </div>
    </>
  );
}
