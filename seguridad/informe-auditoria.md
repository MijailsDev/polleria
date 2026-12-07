# Informe de auditoría de seguridad · La Brasa Dorada

**Fecha:** 6 de diciembre de 2026 · **Alcance:** API NestJS, web Next.js (carta y personal),
base de datos PostgreSQL (Supabase), despliegue (Render, Vercel, GitHub) y procesos del local.
**Método:** revisión manual del código ruta por ruta, pruebas de ataque contra la API local,
`npm audit`, búsqueda de secretos en todo el historial de git, revisión de cabeceras HTTP en la
nube y de permisos en la base de datos. Marco: los cinco pilares de la lectura del curso
(autenticidad, integridad, confidencialidad, disponibilidad y trazabilidad).

---

## 1. Resumen

Se encontraron **3 fallas altas, 3 medias y 5 bajas**. Todas quedaron corregidas en el código.
Se verificaron con pruebas de ataque contra la API (sección 4) y un pago real de prueba con Izipay.
No hay secretos en el historial de git. La base de la nube no se puede leer desde la API REST
pública de Supabase.

| Pilar | Antes | Después | Qué faltaba / qué se hizo |
|---|:-:|:-:|---|
| Autenticidad | 3 | 4 | El PIN de autorización del administrador se podía adivinar a fuerza bruta. Ahora se bloquea tras 5 errores y se avisa al dueño. |
| Integridad | 3 | 4 | El Yape/Plin simulado podía marcar una cuenta como pagada en producción. Ahora se activa solo a propósito (`PAGOS_SIMULADOS`). |
| Confidencialidad | 3 | 4 | El QR de mesa era predecible (`/m/M-01`) y exponía la cuenta de otras mesas. No había CSP. La tarjeta simulada pasaba por el servidor. |
| Disponibilidad | 2 | 3 | Había librerías con fallas de denegación de servicio y ningún respaldo de la nube fuera de Supabase. Se actualizaron las librerías y se creó un respaldo diario cifrado. |
| Trazabilidad | 4 | 4 | Ya existían bitácora, alertas por WhatsApp/correo y registro de errores. Se agregó el registro de autorizaciones fallidas y de QR falsos. |

Escala 0–5: 0 no existe · 1 inicial · 2 parcial · 3 definido · 4 gestionado y probado · 5 optimizado y auditado de forma continua.

---

## 2. Hallazgos y correcciones

