'use client';
import { Ico } from '@/components/Ico';
import { Suspense, use, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { soles } from '@/lib/util';

interface Intento {
  id: string;
  monto: number;
  propina: number;
  total: number;
  comprobante: 'BOLETA' | 'FACTURA';
  documento: string | null;
  nombre: string | null;
  estado: string;
  expiraEn: string;
  mesa: string | null;
  local?: string;
  tarjeta?: string;
  yapeSimulado?: boolean; // Yape/Plin de demostración: en producción solo si el local lo activa
}
type Medio = 'YAPE' | 'PLIN' | 'TARJETA';
interface Formulario { formToken: string; llavePublica: string; js: string; demo: boolean }

/** Carga una sola vez la librería del formulario embebido de Izipay (Krypton). */
function cargarKrypton(base: string, llave: string) {
  const w = window as any;
  if (w.__krypton) return w.__krypton as Promise<void>;
  w.__krypton = new Promise<void>((ok, mal) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = `${base}/static/js/krypton-client/V4.0/ext/neon-reset.min.css`;
    document.head.appendChild(css);
    const js = document.createElement('script');
    js.src = `${base}/static/js/krypton-client/V4.0/stable/kr-payment-form.min.js`;
    js.setAttribute('kr-public-key', llave);
    js.setAttribute('kr-spa-mode', 'true');
    js.setAttribute('kr-language', 'es-PE');
    js.onload = () => {
      const tema = document.createElement('script');
      tema.src = `${base}/static/js/krypton-client/V4.0/ext/neon.js`;
      tema.onload = () => ok();
      tema.onerror = () => ok();
      document.head.appendChild(tema);
    };
    js.onerror = () => {
      w.__krypton = undefined;
      mal(new Error('No se pudo cargar el formulario de tarjeta.'));
    };
    document.head.appendChild(js);
  });
  return w.__krypton as Promise<void>;
}

/**
 * Pasarela de pagos (F-09).
 * - Tarjeta: formulario embebido de Izipay (pasarela real; en modo prueba no hay cobro real).
 *   Los datos de la tarjeta van directo a Izipay: el sistema nunca los ve (REQ-PAG-06).
 * - Yape y Plin: simulación con código de aprobación y webhook firmado (REQ-PAG-02).
 */
