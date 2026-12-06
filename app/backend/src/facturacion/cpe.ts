// Comprobante de pago electrónico (CPE): datos comunes, XML UBL 2.1 y validaciones de SUNAT.
import { createHash } from 'crypto';

export type TipoCpe = 'BOLETA' | 'FACTURA' | 'NOTA_CREDITO';

export interface LineaCpe {
  descripcion: string;
  cantidad: number;
  importe: number; // con impuestos, en soles
  base: number; // sin impuestos
  impuesto: number;
}

export interface DocumentoCpe {
  tipo: TipoCpe;
  serie: string;
  correlativo: number;
  emitidoEn: Date;
  emisor: { ruc: string; razonSocial: string; direccion: string };
  cliente: { tipoDocumento: '0' | '1' | '6'; numero: string; nombre: string };
  lineas: LineaCpe[];
  descuentoBase: number;
  base: number;
  impuesto: number;
  icbper: number;
  bolsas: number;
  total: number;
  tasa: number;
  referencia?: { tipo: TipoCpe; serie: string; correlativo: number } | null;
  motivo?: string | null;
}

/** Código de tipo de documento del catálogo 01 de SUNAT. */
export const CODIGO_TIPO: Record<TipoCpe, string> = { FACTURA: '01', BOLETA: '03', NOTA_CREDITO: '07' };
export const NOMBRE_TIPO: Record<TipoCpe, string> = { FACTURA: 'Factura', BOLETA: 'Boleta', NOTA_CREDITO: 'Nota de Credito' };

/** Dígito verificador del RUC (módulo 11), la misma validación que hace SUNAT. */
export function rucValido(ruc: string) {
  if (!/^(10|15|17|20)[0-9]{9}$/.test(ruc)) return false;
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesos.reduce((s, p, i) => s + p * Number(ruc[i]), 0);
  const r = 11 - (suma % 11);
  return (r === 10 ? 0 : r === 11 ? 1 : r) === Number(ruc[10]);
}

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const m = (v: number) => v.toFixed(2);
/** Valor unitario con más decimales para que cantidad × precio cuadre con el importe de la línea. */
const pu = (v: number) => (Math.round(v * 1e6) / 1e6).toFixed(6).replace(/0{1,4}$/, '');

