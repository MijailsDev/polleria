-- Combo familiar con ensalada y promo fin de semana: 14 y 15.
-- Generado por prisma/generar-migraciones.mjs: no editar a mano.

-- =============================================================================
-- 14 · Combo familiar con ensalada
-- El combo familiar siempre lleva una porción de ensalada (se ve más abundante y
-- coincide con la foto de la promoción). Se agrega como componente: descuenta su
-- inventario como cualquier parte del combo. El precio no cambia (S/ 99).
-- Solo se renombra y se cambia la descripción si siguen como venían de fábrica,
-- para no pisar lo que el administrador haya editado.
-- Se puede ejecutar varias veces sin error.
-- =============================================================================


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


-- =============================================================================
-- 15 · Promo fin de semana: 1/4 de pollo + Inca Kola 300 ml a S/ 25
-- Combo de la categoría Combos, igual al banner publicado en el canal de WhatsApp.
-- Sus componentes descuentan el inventario (el cuarto de pollo, mitad pecho y
-- mitad pierna, como todo componente de pollo; la gaseosa, su botella).
-- La presa y las cremas se eligen al pedir (sin efecto extra en inventario).
-- Es solo para sábado y domingo: el administrador la activa y desactiva en
-- Carta y precios. Se puede ejecutar varias veces sin error.
-- =============================================================================


INSERT INTO producto (categoria_id, nombre, descripcion, precio, fraccion_pollo, destino_impresion)
SELECT c.id,
       'Promo fin de semana (1/4 de pollo + Inca Kola 300 ml)',
       'Solo sábado y domingo. 1/4 de pollo a la brasa con papas, ensalada y cremas, más una Inca Kola personal de vidrio.',
       25.00, 0, 'POLLERO'
FROM categoria c
WHERE c.nombre = 'Combos'
  AND NOT EXISTS (SELECT 1 FROM producto WHERE nombre LIKE 'Promo fin de semana%');

INSERT INTO producto_componente (producto_id, componente_id, cantidad)
SELECT promo.id, comp.id, 1
FROM producto promo
JOIN producto comp ON comp.nombre IN ('1/4 Pollo a la brasa', 'Inca Kola 300 ml · vidrio')
WHERE promo.nombre LIKE 'Promo fin de semana%'
ON CONFLICT DO NOTHING;

INSERT INTO grupo_modificador (producto_id, nombre, obligatorio, minimo, maximo)
SELECT p.id, g.nombre, g.obligatorio, g.minimo, g.maximo
FROM producto p
CROSS JOIN (VALUES ('Presa', true, 1, 1), ('Cremas', false, 0, 5)) AS g (nombre, obligatorio, minimo, maximo)
WHERE p.nombre LIKE 'Promo fin de semana%'
  AND NOT EXISTS (SELECT 1 FROM grupo_modificador x WHERE x.producto_id = p.id AND x.nombre = g.nombre);

INSERT INTO opcion_modificador (grupo_id, nombre)
SELECT g.id, o.nombre
FROM grupo_modificador g
JOIN producto p ON p.id = g.producto_id AND p.nombre LIKE 'Promo fin de semana%'
JOIN (VALUES ('Presa', 'Pecho con ala'), ('Presa', 'Pierna con encuentro'),
             ('Cremas', 'Ají'), ('Cremas', 'Mayonesa'), ('Cremas', 'Mostaza'), ('Cremas', 'Kétchup'), ('Cremas', 'Tártara')) AS o (grupo, nombre)
  ON o.grupo = g.nombre
WHERE NOT EXISTS (SELECT 1 FROM opcion_modificador x WHERE x.grupo_id = g.id AND x.nombre = o.nombre);

