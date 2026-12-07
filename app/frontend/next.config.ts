import type { NextConfig } from 'next';

const personal = process.env.NEXT_PUBLIC_MODO !== 'comensal';
const desarrollo = process.env.NODE_ENV !== 'production';

/**
 * Política de seguridad de contenido (CSP): qué orígenes puede usar cada página. Frena la
 * inyección de scripts (XSS), el robo de datos hacia otros dominios y que otra web nos meta
 * en un iframe (clickjacking). Solo se permite la API del sistema y la pasarela Izipay (Lyra).
 * 'unsafe-inline' en scripts es necesario para Next.js sin nonces; React escapa todo el
 * contenido y el proyecto no usa dangerouslySetInnerHTML.
 */
const API = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
const IZIPAY = 'https://*.lyra.com https://*.micuentaweb.pe';
// En la laptop la API vive en el puerto 3001 de la IP con que se abrió la página (red local)
const conexiones = API ? `${API} ${API.replace(/^http/, 'ws')}` : 'http: https: ws: wss:';
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${desarrollo ? "'unsafe-eval' " : ''}${IZIPAY}`,
  `style-src 'self' 'unsafe-inline' ${IZIPAY} https://fonts.googleapis.com`, // el formulario de Izipay usa fuentes de Google
  `img-src 'self' data: blob: https: ${API || 'http:'}`,
  `font-src 'self' data: ${IZIPAY} https://fonts.gstatic.com`,
  `connect-src 'self' ${conexiones} ${IZIPAY}`,
  `frame-src ${IZIPAY}`,
  "frame-ancestors 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  `form-action 'self' ${IZIPAY}`,
  ...(API.startsWith('https://') ? ['upgrade-insecure-requests'] : []),
].join('; ');

const nextConfig: NextConfig = {
  // Permite levantar en la laptop el sitio del comensal y el del personal a la vez (scripts/dos-dominios.mjs)
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // Cabeceras de seguridad para todas las páginas (la API agrega las suyas con helmet)
  async headers() {
    return [
      {
        source: '/:ruta*',
        headers: [
          { key: 'Content-Security-Policy', value: CSP },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // La cámara solo la usaría el escáner; geolocalización y micrófono no se usan
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
          // El sitio del personal no debe aparecer en buscadores
          ...(personal ? [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] : []),
        ],
      },
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
    ];
  },
};

export default nextConfig;
