-- Combo familiar con cremas, ensalada y papas a elección: 21.
-- Generado por prisma/generar-migraciones.mjs: no editar a mano.

-- =============================================================================
-- 21 · Combo familiar con las mismas opciones del pollo entero
-- El combo es un pollo entero con su gaseosa: el cliente también elige sus
-- cremas, la ensalada y cómo quiere las papas, igual que en el pollo entero.
-- Son opcionales y sin recargo. Se puede ejecutar varias veces sin error.
-- =============================================================================


INSERT INTO grupo_modificador (producto_id, nombre, obligatorio, minimo, maximo)
SELECT p.id, g.nombre, false, 0, g.maximo
FROM producto p
CROSS JOIN (VALUES ('Cremas', 5), ('Ensalada', 1), ('Papas', 1)) AS g (nombre, maximo)
WHERE p.nombre LIKE 'Combo familiar%'
  AND NOT EXISTS (SELECT 1 FROM grupo_modificador x WHERE x.producto_id = p.id AND x.nombre = g.nombre);

INSERT INTO opcion_modificador (grupo_id, nombre, recargo)
SELECT g.id, o.nombre, 0
FROM grupo_modificador g
JOIN producto p ON p.id = g.producto_id AND p.nombre LIKE 'Combo familiar%'
JOIN (VALUES ('Cremas', 'Ají'), ('Cremas', 'Mayonesa'), ('Cremas', 'Mostaza'), ('Cremas', 'Kétchup'), ('Cremas', 'Tártara'),
             ('Ensalada', 'Clásica'), ('Ensalada', 'Cocida'),
             ('Ensalada', 'Sin ensalada (más papas)'), ('Ensalada', 'Sin papas (más ensalada)'),
             ('Papas', 'Normales'), ('Papas', 'Bien doradas'), ('Papas', 'Sin sal')) AS o (grupo, nombre)
  ON o.grupo = g.nombre
WHERE NOT EXISTS (SELECT 1 FROM opcion_modificador x WHERE x.grupo_id = g.id AND x.nombre = o.nombre);