| ID | Severidad | Hallazgo | Corrección |
|---|---|---|---|
| H-01 | **Alta** | **QR de mesa predecible.** El QR solo llevaba el número de mesa y `GET /api/qr-mesas` era público. Desde su casa, cualquiera podía abrir cualquier mesa, ver su cuenta, mandar pedidos falsos o «llamar al mozo». | Cada mesa tiene una clave aleatoria de 64 bits (`mesa.clave_qr`, generada con `gen_random_uuid()`). El QR es `/m/M-01?k=…` y la clave se compara en tiempo constante. La lista de QR exige sesión de administrador. Hay un botón para cambiar todas las claves si se filtra un QR. Límite de 30 intentos/min y alerta si alguien prueba claves falsas. `salon.service.ts`, `23_seguridad.sql`, `qr/page.tsx` |
| H-02 | **Alta** | **Fuerza bruta del PIN de autorización.** Descuentos, anulaciones, egresos, notas de crédito y otras acciones piden el PIN del administrador (4 dígitos). Una cajera con sesión podía probar los 10 000 PIN en minutos sin bloqueo. | Tras 5 PIN incorrectos en 15 min, las autorizaciones quedan bloqueadas 15 min **para todos** (cambiar de usuario o de equipo no sirve). Llega alerta por WhatsApp y correo al dueño, y cada intento queda en la bitácora con quién lo hizo. `auth.service.ts` |
| H-03 | **Alta** | **Yape/Plin simulado activo en producción.** Yape y Plin no tienen API pública para comercios pequeños, así que la pasarela de demostración aprueba cualquier código de 6 dígitos. En la nube, un comensal podía marcar su cuenta como pagada sin pagar. | El pago simulado está apagado en producción salvo que se active a propósito con `PAGOS_SIMULADOS=si`. El servidor muestra una advertencia al arrancar y la web oculta Yape/Plin si está apagado. `produccion.ts`, `pagos.service.ts` |
| H-04 | Media | **La tarjeta simulada pasaba por el servidor.** `POST /pasarela/:id/pagar` aceptaba número de tarjeta, vencimiento y CVV, lo que pone al sistema en el alcance de PCI DSS. | Se eliminó esa ruta. La tarjeta va directo del celular a Izipay (formulario embebido) y el servidor solo recibe la respuesta firmada (HMAC-SHA256). |
| H-05 | Media | **Librerías con vulnerabilidades conocidas.** Backend: 9 altas (`ws` DoS de memoria, `multer`, `engine.io`, `effect`/`prisma`…). Frontend: 4 altas (`ws`, `postcss`) y `next` 15.5.28. | `npm audit fix` en el backend, `next` 15.5.29 y `overrides` para `ws` y `postcss`. Resultado: frontend 0 vulnerabilidades y backend 0 altas. Quedan 6 moderadas en la cadena de `exceljs` (`uuid` con búfer propio, `archiver`) que no reciben datos del usuario (riesgo aceptado, sección 5). |
| H-06 | Media | **La web no tenía CSP.** Un XSS podría cargar scripts de cualquier dominio o enviar datos a cualquier servidor. | `Content-Security-Policy` en `next.config.ts`: solo la API y la pasarela Izipay. `object-src 'none'`, `frame-ancestors 'self'`, `base-uri 'self'`, `form-action` limitado y `upgrade-insecure-requests`. Probado con un pago aprobado en una compilación de producción. |
| H-07 | Baja | Varias rutas públicas usaban solo el límite general (600/min). | Límites propios en pedidos QR (20/min), llamar al mozo (10/min), calificar (5/min), consulta del Libro de Reclamaciones (10/min) e iniciar, pagar y confirmar en la pasarela (10/min). |
| H-08 | Baja | No había análisis de seguridad automático en GitHub. | Flujo `.github/workflows/seguridad.yml`: CodeQL `security-extended`, Gitleaks, `npm audit --audit-level=high`, `tsc` estricto y SBOM CycloneDX. Más `dependabot.yml`. |
| H-09 | Baja | Supabase sin RLS. `anon` ya no tenía permisos, pero no había una segunda barrera. | RLS activado en las 38 tablas y permisos revocados a `anon` y `authenticated`, también para tablas futuras. El backend se conecta como dueño y no se ve afectado. En PostgreSQL local no cambia nada. |
| H-10 | Baja | El plan gratuito de Supabase no da respaldos descargables. | `.github/workflows/respaldo-nube.yml`: `pg_dump` diario a las 3:30, cifrado con AES-256 (PBKDF2, 200 000 iteraciones) antes de salir del servidor de GitHub, y conservado 14 días. |
| H-11 | Baja | El cliente frecuente podía ver, corregir y borrar sus datos, pero no descargarlos (derecho de acceso, Ley 29733). | Botón «Descargar mis datos»: un archivo JSON con todo lo que el programa guarda de la persona, sin identificadores internos. |

---

## 3. Controles que ya existían y se verificaron

* **Autenticación**
  * PIN con bcrypt (costo 10).
  * Bloqueo de 5 min tras 5 PIN fallidos.
  * Respuesta en tiempo constante ante usuarios inexistentes.
  * Administrador con PIN + contraseña + TOTP (RFC 6238) sin reutilizar códigos.
  * JWT HS256 de 12 h.
  * Equipos vinculados: el token solo sirve con la llave del equipo, guardada como SHA-256.
