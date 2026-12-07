-- Clave secreta en el QR de cada mesa y RLS en Supabase: 23.
-- Generado por prisma/generar-migraciones.mjs: no editar a mano.

-- =============================================================================
-- 23 · Endurecimiento de seguridad
-- 1) Clave secreta en el QR de cada mesa. Antes el QR solo llevaba el número
--    (/m/M01): cualquiera podía escribir la dirección desde su casa, ver la cuenta
--    de otra mesa o mandar pedidos falsos. Ahora el QR lleva además una clave al
--    azar (/m/M01?k=…) que el administrador puede cambiar si un QR se filtra.
-- 2) En Supabase, nadie fuera del backend puede leer las tablas por la API REST
--    automática: se activa RLS (sin políticas = sin acceso) y se quitan permisos a
--    los roles anon y authenticated. El backend se conecta como dueño de las tablas
--    y no se ve afectado. En PostgreSQL local (sin esos roles) no hace nada.
-- Se puede ejecutar varias veces sin error.
-- =============================================================================


-- gen_random_uuid() usa el generador criptográfico de PostgreSQL: 16 caracteres hex ≈ 60 bits al azar
ALTER TABLE mesa ADD COLUMN IF NOT EXISTS clave_qr VARCHAR(16) NOT NULL
  DEFAULT substr(replace(gen_random_uuid()::text, '-', ''), 1, 16);
COMMENT ON COLUMN mesa.clave_qr IS 'Clave secreta impresa en el QR de la mesa; sin ella no se abre la carta de la mesa.';

DO $$
DECLARE t record;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    FOR t IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'public' AND c.relkind = 'r' LOOP
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.relname);
    END LOOP;
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated;
  END IF;
END $$;

