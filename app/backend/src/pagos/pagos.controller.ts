import { Body, Controller, Get, Headers, Param, Post, Query, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { OpcionesPago, PagosService } from './pagos.service';
import { ComprobantesService } from '../caja/comprobantes.service';
import { SalonService } from '../salon/salon.service';

/** Endpoints públicos: los usa el celular del comensal y la pasarela de pagos. */
@Controller()
export class PagosController {
  constructor(private pagos: PagosService, private comprobantes: ComprobantesService, private salon: SalonService) {}

  @Post('qr/pago/iniciar')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  iniciar(@Body() body: OpcionesPago, @Headers('x-cliente') cliente?: string) {
    return this.pagos.iniciar(body, cliente);
  }

  /** El comensal busca su nombre con su DNI o RUC para el comprobante (solo con el token de su mesa). */
  @Get('qr/documentos/:numero')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async documento(@Param('numero') numero: string, @Query('token') token: string) {
    await this.salon.validarToken(token);
    return this.comprobantes.consultarDocumento(numero);
  }

  @Get('pasarela/:id')
  intento(@Param('id') id: string) {
    return this.pagos.intento(id);
  }

  @Post('pasarela/:id/pagar')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  pagar(@Param('id') id: string, @Body() body: { medio: 'YAPE' | 'PLIN'; celular?: string; aprobacion?: string }) {
    return this.pagos.procesar(id, body);
  }

  /** Formulario de tarjeta de Izipay (formToken y llave pública). */
  @Post('pasarela/:id/tarjeta')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  tarjeta(@Param('id') id: string, @Req() req: { headers: Record<string, string | undefined> }) {
    const host = req.headers['x-forwarded-host'] ?? req.headers.host;
    const proto = req.headers['x-forwarded-proto']?.split(',')[0] ?? 'http';
    return this.pagos.formularioTarjeta(id, host ? `${proto}://${host}` : null);
  }

  /** Resultado del formulario de Izipay en el navegador (kr-answer y kr-hash). */
  @Post('pasarela/:id/tarjeta/confirmar')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  confirmarTarjeta(@Param('id') id: string, @Body() body: { respuesta: string; firma: string }) {
    return this.pagos.respuestaTarjeta(String(body.respuesta ?? ''), String(body.firma ?? ''), 'navegador', id);
  }

  /** Notificación servidor a servidor de Izipay (IPN), firmada con la contraseña de la tienda. */
  @Post('webhooks/izipay')
  async ipnIzipay(@Body() body: Record<string, string>) {
    await this.pagos.respuestaTarjeta(String(body['kr-answer'] ?? ''), String(body['kr-hash'] ?? ''), 'ipn');
    return 'OK';
  }

  @Post('pasarela/:id/cancelar')
  cancelar(@Param('id') id: string) {
    return this.pagos.cancelar(id);
  }

  /** Webhook de la pasarela (firma HMAC-SHA256 en la cabecera x-firma). */
  @Post('webhooks/pasarela')
  webhook(@Req() req: { rawBody?: Buffer; body: unknown }, @Headers('x-firma') firma: string) {
    return this.pagos.webhook(req.rawBody?.toString('utf8') ?? JSON.stringify(req.body), firma);
  }
}
