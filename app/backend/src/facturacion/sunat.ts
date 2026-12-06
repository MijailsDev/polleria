// Conexión directa con SUNAT (SEE - Del contribuyente): firma XMLDSig, ZIP y servicio SOAP sendBill.
// Sin datos propios usa el entorno de PRUEBAS (beta) de SUNAT, que es público y gratuito:
// usuario «<RUC>MODDATOS», clave «moddatos» y cualquier certificado (se genera uno de prueba).
// Para producción basta con las variables SUNAT_URL, SUNAT_USUARIO, SUNAT_CLAVE y el certificado
// digital del emisor (SUNAT_CERTIFICADO y SUNAT_LLAVE en PEM, o SUNAT_PFX en Base64 con SUNAT_PFX_CLAVE).
import { createHash, generateKeyPairSync } from 'crypto';
import { deflateRawSync, inflateRawSync } from 'zlib';
import * as forge from 'node-forge';
import { SignedXml } from 'xml-crypto';
import { CODIGO_TIPO, DocumentoCpe, NOMBRE_TIPO, xmlUbl } from './cpe';
import type { ProveedorCpe, RespuestaCpe, ResumenDiarioCpe } from './proveedores';

export const URL_SUNAT_BETA = 'https://e-beta.sunat.gob.pe/ol-ti-itcpfegem-beta/billService';

// ---------------------------------------------------------------- ZIP mínimo (sin dependencias)

