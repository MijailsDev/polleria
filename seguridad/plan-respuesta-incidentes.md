# Plan de respuesta a incidentes · La Brasa Dorada

Qué hacer, en orden, cuando algo de seguridad sale mal. Está pensado para un local pequeño:
lo ejecuta el dueño (administrador), con apoyo del desarrollador.

| Rol | Quién | Contacto |
|---|---|---|
| Responsable del incidente | Dueño / administrador | Celular registrado en `celular_dueno` (recibe las alertas) |
| Soporte técnico | Desarrollador del sistema | Reporte privado en GitHub → Security |
| Datos personales | Dueño (titular del banco de datos) | Autoridad Nacional de Protección de Datos Personales (MINJUSDH) |

## Las 6 fases (NIST SP 800-61)

1. **Detectar.**
   * Llega una alerta de seguridad por WhatsApp o correo.
   * O aparece algo raro en *Administración → Equipos y seguridad*, en la bitácora, en `error_registro` o en el arqueo.
2. **Contener.** Cortar el acceso sin borrar evidencia (ver la tabla de abajo).
3. **Investigar.** Bitácora (quién, qué, cuándo, IP), registros de Render y GitHub → Security.
4. **Erradicar.** Cambiar las claves afectadas y corregir la falla (con su prueba en `e2e.mjs`).
5. **Recuperar.** Restaurar desde el respaldo si hubo pérdida o alteración de datos y vigilar 48 h.
6. **Aprender.** Escribir qué pasó y qué se cambió, y actualizar este plan y el informe de auditoría.

## Respuestas rápidas

| Situación | Acción inmediata |
|---|---|
| Alerta «PIN incorrectos» o «autorizaciones bloqueadas» | Ver en la bitácora quién lo intentó (`AUTORIZACION_FALLIDA`, `LOGIN_FALLIDO`). Cambiar el PIN del administrador en *Administración → Usuarios*. Hablar con la persona. |
| Se perdió o robaron una tablet/celular del local | *Administración → Equipos y seguridad → Desvincular*: su sesión se cierra al instante. |
| Ingreso del administrador que no reconozco | Cambiar contraseña y PIN. Desactivar y reactivar la verificación en dos pasos. Cambiar `JWT_SECRET` en Render, lo que cierra **todas** las sesiones. |
| Foto de un QR de mesa circulando / alerta «QR falso» | En *Códigos QR* → «Cambiar claves de los QR» y reimprimir. |
| Pagos o descuentos que no cuadran | Reporte Z y bitácora (descuentos, anulaciones, notas de crédito con quién autorizó). Arqueo con la cajera. |
| Fuga de una clave (token de Meta, Brevo, Izipay, base de datos) | Revocarla en el proveedor, crear otra y actualizarla en Render. Si estuvo en GitHub, rotarla aunque se borre el commit. |
| Base de datos borrada o cifrada (ransomware) | No pagar. Restaurar el último respaldo con `base_de_datos/restaurar.ps1` (local) o desde el respaldo cifrado de GitHub Actions (nube). Cambiar todas las claves. |
| La nube no responde | Activar el modo «sin internet» en caja. Los comprobantes quedan en cola y se envían a SUNAT al volver. Seguir atendiendo con la laptop del local. |
| Datos de clientes expuestos | Contener, identificar a quiénes afecta, avisarles y comunicarlo a la Autoridad de Protección de Datos Personales (Ley 29733). |

## Prevención en el local

* **Red Wi-Fi separada:** una red para clientes y otra para caja, tablets e impresoras. Contraseña del router cambiada y WPA2/WPA3.
* **Personal**
  * PIN propio y secreto: nunca prestarlo.
  * Cerrar sesión al terminar el turno.
  * Desconfiar de mensajes que piden códigos o claves.
* **Respaldos:** el diario local (23:30) y el de la nube (3:30). Probar la restauración una vez al mes.
* **Actualizaciones:** aceptar los pull request de Dependabot que pasen el flujo *Seguridad*. Desplegar fuera de las horas punta (después de las 23:00).
* **Revisión trimestral:** usuarios activos, equipos vinculados, claves de terceros por vencer (Meta cada 60 días, Brevo anual) y este plan.
