-- =============================================================================
-- 16 · Precios de los pollos (diciembre 2026, Puerto Maldonado)
-- 1/8 S/ 15 · 1/4 S/ 25 · 1/2 S/ 45 · entero S/ 80, entre 10 % y 12 % por debajo
-- de una pollería conocida de la ciudad. Solo se cambia si el precio sigue siendo el anterior, para no pisar
-- lo que el administrador haya editado. Los pedidos anteriores conservan su precio.
-- Se puede ejecutar varias veces sin error.
-- =============================================================================

BEGIN;

UPDATE producto SET precio = 15.00 WHERE nombre = '1/8 Pollo a la brasa' AND precio = 14.00;
UPDATE producto SET precio = 25.00 WHERE nombre = '1/4 Pollo a la brasa' AND precio = 24.00;

COMMIT;
