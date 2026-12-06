-- Cobro del delivery con Yape, Plin o POS en la puerta: 22.
-- Generado por prisma/generar-migraciones.mjs: no editar a mano.

-- =============================================================================
-- 22 · Cobro del delivery en la puerta con Yape, Plin o tarjeta
-- El repartidor indica cómo pagó el cliente al entregar (efectivo, Yape, Plin o
-- POS móvil) y el número de operación. En la liquidación la caja registra cada
-- pago con su medio y solo cuadra el efectivo que el repartidor entrega.
-- Se puede ejecutar varias veces sin error.
-- =============================================================================


ALTER TABLE pedido_delivery ADD COLUMN IF NOT EXISTS medio_cobro VARCHAR(20);
ALTER TABLE pedido_delivery ADD COLUMN IF NOT EXISTS operacion_cobro VARCHAR(30);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_pedido_delivery_medio_cobro') THEN
    ALTER TABLE pedido_delivery ADD CONSTRAINT ck_pedido_delivery_medio_cobro
      CHECK (medio_cobro IS NULL OR medio_cobro IN ('EFECTIVO', 'YAPE', 'PLIN', 'TARJETA'));
  END IF;
END $$;

COMMENT ON COLUMN pedido_delivery.medio_cobro IS 'Cómo pagó el cliente al repartidor: EFECTIVO, YAPE, PLIN o TARJETA (POS móvil).';
COMMENT ON COLUMN pedido_delivery.operacion_cobro IS 'Número de operación del Yape, Plin o voucher del POS que cobró el repartidor.';

