# Política de seguridad · La Brasa Dorada

## Reportar una vulnerabilidad

Si encuentras una falla de seguridad, **no abras un issue público**. Usa
**GitHub → pestaña Security → «Report a vulnerability»** (reporte privado) e incluye:

* qué encontraste y en qué pantalla o ruta de la API;
* los pasos para reproducirlo;
* el impacto que crees que tiene.

Respondemos en un máximo de **72 horas**. Una falla crítica (acceso a datos de clientes,
cobros o comprobantes) se corrige en un máximo de **7 días**. Te avisamos cuando esté corregida.

## Qué está dentro del alcance

| Componente | Dirección |
|---|---|
| API (NestJS) | `https://polleria-api-0ukm.onrender.com/api` |
| Carta del comensal | `https://polleria-carta.vercel.app` |
| Sistema del personal | `https://polleria-brasa-dorada.vercel.app` |

Fuera del alcance: ataques de denegación de servicio, ingeniería social al personal y las
pasarelas de terceros (Izipay, SUNAT, Meta, Brevo).

## Cómo cuidamos la seguridad

* Cada cambio pasa por el flujo [`Seguridad`](.github/workflows/seguridad.yml): CodeQL (SAST),
  Gitleaks (secretos), `npm audit` (librerías vulnerables), compilación estricta y SBOM.
* Dependabot propone cada semana las actualizaciones de librerías.
* Las claves viven solo en las variables de entorno de Render y Vercel, nunca en el repositorio.
* Informe completo, matriz de brechas y plan de respuesta a incidentes en [`seguridad/`](seguridad/).
