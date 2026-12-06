-- =============================================================================
-- 17 · Delivery gratis con pedido mínimo
-- El delivery cuesta lo mismo que en el local: se quitan los recargos de S/ 2 que
-- traían de ejemplo el 1/4, el 1/2 y el pollo entero. A cambio, el delivery
-- tiene un pedido mínimo (Configuración → delivery_monto_minimo; 0 = sin mínimo).
-- Solo se quitan los recargos de ejemplo (precio del local + S/ 2), no los que el
-- administrador haya puesto a mano. Los combos lo mencionan en su descripción.
-- Se puede ejecutar varias veces sin error.
-- =============================================================================

BEGIN;

DELETE FROM precio_canal pc
USING producto p
WHERE pc.producto_id = p.id
  AND pc.canal = 'DELIVERY'
  AND p.nombre IN ('1/4 Pollo a la brasa', '1/2 Pollo a la brasa', '1 Pollo entero a la brasa')
  AND pc.precio IN (p.precio + 2, 26.00);

INSERT INTO configuracion (clave, valor, descripcion) VALUES
  ('delivery_monto_minimo', '30', 'Pedido mínimo (S/) para delivery gratis (0 = sin mínimo)')
ON CONFLICT (clave) DO NOTHING;

-- Los combos lo dicen en su descripción (solo si sigue el texto original)
UPDATE producto SET descripcion = descripcion || ' Delivery gratis.'
WHERE nombre LIKE 'Combo familiar%'
  AND descripcion = 'Pollo entero en 4 u 8 presas, porción familiar de papas, ensalada fresca y gaseosa de 1.5 L.';
UPDATE producto SET descripcion = descripcion || ' Delivery gratis desde S/ 30.'
WHERE nombre LIKE 'Promo fin de semana%'
  AND descripcion = 'Solo sábado y domingo. 1/4 de pollo a la brasa con papas, ensalada y cremas, más una Inca Kola personal de vidrio.';

COMMIT;
