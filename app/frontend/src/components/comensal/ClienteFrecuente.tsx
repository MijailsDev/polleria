'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Ico } from '@/components/Ico';
import { api } from '@/lib/api';
import { EstadoCliente, guardarCliente, olvidarCliente } from '@/lib/cliente';
import { soles } from '@/lib/util';

const esCelular = (t: string) => /^[0-9\s]+$/.test(t.trim());
const fechaCorta = (d: string) =>
  new Date(d).toLocaleString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Lima' });

interface Visita {
  fecha: string;
  monto: number;
  cuenta: boolean;
}

/**
 * Mis datos del cliente identificado: avance, nombre o apodo, permiso de promociones, últimas
 * visitas y los derechos de la Ley 29733 (corregir el nombre, retirar el permiso, borrar todo).
 * No se piden DNI, dirección ni foto: el programa no los necesita.
 */
function MisDatos({
  cliente,
  alCambiar,
  alAvisar,
  cambiarPermiso,
  trabajando,
  accion,
}: {
  cliente: EstadoCliente;
  alCambiar: (c: EstadoCliente | null) => void;
  alAvisar?: (texto: string) => void;
  cambiarPermiso: (acepta: boolean) => void;
  trabajando: boolean;
  accion: (fn: () => Promise<void>) => Promise<void>;
}) {
  const [nombre, setNombre] = useState(cliente.nombre ?? '');
  const [guardado, setGuardado] = useState(false);
  const [visitas, setVisitas] = useState<Visita[] | null>(null);
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const cambioNombre = nombre.replace(/\s+/g, ' ').trim() !== (cliente.nombre ?? '');

  useEffect(() => {
    api<Visita[]>('GET', '/frecuentes/yo/visitas')
      .then(setVisitas)
      .catch(() => setVisitas([]));
  }, [cliente.compras]);

  const guardarNombre = () =>
    accion(async () => {
      const c = await api<EstadoCliente>('PATCH', '/frecuentes/yo', { nombre: nombre.trim() || null });
      alCambiar(c);
      setNombre(c.nombre ?? '');
      setGuardado(true);
      setTimeout(() => setGuardado(false), 3000);
    });

  const borrarTodo = () =>
    accion(async () => {
      await api('DELETE', '/frecuentes/yo');
      olvidarCliente();
      alCambiar(null);
      alAvisar?.('Listo: borramos tus datos del programa de clientes frecuentes.');
    });

  return (
    <>
      <div className={`rounded-2xl p-4 ${cliente.frecuente ? 'bg-amber-50 ring-2 ring-amber-300' : 'bg-brasa-50'}`}>
        <p className="text-lg font-bold">{cliente.frecuente ? '¡Eres Cliente frecuente!' : `Hola${cliente.nombre ? `, ${cliente.nombre.split(' ')[0]}` : ''}`}</p>
        <p className="mb-3 text-sm text-slate-600">
          Identificado con tu {cliente.canal === 'WHATSAPP' ? 'celular' : 'correo'}: {cliente.contacto}
        </p>
        <AvanceFrecuente c={cliente} />
        {cliente.frecuente && <p className="mt-2 text-sm font-semibold text-amber-800">Mira la sección «Para clientes frecuentes» en la carta.</p>}
      </div>
      <p className="text-sm text-slate-600">
        Suma una compra cada vez que pagas desde la carta (o dictas tu {cliente.canal === 'WHATSAPP' ? 'celular' : 'correo'} en caja), desde {soles(cliente.montoMinimo)}. Se cuentan las de los últimos {cliente.dias} días.
      </p>

      <section className="space-y-2 rounded-2xl border border-slate-200 p-4">
        <label className="block text-sm font-semibold" htmlFor="mi-nombre">
          Tu nombre o apodo
        </label>
        <div className="flex gap-2">
          <input
            id="mi-nombre"
            className="campo min-w-0 flex-1"
            autoComplete="given-name"
            maxLength={80}
            placeholder="Para saludarte"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && cambioNombre && guardarNombre()}
          />
          <button className="btn-primario shrink-0 px-4" disabled={!cambioNombre || trabajando} onClick={guardarNombre}>
            Guardar
          </button>
        </div>
        {guardado && (
          <p role="status" className="text-sm font-semibold text-green-700">
            Nombre guardado.
          </p>
        )}
      </section>

      <label className="flex min-h-11 items-start gap-3 rounded-2xl border border-slate-200 p-4">
        <input type="checkbox" className="mt-1 h-5 w-5 accent-brasa-700" checked={cliente.aceptaPromociones} disabled={trabajando} onChange={(e) => cambiarPermiso(e.target.checked)} />
        <span className="text-base">
          Quiero recibir promociones por {cliente.canal === 'WHATSAPP' ? 'WhatsApp' : 'correo'}
          <span className="block text-sm text-slate-500">Puedes desactivarlo cuando quieras.</span>
        </span>
      </label>

      <section className="rounded-2xl border border-slate-200 p-4">
        <h3 className="mb-2 flex items-center gap-2 font-semibold">
          <Ico n="historial" /> Mis visitas
        </h3>
        {visitas === null ? (
          <p className="text-sm text-slate-500">Cargando…</p>
        ) : visitas.length === 0 ? (
          <p className="text-sm text-slate-500">Todavía no hay compras registradas. Se suman al pagar.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {visitas.map((v, i) => (
              <li key={i} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span className="text-slate-700">{fechaCorta(v.fecha)}</span>
                <span className="flex items-center gap-2">
                  <span className="font-semibold">{soles(v.monto)}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${v.cuenta ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-500'}`}>
                    {v.cuenta ? 'Cuenta' : 'No cuenta'}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
        {visitas && visitas.some((v) => !v.cuenta) && (
          <p className="mt-2 text-xs text-slate-500">
            «No cuenta»: tiene más de {cliente.dias} días o fue menor a {soles(cliente.montoMinimo)}.
          </p>
        )}
      </section>

      <button
        className="btn-secundario w-full"
        onClick={() => {
          olvidarCliente();
          alCambiar(null);
        }}
      >
        No soy yo · salir
      </button>

      <button
        className="btn-secundario w-full"
        onClick={async () => {
          // Derecho de acceso: un archivo con todo lo que el programa guarda de esta persona
          const datos = await api('GET', '/frecuentes/yo/exportar');
          const enlace = document.createElement('a');
          enlace.href = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' }));
          enlace.download = 'mis-datos-la-brasa-dorada.json';
          enlace.click();
          URL.revokeObjectURL(enlace.href);
        }}
      >
        Descargar mis datos
      </button>

      <section className="rounded-2xl border border-red-200 bg-red-50/50 p-4">
        {!confirmarBorrado ? (
          <>
            <button className="min-h-11 w-full rounded-xl font-semibold text-red-700 underline" onClick={() => setConfirmarBorrado(true)}>
              Borrar mis datos
            </button>
            <p className="text-center text-xs text-slate-500">
              Tu {cliente.canal === 'WHATSAPP' ? 'celular' : 'correo'}, tu nombre y tus compras acumuladas.{' '}
              <Link href="/privacidad" className="underline">
                Privacidad
              </Link>
            </p>
          </>
        ) : (
          <div className="space-y-3">
            <p className="text-base font-semibold text-red-800">¿Borrar tus datos del programa?</p>
            <p className="text-sm text-slate-700">
              Se borran tu {cliente.canal === 'WHATSAPP' ? 'celular' : 'correo'}, tu nombre y {cliente.compras === 1 ? 'tu compra acumulada' : `tus ${cliente.compras} compras acumuladas`}
              {cliente.frecuente ? ', y dejas de ser cliente frecuente' : ''}. No se puede deshacer. Tus boletas no cambian.
            </p>
            <div className="flex gap-2">
              <button className="btn-secundario flex-1" disabled={trabajando} onClick={() => setConfirmarBorrado(false)}>
                Cancelar
              </button>
              <button className="flex-1 rounded-xl bg-red-700 px-4 font-semibold text-white hover:bg-red-800 disabled:opacity-50" disabled={trabajando} onClick={borrarTodo}>
                {trabajando ? 'Borrando…' : 'Sí, borrar'}
              </button>
            </div>
          </div>
        )}
      </section>
    </>
  );
}

/** Barra de avance hacia «Cliente frecuente». */
export function AvanceFrecuente({ c }: { c: EstadoCliente }) {
  const pct = Math.min(100, Math.round((c.compras / c.meta) * 100));
  return (
    <div>
      <div className="h-3 overflow-hidden rounded-full bg-brasa-100" role="progressbar" aria-valuemin={0} aria-valuemax={c.meta} aria-valuenow={Math.min(c.compras, c.meta)}>
        <div className="h-full rounded-full bg-brasa-600 transition-all" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1.5 text-sm text-slate-600">
        {c.frecuente ? `${c.compras} compras en los últimos ${c.dias} días.` : `${c.compras} de ${c.meta} compras · te faltan ${c.faltan} para ser cliente frecuente.`}
      </p>
    </div>
  );
}

/**
 * Programa de clientes frecuentes (opcional, sin contraseña): el comensal escribe su celular o
 * su correo, confirma el código de 6 dígitos y desde entonces sus compras suman. Al llegar a la
 * meta ve combos exclusivos en la carta. Las promociones solo llegan si marca el permiso.
 */
export function ClienteFrecuente({ cliente, alCambiar, alCerrar, alAvisar }: { cliente: EstadoCliente | null; alCambiar: (c: EstadoCliente | null) => void; alCerrar: () => void; alAvisar?: (texto: string) => void }) {
  const [paso, setPaso] = useState<'contacto' | 'codigo'>('contacto');
  const [contacto, setContacto] = useState('');
  const [nombre, setNombre] = useState('');
  const [promociones, setPromociones] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [destino, setDestino] = useState<{ canal: 'WHATSAPP' | 'CORREO'; destino: string } | null>(null);
  const [espera, setEspera] = useState(0);
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (espera <= 0) return;
    const t = setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  async function accion(fn: () => Promise<void>) {
    setTrabajando(true);
    setError('');
    try {
      await fn();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setTrabajando(false);
    }
  }

  const pedirCodigo = () =>
    accion(async () => {
      const r = await api<{ canal: 'WHATSAPP' | 'CORREO'; destino: string }>('POST', '/frecuentes/codigo', { contacto: contacto.replace(/\s/g, esCelular(contacto) ? '' : ' ').trim() });
      setDestino(r);
      setPaso('codigo');
      setCodigo('');
      setEspera(60);
    });

  const confirmar = () =>
    accion(async () => {
      const r = await api<{ token: string; cliente: EstadoCliente }>('POST', '/frecuentes/verificar', {
        contacto: contacto.replace(/\s/g, esCelular(contacto) ? '' : ' ').trim(),
        codigo,
        nombre: nombre.trim() || undefined,
        aceptaPromociones: promociones,
      });
      guardarCliente(r.token);
      alCambiar(r.cliente);
    });

  const cambiarPermiso = (acepta: boolean) =>
    accion(async () => {
      alCambiar(await api<EstadoCliente>('PATCH', '/frecuentes/yo/promociones', { acepta }));
    });

  const contactoValido = esCelular(contacto) ? /^9\d{8}$/.test(contacto.replace(/\s/g, '')) : /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contacto.trim());

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 sm:items-center" onClick={alCerrar}>
      <div className="animar-entrada alto-hoja flex w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white sm:rounded-3xl" role="dialog" aria-modal="true" aria-label="Clientes frecuentes" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-amber-100 text-2xl text-amber-600">
              <Ico n="estrella" />
            </span>
            <div>
              <h2 className="text-xl font-bold">{cliente ? 'Mis datos' : 'Clientes frecuentes'}</h2>
              <p className="text-sm text-slate-600">{cliente ? 'Tu avance, tu nombre y tus permisos' : 'Combos exclusivos por venir seguido'}</p>
            </div>
          </div>
          <button className="btn-secundario h-12 w-12 shrink-0 px-0 text-lg" onClick={alCerrar} aria-label="Cerrar">
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {cliente ? (
            <MisDatos cliente={cliente} alCambiar={alCambiar} alAvisar={alAvisar} cambiarPermiso={cambiarPermiso} trabajando={trabajando} accion={accion} />
          ) : paso === 'contacto' ? (
            <>
              <p className="text-base text-slate-700">
                Identifícate con tu <b>celular</b> o tu <b>correo</b>. No necesitas contraseña: te enviamos un código para confirmar que es tuyo.
              </p>
              <div>
                <label className="mb-1 block text-sm font-semibold" htmlFor="contacto-frecuente">
                  Celular o correo
                </label>
                <input
                  id="contacto-frecuente"
                  className="campo text-lg"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="987654321 o tucorreo@gmail.com"
                  value={contacto}
                  onChange={(e) => setContacto(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-semibold" htmlFor="nombre-frecuente">
                  Tu nombre (opcional)
                </label>
                <input id="nombre-frecuente" className="campo" autoComplete="given-name" maxLength={80} placeholder="Para saludarte" value={nombre} onChange={(e) => setNombre(e.target.value)} />
              </div>
              <label className="flex min-h-11 items-start gap-3 rounded-xl border border-slate-200 p-3">
                <input type="checkbox" className="mt-1 h-5 w-5 accent-brasa-700" checked={promociones} onChange={(e) => setPromociones(e.target.checked)} />
                <span className="text-base">
                  Acepto recibir promociones
                  <span className="block text-sm text-slate-500">Opcional. Sin esto igual acumulas compras y ves tus combos.</span>
                </span>
              </label>
              <p className="text-sm text-slate-500">
                Usamos tu dato solo para este programa. Más detalles en la{' '}
                <Link href="/privacidad" className="underline">
                  política de privacidad
                </Link>
                .
              </p>
              <button className="btn-primario w-full" disabled={!contactoValido || trabajando} onClick={pedirCodigo}>
                {trabajando ? 'Enviando…' : 'Enviarme el código'}
              </button>
            </>
          ) : (
            <>
              <p className="text-base text-slate-700">
                Te enviamos un código de 6 dígitos por <b>{destino?.canal === 'CORREO' ? 'correo' : 'WhatsApp'}</b> a <b>{destino?.destino}</b>.
              </p>
              <input
                className="campo text-center text-2xl tracking-[0.4em]"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                aria-label="Código de 6 dígitos"
                placeholder="000000"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
                onKeyDown={(e) => e.key === 'Enter' && codigo.length === 6 && confirmar()}
              />
              <button className="btn-primario w-full" disabled={codigo.length !== 6 || trabajando} onClick={confirmar}>
                {trabajando ? 'Confirmando…' : 'Confirmar'}
              </button>
              <div className="flex justify-between gap-2 text-sm">
                <button className="min-h-11 font-semibold text-slate-600 underline" onClick={() => (setPaso('contacto'), setError(''))}>
                  Cambiar mi dato
                </button>
                <button className="min-h-11 font-semibold text-brasa-700 underline disabled:text-slate-400 disabled:no-underline" disabled={espera > 0 || trabajando} onClick={pedirCodigo}>
                  {espera > 0 ? `Reenviar en ${espera} s` : 'Reenviar código'}
                </button>
              </div>
            </>
          )}
          {error && (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-base font-semibold text-red-700">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