function Pasarela({ id }: { id: string }) {
  const params = useSearchParams();
  const volver = params.get('volver') || '/';
  const [i, setI] = useState<Intento | null>(null);
  const [medio, setMedio] = useState<Medio>('YAPE');
  const [d, setD] = useState({ celular: '', aprobacion: '' });
  const [resultado, setResultado] = useState<{ estado: string; motivo: string; comprobanteId?: string | null } | null>(null);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [restante, setRestante] = useState(0);
  const [acepta, setAcepta] = useState(false);
  const [form, setForm] = useState<Formulario | null>(null);
  const [cargandoTarjeta, setCargandoTarjeta] = useState(false);

  // Formulario de tarjeta de Izipay: se dibuja al elegir «Tarjeta» y aceptar los términos
  useEffect(() => {
    if (medio !== 'TARJETA' || !acepta || !i || i.estado !== 'PENDIENTE' || resultado) return;
    let vivo = true;
    (async () => {
      setCargandoTarjeta(true);
      setError('');
      try {
        const f = await api<Formulario>('POST', `/pasarela/${id}/tarjeta`);
        if (!vivo) return;
        setForm(f);
        await cargarKrypton(f.js, f.llavePublica);
        const KR = (window as any).KR;
        await KR.removeForms?.();
        await KR.setFormConfig({ formToken: f.formToken, 'kr-language': 'es-PE' });
        // Krypton dibuja el formulario dentro de un elemento con la clase kr-embedded
        const caja = document.getElementById('izipay');
        if (!caja || !vivo) return;
        caja.innerHTML = '<div class="kr-embedded"></div>';
        await KR.renderElements('#izipay .kr-embedded');
        KR.onSubmit(async (pago: { rawClientAnswer: string; hash: string }) => {
          try {
            setResultado(await api('POST', `/pasarela/${id}/tarjeta/confirmar`, { respuesta: pago.rawClientAnswer, firma: pago.hash }));
          } catch (e: any) {
            setError(e.message);
          }
          return false; // sin redirigir: el resultado se muestra aquí
        });
      } catch (e: any) {
        if (vivo) setError(e.message ?? 'No se pudo abrir el formulario de tarjeta.');
      } finally {
        if (vivo) setCargandoTarjeta(false);
      }
    })();
    return () => {
      vivo = false;
      (window as any).KR?.removeForms?.();
    };
  }, [medio, acepta, i, id, resultado]);

  useEffect(() => {
    api<Intento>('GET', `/pasarela/${id}`)
      .then((x) => {
        setI(x);
        if (x.yapeSimulado === false) setMedio('TARJETA');
      })
      .catch((e) => setError(e.message));
  }, [id]);
  useEffect(() => {
    if (!i) return;
    setRestante(Math.max(0, Math.floor((new Date(i.expiraEn).getTime() - Date.now()) / 1000)));
    const t = setInterval(() => setRestante(Math.max(0, Math.floor((new Date(i.expiraEn).getTime() - Date.now()) / 1000))), 1000);
    return () => clearInterval(t);
  }, [i]);

  async function pagar() {
    setEnviando(true);
    setError('');
    try {
      setResultado(await api('POST', `/pasarela/${id}/pagar`, { medio, ...d }));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setEnviando(false);
    }
  }

  const set = (k: keyof typeof d, v: string) => setD((x) => ({ ...x, [k]: v }));

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8">
      <div className="mx-auto max-w-sm">
        <div className="mb-4 text-center">
          <div className="text-sm font-semibold uppercase tracking-wide text-slate-500">Pasarela de pagos · modo prueba</div>
          <div className="mt-1 text-xs text-slate-400">
            Tarjeta: {i?.tarjeta?.includes('prueba') === false ? 'Izipay' : 'Izipay en modo prueba, sin cobro real'} · Yape y Plin: simulación
          </div>
        </div>
        <div className="overflow-hidden rounded-3xl bg-white shadow-xl">
          <div className="bg-indigo-700 p-5 text-white">
            <div className="text-sm opacity-80">
              {i?.local ?? 'La Brasa Dorada'}
              {i?.mesa ? ` · ${i.mesa}` : ''}
            </div>
            <div className="text-4xl font-black">{i ? soles(i.total) : '…'}</div>
            {i && (
              <div className="mt-1 text-xs opacity-80">
                Consumo {soles(i.monto)}
                {i.propina > 0 && ` + propina ${soles(i.propina)}`} · {i.comprobante === 'FACTURA' ? 'Factura' : 'Boleta'}
                {i.documento ? ` a ${i.nombre} (${i.documento})` : ''}
              </div>
            )}
            {i && !resultado && i.estado === 'PENDIENTE' && (
              <div className="mt-1 text-xs opacity-80">
                Tiempo para pagar: {Math.floor(restante / 60)}:{String(restante % 60).padStart(2, '0')}
              </div>
            )}
          </div>

          {resultado ? (
            <div className="p-6 text-center">
              <Ico n={resultado.estado === 'APROBADO' ? 'checkCirculo' : 'xCirculo'} className={`text-7xl ${resultado.estado === 'APROBADO' ? 'text-green-600' : 'text-red-600'}`} />
              <h1 className="mt-2 text-xl font-bold">{resultado.estado === 'APROBADO' ? 'Pago aprobado' : 'Pago rechazado'}</h1>
              {resultado.motivo && <p className="text-slate-500">{resultado.motivo}</p>}
              <a
                href={resultado.estado === 'APROBADO' && resultado.comprobanteId ? `/c/${resultado.comprobanteId}?volver=${encodeURIComponent(volver)}` : volver}
                className="btn-primario mt-5 w-full bg-indigo-700 hover:bg-indigo-800"
              >
                {resultado.estado === 'APROBADO' ? 'Ver mi boleta' : 'Volver e intentar otra vez'}
              </a>
            </div>
          ) : i && i.estado !== 'PENDIENTE' ? (
            <div className="p-6 text-center">
              <p className="font-semibold">Este pago ya no está disponible ({i.estado.toLowerCase()}).</p>
              <a href={volver} className="btn-secundario mt-4 w-full">
                Volver a la carta
              </a>
            </div>
          ) : (
            <div className="space-y-3 p-5">
              <div className="grid grid-cols-3 gap-2">
                {(i?.yapeSimulado === false ? (['TARJETA'] as Medio[]) : (['YAPE', 'PLIN', 'TARJETA'] as Medio[])).map((m) => (
                  <button
                    key={m}
                    className={`min-h-12 rounded-xl border-2 font-bold ${medio === m ? 'border-indigo-700 bg-indigo-50 text-indigo-800' : 'border-slate-200'}`}
                    onClick={() => setMedio(m)}
                  >
                    {m === 'YAPE' ? 'Yape' : m === 'PLIN' ? 'Plin' : 'Tarjeta'}
                  </button>
                ))}
              </div>
              {medio === 'TARJETA' ? (
                <div className="rounded-xl border border-slate-200 p-3 text-sm text-slate-600">
                  <b>Pago con tarjeta por Izipay.</b> Tus datos van directo a la pasarela: este sistema no los ve ni los guarda.
                  {form?.demo !== false && (
                    <div className="mt-1 text-xs text-slate-500">
                      Modo prueba (sin dinero real): el comercio de demostración de Izipay opera en euros, por eso verás el monto convertido. Con la cuenta del local se cobra en
                      soles. Tarjeta de prueba: <span className="font-mono">4970 1000 0000 0055</span>, vencimiento futuro, CVV 123.
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <input className="campo" inputMode="numeric" maxLength={9} placeholder="Tu celular" value={d.celular} onChange={(e) => set('celular', e.target.value.replace(/\D/g, ''))} />
                  <input
                    className="campo text-center text-2xl tracking-[0.4em]"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="······"
                    value={d.aprobacion}
                    onChange={(e) => set('aprobacion', e.target.value.replace(/\D/g, ''))}
                  />
                  <p className="text-xs text-slate-500">
                    Abre {medio === 'YAPE' ? 'Yape' : 'Plin'} → «Código de aprobación» y escribe los 6 dígitos. Prueba: cualquier código aprueba; 000000 se rechaza.
                  </p>
                </>
              )}
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} />
                <span>
                  Acepto los{' '}
                  <a className="text-blue-700 underline" href="/terminos" target="_blank">
                    términos y condiciones
                  </a>{' '}
                  y la{' '}
                  <a className="text-blue-700 underline" href="/privacidad" target="_blank">
                    política de privacidad
                  </a>
                  .
                </span>
              </label>
              {error && <p className="font-semibold text-red-600">{error}</p>}
              {medio === 'TARJETA' ? (
                <>
                  {!acepta && <p className="text-center text-sm text-slate-500">Acepta los términos para ver el formulario de tarjeta.</p>}
                  {cargandoTarjeta && <p className="text-center text-sm text-slate-500">Abriendo el formulario seguro de Izipay…</p>}
                  <div id="izipay" className="flex justify-center" />
                </>
              ) : (
                <button className="btn-primario w-full bg-indigo-700 text-lg hover:bg-indigo-800" disabled={enviando || !i || !acepta} onClick={pagar}>
                  {enviando ? 'Procesando…' : `Pagar ${i ? soles(i.total) : ''}`}
                </button>
              )}
              <button
                className="block w-full text-center text-sm text-slate-500 underline"
                onClick={() => api('POST', `/pasarela/${id}/cancelar`).finally(() => (window.location.href = volver))}
              >
                Cancelar y volver
              </button>
            </div>
          )}
        </div>
        <p className="mt-4 text-center text-xs text-slate-400"><Ico n="candado" /> El sistema no ve ni guarda tu tarjeta ni tu código de aprobación.</p>
      </div>
    </main>
  );
}

export default function PaginaPasarela({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <Suspense>
      <Pasarela id={id} />
    </Suspense>
  );
}