* **Autorización:** `AuthGuard` + `@Roles` en cada ruta del personal. Se revisaron las 141 rutas y las públicas son solo las del comensal, la pasarela, los webhooks firmados y la salud.
* **Inyección SQL:** todas las consultas pasan por Prisma (sentencias preparadas). Las 5 consultas crudas son plantillas etiquetadas sin datos del usuario. No hay `$queryRawUnsafe`.
* **XSS:** React escapa todo. No hay `dangerouslySetInnerHTML` y el único `innerHTML` es una cadena fija.
* **Secretos**
  * `.env` y llaves en `.gitignore`.
  * Búsqueda en todo el historial de git (tokens de Meta, JWT, llaves privadas, URLs con contraseña, claves de AWS/GitHub/Brevo): **sin hallazgos**.
  * En producción, el servidor **no arranca** con la clave JWT de ejemplo, CORS abierto, sin secretos de firma o con PIN/contraseñas de prueba (`produccion.ts`).
* **Transporte**
  * HTTPS obligatorio en Render y Vercel, con HSTS (1 y 2 años).
  * La API usa `helmet`: CSP, `X-Frame-Options`, `nosniff`, sin `X-Powered-By`.
  * CORS limitado a los dos dominios.
* **Pagos y facturación**
  * Webhooks con firma HMAC-SHA256 comparada en tiempo constante.
  * Respuesta de Izipay verificada con su firma.
  * XML de SUNAT firmado (XML-DSig).
  * Correlativos protegidos con bloqueo de base de datos.
* **Fraude interno**
  * PIN del administrador para descuentos, anulaciones, fugas, egresos, notas de crédito y reapertura de turno.
  * Arqueo ciego (la cajera no ve el esperado).
  * Alertas por WhatsApp y bitácora con valores antes/después.
* **Privacidad:** consentimiento de promociones sin marcar por defecto, datos mínimos (celular o correo), código de verificación de un solo uso con 5 intentos, enmascarado del contacto, política de privacidad, y borrado con bitácora sin datos personales.

---

## 4. Pruebas de ataque realizadas (API local, después de corregir)

| Ataque | Resultado esperado | Obtenido |
|---|---|---|
| Abrir `/api/qr/M-01` sin clave | 404 | 404 «Este código QR no es válido» |
| Abrir con una clave inventada | 404 + alerta al superar 10 | 404 |
| Ver la lista de QR sin sesión / como mozo | 401 / 403 | 401 / 403 |
| Abrir con la clave correcta | 200 + sesión de mesa | 200 |
| Cajera prueba 6 PIN de administrador seguidos | Bloqueo al 5.º | Bloqueo al 5.º, alerta y bitácora |
| PIN correcto durante el bloqueo | Rechazado | Rechazado (15 min) |
| Enviar número de tarjeta al servidor | Rechazado | 400 «usa el formulario seguro de Izipay» |
| Pago con tarjeta de prueba de Izipay con CSP de producción | Aprobado, sin bloqueos de CSP | Aprobado (VISA 497010XXXXXX0055) |
| Leer tablas por la API REST de Supabase como `anon` | Sin permiso | 0 tablas con permiso |

---

## 5. Riesgos aceptados (y por qué)

| Riesgo | Por qué se acepta / mitigación |
|---|---|
| El JWT y la llave del equipo se guardan en `localStorage` | La CSP reduce el XSS y el token vence a las 12 h. Además, desvincular el equipo invalida su sesión de inmediato. |
| `'unsafe-inline'` en `script-src` | Next.js sin nonces lo necesita. Igual se limitan los orígenes de scripts y conexiones. |
| Contadores de intentos en memoria (se reinician si la API reinicia) | Los intentos de PIN de cada usuario también se guardan en la base. Un reinicio deja registro y la bitácora conserva todo. |
| 6 vulnerabilidades moderadas en `exceljs` | Afectan a `uuid` v3/v5/v6 con un búfer propio y a `glob`/`archiver` con patrones del usuario, y el sistema no usa ninguno de esos casos. Arreglarlo obliga a cambiar de versión mayor del exportador de Excel. Dependabot avisará cuando haya una versión compatible. |
| Celular y correo del cliente frecuente sin cifrar columna por columna | Supabase cifra el disco con AES-256. La tabla solo la lee el backend (RLS). Cifrar por columna impediría buscar al cliente por su celular. |
| Render gratuito: una sola instancia que se duerme | La API se mantiene despierta con un flujo programado y existe el modo «sin internet» con cola de comprobantes. Para producción real: plan pagado o una segunda instancia. |

