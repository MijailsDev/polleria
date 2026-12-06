-- Combo familiar con Inca Kola de 2.25 L: 18.
-- Generado por prisma/generar-migraciones.mjs: no editar a mano.

-- =============================================================================
-- 18 · Combo familiar con Inca Kola de 2.25 L
-- La gaseosa del combo familiar pasa de 1.5 L a la botella familiar de Inca Kola
-- de 2.25 L (ya está en la carta como bebida). Al ser siempre Inca Kola, se quita
-- la elección «Sabor de la gaseosa» (Inca Kola / Coca-Cola). El precio no cambia.
-- Las opciones que ya figuran en pedidos pasados no se pueden borrar (el historial
-- las necesita): esas quedan agotadas y el grupo pasa a opcional, así la carta ya
-- no lo muestra. Nombre y descripción solo cambian si siguen como venían.
-- Se puede ejecutar varias veces sin error.
-- =============================================================================


-- 1. Cambia el componente 1.5 L por la botella de 2.25 L (descuenta su inventario)
INSERT INTO producto_componente (producto_id, componente_id, cantidad)
SELECT combo.id, comp.id, 1
FROM producto combo
JOIN producto comp ON comp.nombre = 'Inca Kola 2.25 L'
WHERE combo.nombre LIKE 'Combo familiar%'
ON CONFLICT DO NOTHING;

DELETE FROM producto_componente pc
USING producto combo, producto comp
WHERE pc.producto_id = combo.id AND pc.componente_id = comp.id
  AND combo.nombre LIKE 'Combo familiar%'
  AND comp.nombre = 'Inca Kola 1.5 L'
  AND EXISTS (SELECT 1 FROM producto x WHERE x.nombre = 'Inca Kola 2.25 L');

-- 2. Quita la elección de sabor: siempre es Inca Kola
DELETE FROM opcion_modificador o
USING grupo_modificador g, producto p
WHERE o.grupo_id = g.id AND g.producto_id = p.id
  AND p.nombre LIKE 'Combo familiar%' AND g.nombre = 'Sabor de la gaseosa'
  AND NOT EXISTS (SELECT 1 FROM item_opcion io WHERE io.opcion_id = o.id);

DELETE FROM grupo_modificador g
USING producto p
WHERE g.producto_id = p.id
  AND p.nombre LIKE 'Combo familiar%' AND g.nombre = 'Sabor de la gaseosa'
  AND NOT EXISTS (SELECT 1 FROM opcion_modificador o WHERE o.grupo_id = g.id);

-- Si quedó alguna opción usada en pedidos pasados: grupo opcional y opciones agotadas
UPDATE grupo_modificador g SET obligatorio = false, minimo = 0
FROM producto p
WHERE g.producto_id = p.id AND p.nombre LIKE 'Combo familiar%' AND g.nombre = 'Sabor de la gaseosa';

UPDATE opcion_modificador o SET agotado = true
FROM grupo_modificador g, producto p
WHERE o.grupo_id = g.id AND g.producto_id = p.id
  AND p.nombre LIKE 'Combo familiar%' AND g.nombre = 'Sabor de la gaseosa';

-- 3. Nombre y descripción
UPDATE producto SET nombre = 'Combo familiar (1 pollo + papas + ensalada + Inca Kola 2.25 L)'
WHERE nombre = 'Combo familiar (1 pollo + papas + ensalada + gaseosa 1.5 L)';

UPDATE producto SET descripcion = 'Pollo entero en 4 u 8 presas, porción familiar de papas, ensalada fresca e Inca Kola de 2.25 L. Delivery gratis.'
WHERE nombre LIKE 'Combo familiar%'
  AND descripcion = 'Pollo entero en 4 u 8 presas, porción familiar de papas, ensalada fresca y gaseosa de 1.5 L. Delivery gratis.';

