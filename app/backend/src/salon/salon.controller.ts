import { Body, Controller, Delete, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { SalonService } from './salon.service';
import { AuthGuard } from '../auth/auth.guard';
import { Roles } from '../auth/roles.decorator';

@Controller()
export class SalonController {
  constructor(private salon: SalonService) {}

  @Get('mesas')
  @UseGuards(AuthGuard)
  mesas() {
    return this.salon.mesas();
  }

  /** REQ-SAL-05: el mozo que abre la toma de pedido reserva la mesa; se renueva cada 15 s. */
  @Post('mesas/:id/bloqueo')
  @UseGuards(AuthGuard)
  @Roles('MOZO', 'CAJERO')
  bloquear(@Param('id') id: string, @Req() req) {
    return this.salon.bloquear(id, req.usuario.sub, req.usuario.nombre);
  }

  @Delete('mesas/:id/bloqueo')
  @UseGuards(AuthGuard)
  @Roles('MOZO', 'CAJERO')
  desbloquear(@Param('id') id: string, @Req() req) {
    return this.salon.desbloquear(id, req.usuario.sub);
  }

  @Post('mesas/:id/abrir')
  @UseGuards(AuthGuard)
  @Roles('MOZO', 'CAJERO')
  abrir(@Param('id') id: string) {
    return this.salon.abrir(id);
  }

  @Post('mesas/:id/liberar')
  @UseGuards(AuthGuard)
  @Roles('MOZO', 'CAJERO')
  liberar(@Param('id') id: string) {
    return this.salon.liberar(id);
  }

  @Post('mesas/:id/transferir')
  @UseGuards(AuthGuard)
  @Roles('MOZO', 'CAJERO')
  transferir(@Param('id') id: string, @Body() body: { destinoId: string }) {
    return this.salon.transferir(id, body.destinoId);
  }

  /** Une otra mesa ocupada a esta (cuenta maestra). */
  @Post('mesas/:id/unir')
  @UseGuards(AuthGuard)
  @Roles('MOZO', 'CAJERO')
  unir(@Param('id') id: string, @Body() body: { otraId: string }, @Req() req) {
    return this.salon.unir(id, body.otraId, req.usuario.sub);
  }

  @Post('mesas/:id/separar')
  @UseGuards(AuthGuard)
  @Roles('MOZO', 'CAJERO')
  separar(@Param('id') id: string, @Req() req) {
    return this.salon.separar(id, req.usuario.sub);
  }

  /** Mesas activas y la clave de su QR, para imprimirlos (solo el administrador). */
  @Get('qr-mesas')
  @UseGuards(AuthGuard)
  @Roles('ADMINISTRADOR')
  numeros() {
    return this.salon.numeros();
  }

  /** Cambia la clave de todos los QR: los impresos dejan de funcionar. */
  @Post('qr-mesas/claves')
  @UseGuards(AuthGuard)
  @Roles('ADMINISTRADOR')
  nuevasClaves(@Req() req) {
    return this.salon.nuevasClavesQR(req.usuario.sub);
  }

  // Públicos: los usa el celular del comensal (con la clave impresa en el QR)
  @Get('qr/:numero')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  sesionQR(@Param('numero') numero: string, @Query('k') clave: string, @Req() req) {
    return this.salon.sesionQR(numero, clave, req.ip);
  }

  @Post('qr/llamar')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  llamar(@Body() body: { token: string; motivo: 'MOZO' | 'CUENTA' }) {
    return this.salon.llamar(body.token, body.motivo === 'CUENTA' ? 'CUENTA' : 'MOZO');
  }
}