const TABLA_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
const crc32 = (b: Buffer) => {
  let c = 0xffffffff;
  for (const x of b) c = TABLA_CRC[(c ^ x) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

/** ZIP con un solo archivo (como lo pide SUNAT: RUC-TIPO-SERIE-NUMERO.zip con el .xml dentro). */
export function zipUno(nombre: string, datos: Buffer) {
  const n = Buffer.from(nombre, 'utf8');
  const comp = deflateRawSync(datos);
  const crc = crc32(datos);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(0, 6);
  local.writeUInt16LE(8, 8);
  local.writeUInt32LE(0, 10);
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(comp.length, 18);
  local.writeUInt32LE(datos.length, 22);
  local.writeUInt16LE(n.length, 26);
  local.writeUInt16LE(0, 28);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(20, 4);
  central.writeUInt16LE(20, 6);
  central.writeUInt16LE(0, 8);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(0, 12);
  central.writeUInt32LE(crc, 16);
  central.writeUInt32LE(comp.length, 20);
  central.writeUInt32LE(datos.length, 24);
  central.writeUInt16LE(n.length, 28);
  central.writeUInt32LE(0, 30);
  central.writeUInt32LE(0, 34);
  central.writeUInt32LE(0, 38);
  central.writeUInt32LE(0, 42);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0);
  fin.writeUInt16LE(1, 8);
  fin.writeUInt16LE(1, 10);
  fin.writeUInt32LE(46 + n.length, 12);
  fin.writeUInt32LE(30 + n.length + comp.length, 16);
  return Buffer.concat([local, n, comp, central, n, fin]);
}

/** Lee los archivos de un ZIP (la constancia de recepción, CDR, llega comprimida). */
export function leerZip(zip: Buffer) {
  let fin = zip.length - 22;
  while (fin >= 0 && zip.readUInt32LE(fin) !== 0x06054b50) fin--;
  if (fin < 0) throw new Error('ZIP inválido');
  const total = zip.readUInt16LE(fin + 10);
  let p = zip.readUInt32LE(fin + 16);
  const archivos: { nombre: string; datos: Buffer }[] = [];
  for (let i = 0; i < total; i++) {
    const metodo = zip.readUInt16LE(p + 10);
    const tam = zip.readUInt32LE(p + 20);
    const ln = zip.readUInt16LE(p + 28);
    const le = zip.readUInt16LE(p + 30);
    const lc = zip.readUInt16LE(p + 32);
    const local = zip.readUInt32LE(p + 42);
    const nombre = zip.subarray(p + 46, p + 46 + ln).toString('utf8');
    const ini = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const crudo = zip.subarray(ini, ini + tam);
    if (!nombre.endsWith('/')) archivos.push({ nombre, datos: metodo === 8 ? inflateRawSync(crudo) : Buffer.from(crudo) });
    p += 46 + ln + le + lc;
  }
  return archivos;
}

// ---------------------------------------------------------------- Certificado y firma

export interface Certificado {
  llave: string; // PEM
  certificado: string; // PEM
  prueba: boolean;
}

/** Certificado autofirmado para el entorno de pruebas de SUNAT (no sirve en producción). */
function certificadoDePrueba(ruc: string, nombre: string): Certificado {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const llave = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
  const cert = forge.pki.createCertificate();
  cert.publicKey = forge.pki.publicKeyFromPem(publicKey.export({ type: 'spki', format: 'pem' }).toString());
  cert.serialNumber = '01' + createHash('sha1').update(ruc + Date.now()).digest('hex').slice(0, 16);
  cert.validity.notBefore = new Date(Date.now() - 86_400_000);
  cert.validity.notAfter = new Date(Date.now() + 3 * 365 * 86_400_000);
  const sujeto = [
    { name: 'commonName', value: `${nombre} (CERTIFICADO DE PRUEBA)`.slice(0, 64) },
    { name: 'organizationName', value: nombre.slice(0, 64) },
    { name: 'serialNumber', value: ruc },
    { name: 'countryName', value: 'PE' },
  ];
  cert.setSubject(sujeto);
  cert.setIssuer(sujeto);
  cert.sign(forge.pki.privateKeyFromPem(llave), forge.md.sha256.create());
  return { llave, certificado: forge.pki.certificateToPem(cert), prueba: true };
}

/** Certificado del emisor desde las variables de entorno (PEM o PFX); si no hay, uno de prueba. */
export function cargarCertificado(ruc: string, nombre: string): Certificado {
  const { SUNAT_CERTIFICADO, SUNAT_LLAVE, SUNAT_PFX, SUNAT_PFX_CLAVE } = process.env;
  if (SUNAT_CERTIFICADO && SUNAT_LLAVE) {
    return { certificado: SUNAT_CERTIFICADO.replace(/\\n/g, '\n'), llave: SUNAT_LLAVE.replace(/\\n/g, '\n'), prueba: false };
  }
  if (SUNAT_PFX) {
    const p12 = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(forge.util.decode64(SUNAT_PFX)), SUNAT_PFX_CLAVE ?? '');
    const llaves = p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[forge.pki.oids.pkcs8ShroudedKeyBag] ?? [];
    const certs = p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] ?? [];
    if (!llaves[0]?.key || !certs[0]?.cert) throw new Error('El PFX no tiene llave o certificado');
    return { llave: forge.pki.privateKeyToPem(llaves[0].key), certificado: forge.pki.certificateToPem(certs[0].cert), prueba: false };
  }
  return certificadoDePrueba(ruc, nombre);
}

/**
 * Firma el XML UBL (firma XMLDSig envuelta dentro de ext:ExtensionContent, como pide SUNAT)
 * y devuelve el XML firmado y el valor resumen (DigestValue) que va en el ticket y el QR.
 */
export function firmarXml(xml: string, cert: Certificado) {
  const firma = new SignedXml({
    privateKey: cert.llave,
    publicCert: cert.certificado,
    signatureAlgorithm: 'http://www.w3.org/2000/09/xmldsig#rsa-sha1',
    canonicalizationAlgorithm: 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315',
  });
  firma.addReference({
    xpath: '/*',
    transforms: ['http://www.w3.org/2000/09/xmldsig#enveloped-signature'],
    digestAlgorithm: 'http://www.w3.org/2000/09/xmldsig#sha1',
    uri: '',
    isEmptyUri: true,
  });
  firma.computeSignature(xml, {
    prefix: 'ds',
    attrs: { Id: 'SignatureLBD' },
    location: { reference: "//*[local-name()='ExtensionContent']", action: 'append' },
  });
  const firmado = firma.getSignedXml();
  const hash = /<ds:DigestValue>([^<]+)<\/ds:DigestValue>/.exec(firmado)?.[1] ?? null;
  return { xml: firmado.startsWith('<?xml') ? firmado : `<?xml version="1.0" encoding="UTF-8"?>\n${firmado}`, hash };
}