---

## 6. Relación con las lecturas del curso

| Recomendación de las lecturas | Dónde está en el sistema |
|---|---|
| DevSecOps: SAST, secretos, SCA y SBOM en el pipeline | `.github/workflows/seguridad.yml`, `dependabot.yml` |
| Mínimo privilegio en la base de datos | Usuario `polleria_app` sin superusuario en local. RLS y permisos revocados en Supabase. |
| Privacidad desde el diseño (minimizar, consentir, ver, editar, descargar, borrar) | Programa de clientes frecuentes y «Mis datos» (H-11) |
| Contraseñas con hash y cifrado AES-256 | bcrypt para PIN y contraseñas. AES-256 en los respaldos (H-10) y en el disco de Supabase. |
| Sentencias preparadas contra inyección SQL | Prisma (sección 3) |
| Fuerza bruta: bloqueo, límite, MFA para el administrador | Bloqueo de PIN de usuarios y del PIN de autorización (H-02), límites por ruta (H-07), TOTP |
| Controles contra el fraude interno | Autorizaciones del administrador, arqueo ciego, bitácora y alertas |
| Respaldos diarios fuera del sitio contra el ransomware | Respaldo local diario (`respaldo.ps1`) y respaldo cifrado de la nube (H-10) |
| Monitoreo y alertas | `/api/salud`, panel del sistema, `error_registro`, alertas de seguridad |
| Plan de respuesta a incidentes | [`plan-respuesta-incidentes.md`](plan-respuesta-incidentes.md) |
| Definición de terminado con seguridad | Sección 7 |
| Segmentación Wi-Fi/IoT del local | Recomendación del plan de incidentes: red de clientes separada de la red de caja e impresoras |

---

## 7. Definición de terminado (seguridad)

Un cambio está terminado solo si cumple todo esto:

1. El flujo **Seguridad** de GitHub pasa en verde: CodeQL sin alertas nuevas, Gitleaks limpio, `npm audit` sin altas y `tsc` estricto.
2. Cada ruta nueva tiene `AuthGuard` y `@Roles`. Si es pública, está justificada en un comentario y tiene `@Throttle`.
3. Los datos del usuario se validan en el servidor (formato, tamaño, rango). No hay SQL crudo con datos del usuario.
4. Las acciones sensibles (dinero, anulaciones, permisos) quedan en la bitácora con el usuario.
5. No se guardan datos personales ni secretos en registros, mensajes de error o el repositorio.
6. La prueba `app/pruebas/e2e.mjs` cubre el flujo y los permisos por rol.
7. Si cambia la base de datos: script en `base_de_datos/` y migración generada.

---

## 8. Pendientes que requieren al dueño de las cuentas

* **Render → Environment:** agregar `PAGOS_SIMULADOS=si` mientras dure la demostración del Yape/Plin simulado. Quitarlo cuando el local cobre de verdad.
* **QR de las mesas:** reimprimir desde la tarjeta *Códigos QR* del inicio del administrador. Los QR antiguos sin clave ya no abren la carta.
* **GitHub → Settings → Secrets → Actions:** `SUPABASE_DB_URL` y `RESPALDO_CLAVE` para activar el respaldo diario.
* **GitHub → Settings → Code security:** activar *Private vulnerability reporting*, *Dependabot alerts* y *Secret scanning push protection*.
* **Administrador:** activar la verificación en dos pasos y cambiar los PIN de prueba antes de abrir al público.
