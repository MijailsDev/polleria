-- Canal de WhatsApp del local: 13_canal_whatsapp.
-- Generado por prisma/generar-migraciones.mjs: no editar a mano.

-- =============================================================================
-- 13 · Canal de WhatsApp del local
-- Enlace público del canal de WhatsApp (promociones y novedades). Se muestra como
-- botón «Únete a nuestro canal» en la carta, sale como QR al final del ticket de
-- caja y en la hoja de stickers de la pantalla Códigos QR. Vacío = no se muestra.
-- El cliente se une si quiere: nadie ve su número (a diferencia de un grupo).
-- Se puede ejecutar varias veces sin error.
-- =============================================================================


INSERT INTO configuracion (clave, valor, descripcion) VALUES
  ('canal_whatsapp', '"https://whatsapp.com/channel/0029VbDv0ji1XquQiUAC4R3T"', 'Enlace del canal de WhatsApp del local (vacío = no se muestra)')
ON CONFLICT (clave) DO NOTHING;