// ---------------------------------------------------------------- Servicio SOAP

const escXml = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const etiqueta = (xml: string, nombre: string) => new RegExp(`<(?:[\\w-]+:)?${nombre}[^>]*>([\\s\\S]*?)</(?:[\\w-]+:)?${nombre}>`).exec(xml)?.[1]?.trim();
const todas = (xml: string, nombre: string) => [...xml.matchAll(new RegExp(`<(?:[\\w-]+:)?${nombre}[^>]*>([\\s\\S]*?)</(?:[\\w-]+:)?${nombre}>`, 'g'))].map((x) => x[1].trim());

/** Error de comunicación: el comprobante se queda en cola y se reintenta. */
export class SunatNoDisponible extends Error {}

export class SunatDirecto implements ProveedorCpe {
  readonly simulado = false;
  readonly nombre: string;
  readonly beta: boolean;
  private cert?: Certificado;

  constructor(
    private datosEmisor: () => { ruc: string; razonSocial: string },
    private url = process.env.SUNAT_URL || URL_SUNAT_BETA,
    private usuario = process.env.SUNAT_USUARIO,
    private clave = process.env.SUNAT_CLAVE,
  ) {
    this.beta = this.url.includes('beta');
    this.nombre = this.beta ? 'SUNAT (entorno de pruebas)' : 'SUNAT';
  }

  /** Certificado en memoria (el de prueba se crea una vez por arranque). */
  certificado() {
    const e = this.datosEmisor();
    return (this.cert ??= cargarCertificado(e.ruc, e.razonSocial));
  }

  private credenciales(ruc: string) {
    // En el entorno de pruebas SUNAT acepta cualquier RUC con el usuario MODDATOS
    return this.beta && !this.usuario ? { usuario: `${ruc}MODDATOS`, clave: 'moddatos' } : { usuario: this.usuario ?? '', clave: this.clave ?? '' };
  }

  /** Llama al servicio y, si SUNAT se cae un momento (le pasa al entorno de pruebas), reintenta una vez. */
  private async soap(ruc: string, operacion: string, cuerpo: string) {
    try {
      return await this.llamar(ruc, operacion, cuerpo);
    } catch (e) {
      if (!(e instanceof SunatNoDisponible)) throw e;
      await new Promise((r) => setTimeout(r, 1500));
      return this.llamar(ruc, operacion, cuerpo);
    }
  }

  private async llamar(ruc: string, operacion: string, cuerpo: string) {
    const { usuario, clave } = this.credenciales(ruc);
    const sobre = `<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ser="http://service.sunat.gob.pe" xmlns:wsse="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd"><soapenv:Header><wsse:Security><wsse:UsernameToken><wsse:Username>${escXml(usuario)}</wsse:Username><wsse:Password>${escXml(clave)}</wsse:Password></wsse:UsernameToken></wsse:Security></soapenv:Header><soapenv:Body><ser:${operacion}>${cuerpo}</ser:${operacion}></soapenv:Body></soapenv:Envelope>`;
    let r: Response;
    try {
      r = await fetch(this.url, { method: 'POST', headers: { 'Content-Type': 'text/xml; charset=utf-8', SOAPAction: '' }, body: sobre, signal: AbortSignal.timeout(20_000) });
    } catch (e) {
      throw new SunatNoDisponible(`SUNAT no responde (${(e as Error).message})`);
    }
    const texto = await r.text();
    const falla = etiqueta(texto, 'faultcode');
    if (falla) {
      const codigo = /(\d{4})/.exec(falla)?.[1] ?? /(\d{4})/.exec(etiqueta(texto, 'faultstring') ?? '')?.[1] ?? 'SOAP';
      const mensaje = (etiqueta(texto, 'faultstring') ?? falla).replace(/&lt;/g, '<').replace(/&gt;/g, '>');
      // 0100-0199: problemas del servicio de SUNAT → reintentar más tarde
      if (codigo === 'SOAP' || (Number(codigo) >= 100 && Number(codigo) < 200) || r.status >= 502) throw new SunatNoDisponible(`SUNAT: ${mensaje}`);
      return { falla: { codigo: String(Number(codigo)), mensaje } };
    }
    if (!r.ok) throw new SunatNoDisponible(`SUNAT respondió HTTP ${r.status}`);
    return { texto };
  }

