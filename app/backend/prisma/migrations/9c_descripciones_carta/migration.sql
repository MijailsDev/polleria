-- Mostritos con ensalada y descripciones de la carta: 19.
-- Generado por prisma/generar-migraciones.mjs: no editar a mano.

-- =============================================================================
-- 19 · Mostritos con ensalada y descripciones de la carta
-- 1. El mostrito (pollo + chaufa + papas) también lleva ensalada, como en la
--    mayoría de pollerías: se le agrega el mismo grupo «Ensalada» que tiene el
--    pollo a la brasa. El precio no cambia.
-- 2. En una base donde la carta se cargó después de 07_comensal (como la de la
--    nube), los pollos, mostritos y extras quedaron sin descripción. Solo se
--    rellenan las vacías (y la del mostrito si sigue con el texto de fábrica):
--    lo que el administrador haya escrito no se toca.
-- Se puede ejecutar varias veces sin error.
-- =============================================================================


-- 1. Grupo «Ensalada» en los mostritos (opcional, sin recargo)
INSERT INTO grupo_modificador (producto_id, nombre, obligatorio, minimo, maximo)
SELECT p.id, 'Ensalada', false, 0, 1
FROM producto p
WHERE p.nombre IN ('Mostrito 1/8', 'Mostrito 1/4')
  AND NOT EXISTS (SELECT 1 FROM grupo_modificador g WHERE g.producto_id = p.id AND g.nombre = 'Ensalada');

INSERT INTO opcion_modificador (grupo_id, nombre, recargo)
SELECT g.id, o.nombre, 0
FROM grupo_modificador g
JOIN producto p ON p.id = g.producto_id AND p.nombre IN ('Mostrito 1/8', 'Mostrito 1/4')
CROSS JOIN (VALUES ('Clásica'), ('Cocida'), ('Sin ensalada (más papas)'), ('Sin papas (más ensalada)')) AS o (nombre)
WHERE g.nombre = 'Ensalada'
  AND NOT EXISTS (SELECT 1 FROM opcion_modificador x WHERE x.grupo_id = g.id AND x.nombre = o.nombre);

-- 2. Descripciones
UPDATE producto SET descripcion = 'Con papas fritas, ensalada fresca y cremas a elección.'
WHERE (descripcion IS NULL OR descripcion = '')
  AND nombre IN ('1/8 Pollo a la brasa', '1/4 Pollo a la brasa', '1/2 Pollo a la brasa', '1 Pollo entero a la brasa');

UPDATE producto SET descripcion = 'Pollo a la brasa con arroz chaufa, papas fritas, ensalada fresca y cremas a elección.'
WHERE (descripcion IS NULL OR descripcion = '' OR descripcion = 'Pollo a la brasa con arroz chaufa y papas fritas.')
  AND nombre IN ('Mostrito 1/8', 'Mostrito 1/4');

UPDATE producto SET descripcion = 'Porción grande de papas fritas, para compartir.'
WHERE (descripcion IS NULL OR descripcion = '') AND nombre = 'Porción de papas fritas';

UPDATE producto SET descripcion = 'Ensalada fresca de la casa, para compartir.'
WHERE (descripcion IS NULL OR descripcion = '') AND nombre = 'Porción de ensalada';

UPDATE producto SET descripcion = 'Pote adicional de ají de la casa.'
WHERE (descripcion IS NULL OR descripcion = '')
  AND nombre = 'Pote de ají extra';

