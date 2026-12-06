-- =============================================================================
-- 14 · Combo familiar con ensalada
-- El combo familiar siempre lleva una porción de ensalada (se ve más abundante y
-- coincide con la foto de la promoción). Se agrega como componente: descuenta su
-- inventario como cualquier parte del combo. El precio no cambia (S/ 99).
-- Solo se renombra y se cambia la descripción si siguen como venían de fábrica,
-- para no pisar lo que el administrador haya editado.
-- Se puede ejecutar varias veces sin error.
-- =============================================================================

BEGIN;

INSERT INTO producto_componente (producto_id, componente_id, cantidad)
SELECT combo.id, comp.id, 1
FROM producto combo
JOIN producto comp ON comp.nombre = 'Porción de ensalada'
WHERE combo.nombre LIKE 'Combo familiar%'
ON CONFLICT DO NOTHING;

UPDATE producto SET nombre = 'Combo familiar (1 pollo + papas + ensalada + gaseosa 1.5 L)'
WHERE nombre = 'Combo familiar (1 pollo + papas + gaseosa 1.5 L)';

UPDATE producto SET descripcion = 'Pollo entero en 4 u 8 presas, porción familiar de papas, ensalada fresca y gaseosa de 1.5 L.'
WHERE nombre LIKE 'Combo familiar%'
  AND descripcion = 'Pollo entero en 4 u 8 presas, porción familiar de papas y gaseosa de 1.5 L.';

COMMIT;
