-- Correo del personal para avisos de seguridad: 12_correo_personal.
-- Generado por prisma/generar-migraciones.mjs: no editar a mano.

-- =============================================================================
-- 12 · Correo del personal para avisos de seguridad
-- Cada usuario puede tener un correo opcional. Se usa solo para avisos de
-- seguridad de su propia cuenta (bloqueo por PIN incorrectos, PIN o contraseña
-- cambiados). Los administradores con correo reciben además una copia de cada
-- alerta de seguridad del local, que también llega por WhatsApp al dueño.
-- El empleado da su consentimiento al entregar el correo (Ley 29733).
-- Se puede ejecutar varias veces sin error (IF NOT EXISTS).
-- =============================================================================


ALTER TABLE usuario ADD COLUMN IF NOT EXISTS correo varchar(120);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_usuario_correo') THEN
    ALTER TABLE usuario ADD CONSTRAINT ck_usuario_correo CHECK (correo IS NULL OR correo ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$');
  END IF;
END $$;

COMMENT ON COLUMN usuario.correo IS 'Correo opcional para avisos de seguridad de su cuenta; los administradores reciben aquí la copia de las alertas del local.';