const UNIDADES = ['', 'UNO', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE', 'DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISEIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE', 'VEINTE', 'VEINTIUNO', 'VEINTIDOS', 'VEINTITRES', 'VEINTICUATRO', 'VEINTICINCO', 'VEINTISEIS', 'VEINTISIETE', 'VEINTIOCHO', 'VEINTINUEVE'];
const DECENAS = ['', '', '', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
const CENTENAS = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];
function letras(n: number): string {
  if (n === 0) return 'CERO';
  if (n < 30) return UNIDADES[n];
  if (n < 100) return DECENAS[Math.floor(n / 10)] + (n % 10 ? ' Y ' + UNIDADES[n % 10] : '');
  if (n === 100) return 'CIEN';
  if (n < 1000) return CENTENAS[Math.floor(n / 100)] + (n % 100 ? ' ' + letras(n % 100) : '');
  if (n < 1_000_000) {
    const miles = Math.floor(n / 1000);
    return (miles === 1 ? 'MIL' : letras(miles) + ' MIL') + (n % 1000 ? ' ' + letras(n % 1000) : '');
  }
  const millones = Math.floor(n / 1_000_000);
  return (millones === 1 ? 'UN MILLON' : letras(millones) + ' MILLONES') + (n % 1_000_000 ? ' ' + letras(n % 1_000_000) : '');
}
/** Monto en letras (leyenda 1000 de SUNAT): «CIENTO VEINTE CON 50/100 SOLES». */
export function montoEnLetras(v: number) {
  const c = Math.round(v * 100);
  return `${letras(Math.floor(c / 100)).replace(/UNO$/, 'UN')} CON ${String(c % 100).padStart(2, '0')}/100 SOLES`;
}

/**
 * XML UBL 2.1 del comprobante con la estructura que valida SUNAT (boleta, factura y nota de crédito).
 * La firma digital se agrega dentro de ext:ExtensionContent al enviarlo (ver sunat.ts).
 */
export function xmlUbl(d: DocumentoCpe) {
  const nc = d.tipo === 'NOTA_CREDITO';
  const raiz = nc ? 'CreditNote' : 'Invoice';
  const ns = nc ? 'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2' : 'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2';
  const fecha = d.emitidoEn.toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
  const hora = d.emitidoEn.toLocaleTimeString('en-GB', { timeZone: 'America/Lima', hour12: false });
  const id = `${d.serie}-${d.correlativo}`;
  const tasa = (d.tasa * 100).toFixed(2);
  const lineaBase = d.lineas.reduce((s, l) => s + l.base, 0);
  const etiquetaLinea = nc ? 'CreditNoteLine' : 'InvoiceLine';
  const etiquetaCantidad = nc ? 'CreditedQuantity' : 'InvoicedQuantity';
  const esquema = (codigo: string, nombre: string, tipo: string) => `<cac:TaxScheme><cbc:ID>${codigo}</cbc:ID><cbc:Name>${nombre}</cbc:Name><cbc:TaxTypeCode>${tipo}</cbc:TaxTypeCode></cac:TaxScheme>`;
  const igvLinea = (base: number, monto: number) => `
      <cac:TaxSubtotal>
        <cbc:TaxableAmount currencyID="PEN">${m(base)}</cbc:TaxableAmount>
        <cbc:TaxAmount currencyID="PEN">${m(monto)}</cbc:TaxAmount>
        <cac:TaxCategory><cbc:Percent>${tasa}</cbc:Percent><cbc:TaxExemptionReasonCode>10</cbc:TaxExemptionReasonCode>${esquema('1000', 'IGV', 'VAT')}</cac:TaxCategory>
      </cac:TaxSubtotal>`;
  let lineas = d.lineas
    .map(
      (l, i) => `
  <cac:${etiquetaLinea}>
    <cbc:ID>${i + 1}</cbc:ID>
    <cbc:${etiquetaCantidad} unitCode="NIU">${l.cantidad}</cbc:${etiquetaCantidad}>
    <cbc:LineExtensionAmount currencyID="PEN">${m(l.base)}</cbc:LineExtensionAmount>
    <cac:PricingReference><cac:AlternativeConditionPrice><cbc:PriceAmount currencyID="PEN">${pu(l.importe / l.cantidad)}</cbc:PriceAmount><cbc:PriceTypeCode>01</cbc:PriceTypeCode></cac:AlternativeConditionPrice></cac:PricingReference>
    <cac:TaxTotal>
      <cbc:TaxAmount currencyID="PEN">${m(l.impuesto)}</cbc:TaxAmount>${igvLinea(l.base, l.impuesto)}
    </cac:TaxTotal>
    <cac:Item><cbc:Description>${esc(l.descripcion)}</cbc:Description></cac:Item>
    <cac:Price><cbc:PriceAmount currencyID="PEN">${pu(l.base / l.cantidad)}</cbc:PriceAmount></cac:Price>
  </cac:${etiquetaLinea}>`,
    )
    .join('');
  // La bolsa se entrega sin cobrar su valor (transferencia gratuita, afectación 31, con un valor
  // referencial de S/ 0.10 por bolsa); solo se cobra el impuesto a las bolsas (ICBPER) por unidad.
  const referencialBolsas = d.icbper > 0 && d.bolsas > 0 ? +(0.1 * d.bolsas).toFixed(2) : 0;
  const gratuitas = (base: number, enLinea: boolean) => `
      <cac:TaxSubtotal>
        <cbc:TaxableAmount currencyID="PEN">${m(base)}</cbc:TaxableAmount>
        <cbc:TaxAmount currencyID="PEN">0.00</cbc:TaxAmount>
        <cac:TaxCategory>${enLinea ? '<cbc:Percent>0.00</cbc:Percent><cbc:TaxExemptionReasonCode>31</cbc:TaxExemptionReasonCode>' : ''}${esquema('9996', 'GRA', 'FRE')}</cac:TaxCategory>
      </cac:TaxSubtotal>`;
  if (referencialBolsas > 0) {
    lineas += `
  <cac:${etiquetaLinea}>
    <cbc:ID>${d.lineas.length + 1}</cbc:ID>
    <cbc:${etiquetaCantidad} unitCode="NIU">${d.bolsas}</cbc:${etiquetaCantidad}>
    <cbc:LineExtensionAmount currencyID="PEN">${m(referencialBolsas)}</cbc:LineExtensionAmount>
    <cac:PricingReference><cac:AlternativeConditionPrice><cbc:PriceAmount currencyID="PEN">0.10</cbc:PriceAmount><cbc:PriceTypeCode>02</cbc:PriceTypeCode></cac:AlternativeConditionPrice></cac:PricingReference>
    <cac:TaxTotal>
      <cbc:TaxAmount currencyID="PEN">${m(d.icbper)}</cbc:TaxAmount>${gratuitas(referencialBolsas, true)}
      <cac:TaxSubtotal>
        <cbc:TaxAmount currencyID="PEN">${m(d.icbper)}</cbc:TaxAmount>
        <cbc:BaseUnitMeasure unitCode="NIU">${d.bolsas}</cbc:BaseUnitMeasure>
        <cac:TaxCategory><cbc:PerUnitAmount currencyID="PEN">${m(d.icbper / d.bolsas)}</cbc:PerUnitAmount>${esquema('7152', 'ICBPER', 'OTH')}</cac:TaxCategory>
      </cac:TaxSubtotal>
    </cac:TaxTotal>
    <cac:Item><cbc:Description>BOLSA PLASTICA (ENTREGA GRATUITA)</cbc:Description></cac:Item>
    <cac:Price><cbc:PriceAmount currencyID="PEN">0.00</cbc:PriceAmount></cac:Price>
  </cac:${etiquetaLinea}>`;
  }
  const referencia = d.referencia
    ? `
  <cac:DiscrepancyResponse><cbc:ReferenceID>${d.referencia.serie}-${d.referencia.correlativo}</cbc:ReferenceID><cbc:ResponseCode>01</cbc:ResponseCode><cbc:Description>${esc(d.motivo ?? 'Anulación de la operación')}</cbc:Description></cac:DiscrepancyResponse>
  <cac:BillingReference><cac:InvoiceDocumentReference><cbc:ID>${d.referencia.serie}-${d.referencia.correlativo}</cbc:ID><cbc:DocumentTypeCode>${CODIGO_TIPO[d.referencia.tipo]}</cbc:DocumentTypeCode></cac:InvoiceDocumentReference></cac:BillingReference>`
    : '';
  const cliente = d.cliente.nombre?.trim() || (d.cliente.tipoDocumento === '0' ? 'CLIENTES VARIOS' : '-');
  return `<?xml version="1.0" encoding="UTF-8"?>
<${raiz} xmlns="${ns}" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:ds="http://www.w3.org/2000/09/xmldsig#" xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2">
  <ext:UBLExtensions><ext:UBLExtension><ext:ExtensionContent></ext:ExtensionContent></ext:UBLExtension></ext:UBLExtensions>
  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>
  <cbc:CustomizationID>2.0</cbc:CustomizationID>
  <cbc:ID>${id}</cbc:ID>
  <cbc:IssueDate>${fecha}</cbc:IssueDate>
  <cbc:IssueTime>${hora}</cbc:IssueTime>${nc ? '' : `\n  <cbc:InvoiceTypeCode listID="0101">${CODIGO_TIPO[d.tipo]}</cbc:InvoiceTypeCode>`}
  <cbc:Note languageLocaleID="1000"><![CDATA[${montoEnLetras(d.total)}]]></cbc:Note>
  <cbc:DocumentCurrencyCode>PEN</cbc:DocumentCurrencyCode>${referencia}
  <cac:Signature>
    <cbc:ID>${d.emisor.ruc}</cbc:ID>
    <cac:SignatoryParty><cac:PartyIdentification><cbc:ID>${d.emisor.ruc}</cbc:ID></cac:PartyIdentification><cac:PartyName><cbc:Name><![CDATA[${d.emisor.razonSocial}]]></cbc:Name></cac:PartyName></cac:SignatoryParty>
    <cac:DigitalSignatureAttachment><cac:ExternalReference><cbc:URI>#SignatureLBD</cbc:URI></cac:ExternalReference></cac:DigitalSignatureAttachment>
  </cac:Signature>
  <cac:AccountingSupplierParty><cac:Party>
    <cac:PartyIdentification><cbc:ID schemeID="6">${d.emisor.ruc}</cbc:ID></cac:PartyIdentification>
    <cac:PartyName><cbc:Name><![CDATA[${d.emisor.razonSocial}]]></cbc:Name></cac:PartyName>
    <cac:PartyLegalEntity><cbc:RegistrationName><![CDATA[${d.emisor.razonSocial}]]></cbc:RegistrationName><cac:RegistrationAddress><cbc:AddressTypeCode>0000</cbc:AddressTypeCode><cac:AddressLine><cbc:Line><![CDATA[${d.emisor.direccion}]]></cbc:Line></cac:AddressLine></cac:RegistrationAddress></cac:PartyLegalEntity>
  </cac:Party></cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty><cac:Party>
    <cac:PartyIdentification><cbc:ID schemeID="${d.cliente.tipoDocumento}">${esc(d.cliente.numero)}</cbc:ID></cac:PartyIdentification>
    <cac:PartyLegalEntity><cbc:RegistrationName><![CDATA[${cliente}]]></cbc:RegistrationName></cac:PartyLegalEntity>
  </cac:Party></cac:AccountingCustomerParty>${
    d.tipo === 'FACTURA'
      ? `
  <cac:PaymentTerms><cbc:ID>FormaPago</cbc:ID><cbc:PaymentMeansID>Contado</cbc:PaymentMeansID></cac:PaymentTerms>`
      : ''
  }${
    d.descuentoBase > 0
      ? `
  <cac:AllowanceCharge><cbc:ChargeIndicator>false</cbc:ChargeIndicator><cbc:AllowanceChargeReasonCode>02</cbc:AllowanceChargeReasonCode><cbc:MultiplierFactorNumeric>${(d.descuentoBase / lineaBase).toFixed(5)}</cbc:MultiplierFactorNumeric><cbc:Amount currencyID="PEN">${m(d.descuentoBase)}</cbc:Amount><cbc:BaseAmount currencyID="PEN">${m(lineaBase)}</cbc:BaseAmount></cac:AllowanceCharge>`
      : ''
  }
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="PEN">${m(d.impuesto + d.icbper)}</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="PEN">${m(d.base)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="PEN">${m(d.impuesto)}</cbc:TaxAmount>
      <cac:TaxCategory>${esquema('1000', 'IGV', 'VAT')}</cac:TaxCategory>
    </cac:TaxSubtotal>${referencialBolsas > 0 ? gratuitas(referencialBolsas, false) : ''}${
      d.icbper > 0
        ? `
    <cac:TaxSubtotal>
      <cbc:TaxAmount currencyID="PEN">${m(d.icbper)}</cbc:TaxAmount>
      <cac:TaxCategory>${esquema('7152', 'ICBPER', 'OTH')}</cac:TaxCategory>
    </cac:TaxSubtotal>`
        : ''
    }
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="PEN">${m(d.base)}</cbc:LineExtensionAmount>
    <cbc:TaxInclusiveAmount currencyID="PEN">${m(d.total)}</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="PEN">${m(d.total)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>${lineas}
</${raiz}>
`;
}

/** Resumen (DigestValue) del XML: SHA-256 en Base64, como el que se imprime en la representación impresa. */
export const hashXml = (xml: string) => createHash('sha256').update(xml, 'utf8').digest('base64');