  /** Lee la constancia de recepción (CDR): código, descripción y observaciones. */
  private leerCdr(base64: string) {
    const archivo = leerZip(Buffer.from(base64, 'base64')).find((a) => a.nombre.toLowerCase().endsWith('.xml'));
    if (!archivo) throw new Error('La constancia de SUNAT llegó vacía');
    const xml = archivo.datos.toString('utf8');
    const codigo = etiqueta(xml, 'ResponseCode') ?? '';
    const descripcion = etiqueta(xml, 'Description') ?? '';
    const notas = todas(xml, 'Note');
    return { codigo: String(Number(codigo)), descripcion, notas, xml };
  }

  /** XML firmado tal como se envía a SUNAT. */
  firmar(d: DocumentoCpe) {
    return firmarXml(xmlUbl(d), this.certificado());
  }

  async enviar(d: DocumentoCpe): Promise<RespuestaCpe> {
    const { xml, hash } = this.firmar(d);
    const nombre = `${d.emisor.ruc}-${CODIGO_TIPO[d.tipo]}-${d.serie}-${d.correlativo}`;
    const zip = zipUno(`${nombre}.xml`, Buffer.from(xml, 'utf8'));
    const r = await this.soap(d.emisor.ruc, 'sendBill', `<fileName>${nombre}.zip</fileName><contentFile>${zip.toString('base64')}</contentFile>`);
    const id = `${NOMBRE_TIPO[d.tipo]} ${d.serie}-${d.correlativo}`;
    if (r.falla) {
      // 1033: SUNAT ya tiene este número (reenvío de algo ya aceptado). Se toma como aceptado.
      if (r.falla.codigo === '1033') return { aceptado: true, codigo: '0', mensaje: `${id}: SUNAT ya lo tenía registrado`, hash };
      return { aceptado: false, codigo: r.falla.codigo, mensaje: `${r.falla.mensaje} (${id})`, hash: null };
    }
    const cdr = etiqueta(r.texto, 'applicationResponse');
    if (!cdr) throw new SunatNoDisponible('SUNAT no devolvió la constancia (CDR)');
    const c = this.leerCdr(cdr);
    const aceptado = c.codigo === '0' || Number(c.codigo) >= 4000;
    const obs = c.notas.length ? ` · Observaciones: ${c.notas.join(' | ')}` : '';
    return { aceptado, codigo: c.codigo, mensaje: `${c.descripcion}${obs}`, hash: aceptado ? hash : null };
  }

  async enviarResumen(r: ResumenDiarioCpe) {
    // Con la conexión directa cada boleta va a SUNAT una por una apenas se emite,
    // así que el resumen diario no es necesario (SUNAT acepta ambos métodos).
    return { ticket: `ENVIO-INDIVIDUAL-${r.identificador}` };
  }

  async consultarTicket(ticket: string): Promise<RespuestaCpe> {
    return { aceptado: true, codigo: '0', mensaje: `Las boletas ya fueron enviadas una por una a SUNAT; no hace falta resumen (${ticket}).`, hash: null };
  }
}
