// Izipay (plataforma Lyra / «micuentaweb»): formulario embebido de tarjeta y validación de la respuesta.
// Sin cuenta propia se usan las claves PÚBLICAS de demostración que Lyra publica en su documentación
// (comercio «Demo shop», modo TEST): se pasa por la pasarela real con tarjetas de prueba y sin dinero real.
// Para cobrar de verdad basta con las claves de la cuenta Izipay del local:
// IZIPAY_USUARIO, IZIPAY_CLAVE, IZIPAY_PUBLICA, IZIPAY_HMAC e IZIPAY_API (https://api.micuentaweb.pe).
import { createHmac, timingSafeEqual } from 'crypto';

const DEMO = {
  usuario: '69876357',
  clave: 'testpassword_DEMOPRIVATEKEY23G4475zXZQ2UA5x7M',
  publica: '69876357:testpublickey_DEMOPUBLICKEY95me92597fd28tGD4r5',
  hmac: '38453613e7f44dc58732bad3dca2bca3',
  api: 'https://api.lyra.com',
  js: 'https://static.lyra.com',
};

/** Respuesta de la pasarela (kr-answer) con lo que el sistema necesita. */
export interface RespuestaIzipay {
  orderStatus: string; // PAID, UNPAID, RUNNING…
  orderDetails: { orderId: string; orderTotalAmount: number; orderCurrency: string; mode: string };
  transactions?: { uuid: string; status: string; detailedStatus?: string; amount: number; transactionDetails?: { cardDetails?: { effectiveBrand?: string; pan?: string } } }[];
}

export class Izipay {
  readonly demo: boolean;
  private readonly c: typeof DEMO;

  constructor() {
    const e = process.env;
    this.demo = !(e.IZIPAY_USUARIO && e.IZIPAY_CLAVE && e.IZIPAY_PUBLICA && e.IZIPAY_HMAC);
    this.c = this.demo
      ? DEMO
      : { usuario: e.IZIPAY_USUARIO!, clave: e.IZIPAY_CLAVE!, publica: e.IZIPAY_PUBLICA!, hmac: e.IZIPAY_HMAC!, api: e.IZIPAY_API || 'https://api.micuentaweb.pe', js: e.IZIPAY_JS || 'https://static.micuentaweb.pe' };
  }

  get nombre() {
    return this.demo ? 'Izipay (modo prueba)' : 'Izipay';
  }

  /** Datos públicos que necesita el navegador para dibujar el formulario. */
  publico(formToken: string) {
    return { formToken, llavePublica: this.c.publica, js: this.c.js, demo: this.demo };
  }

  /**
   * Monto y moneda que se envían a la pasarela. El comercio de demostración solo opera en euros,
   * así que en modo prueba los soles se convierten (S/ 1 ≈ € 0.265); con la cuenta del local, soles.
   */
  cobro(centimos: number) {
    return this.demo ? { amount: Math.max(1, Math.round(centimos * 0.265)), currency: 'EUR' } : { amount: centimos, currency: 'PEN' };
  }

  /** Pide a la pasarela el «formToken» del cobro (monto en céntimos de sol). */
  async crearFormulario(d: { centimos: number; orden: string; ipn?: string | null; referencia: string }) {
    const r = await fetch(`${this.c.api}/api-payment/V4/Charge/CreatePayment`, {
      method: 'POST',
      headers: { Authorization: 'Basic ' + Buffer.from(`${this.c.usuario}:${this.c.clave}`).toString('base64'), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...this.cobro(d.centimos),
        orderId: d.orden,
        customer: { reference: d.referencia },
        ...(d.ipn ? { ipnTargetUrl: d.ipn } : {}),
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const j = (await r.json().catch(() => ({}))) as { status?: string; answer?: { formToken?: string; errorMessage?: string; errorCode?: string } };
    if (j.status !== 'SUCCESS' || !j.answer?.formToken) throw new Error(j.answer?.errorMessage ? `${j.answer.errorCode}: ${j.answer.errorMessage}` : `Izipay respondió HTTP ${r.status}`);
    return j.answer.formToken;
  }

  /**
   * Verifica la firma de la respuesta: la del navegador (kr-hash con la clave HMAC) o la de la
   * notificación servidor a servidor IPN (kr-hash con la contraseña).
   */
  verificar(respuesta: string, firma: string, origen: 'navegador' | 'ipn') {
    const clave = origen === 'ipn' ? this.c.clave : this.c.hmac;
    const esperada = Buffer.from(createHmac('sha256', clave).update(respuesta, 'utf8').digest('hex'), 'hex');
    const recibida = Buffer.from(String(firma ?? ''), 'hex');
    return recibida.length === esperada.length && timingSafeEqual(recibida, esperada);
  }
}
