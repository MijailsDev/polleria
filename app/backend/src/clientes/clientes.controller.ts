import { Body, Controller, Delete, Get, Headers, Patch, Post, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { Throttle } from '@nestjs/throttler';
import { ClientesService } from './clientes.service';
import { AuthGuard } from '../auth/auth.guard';
import { Roles } from '../auth/roles.decorator';

/** Programa de clientes frecuentes: el comensal se identifica desde la carta QR (sin contraseña). */
@Controller()
export class ClientesController {
  constructor(private clientes: ClientesService) {}

  /** Envía un código de 6 dígitos al celular (WhatsApp) o al correo. */
  @Post('frecuentes/codigo')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  codigo(@Body() b: { contacto: string }) {
    return this.clientes.pedirCodigo(b.contacto);
  }

  @Post('frecuentes/verificar')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  verificar(@Body() b: { contacto: string; codigo: string; nombre?: string; aceptaPromociones?: boolean }) {
    return this.clientes.verificar(b);
  }

  /** Estado del cliente identificado (compras, meta y si ya es frecuente). Cabecera X-Cliente. */
  @Get('frecuentes/yo')
  yo(@Headers('x-cliente') token?: string) {
    return this.clientes.estado(this.id(token));
  }

  /** Dar o retirar el permiso para recibir promociones. */
  @Patch('frecuentes/yo/promociones')
  promociones(@Headers('x-cliente') token: string | undefined, @Body() b: { acepta: boolean }) {
    return this.clientes.promociones(this.id(token), !!b.acepta);
  }

  /** Mis datos: cambiar el nombre o apodo. */
  @Patch('frecuentes/yo')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  cambiarNombre(@Headers('x-cliente') token: string | undefined, @Body() b: { nombre?: string | null }) {
    return this.clientes.cambiarNombre(this.id(token), b.nombre);
  }

  /** Mis datos: últimas visitas pagadas. */
  @Get('frecuentes/yo/visitas')
  visitas(@Headers('x-cliente') token?: string) {
    return this.clientes.misVisitas(this.id(token));
  }

  /** Mis datos: descargar todo lo que el programa guarda de mí (derecho de acceso). */
  @Get('frecuentes/yo/exportar')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  exportar(@Headers('x-cliente') token?: string) {
    return this.clientes.exportar(this.id(token));
  }

  /** Mis datos: borrar mi cuenta del programa (derecho de cancelación). */
  @Delete('frecuentes/yo')
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  eliminar(@Headers('x-cliente') token?: string) {
    return this.clientes.eliminar(this.id(token));
  }

  @Get('admin/clientes-frecuentes')
  @UseGuards(AuthGuard)
  @Roles('ADMINISTRADOR')
  resumen() {
    return this.clientes.resumen();
  }

  /** Excel de los clientes que aceptaron promociones, para las listas de difusión. */
  @Get('admin/clientes-frecuentes/promociones.xlsx')
  @UseGuards(AuthGuard)
  @Roles('ADMINISTRADOR')
  async promocionesExcel(@Req() req, @Res() res: Response) {
    const archivo = await this.clientes.promocionesExcel(req.usuario.sub);
    const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="clientes_promociones_${hoy}.xlsx"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(archivo);
  }

  private id(token?: string) {
    const id = this.clientes.idDeToken(token);
    if (!id) throw new UnauthorizedException('Vuelve a identificarte con tu celular o correo.');
    return id;
  }
}
