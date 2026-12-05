-- Gaseosas por marca y refrescos por vaso o jarra: 11_bebidas.
-- Generado por prisma/generar-migraciones.mjs: no editar a mano.

-- =============================================================================
-- 11 · Bebidas: gaseosas por marca y refrescos por vaso o jarra
-- «Bebidas» pasa a llamarse «Gaseosas» y se agrega la categoría «Refrescos».
-- Cada gaseosa se ofrece como Inca Kola y Coca-Cola (la mayoría en vidrio).
-- Las gaseosas genéricas anteriores se desactivan (no se borran: los pedidos
-- antiguos las referencian) y los combos pasan a usar Inca Kola 1.5 L como
-- componente; el combo sigue preguntando el sabor de la gaseosa.
-- Se puede ejecutar varias veces sin error.
-- =============================================================================


-- Categorías
UPDATE categoria SET nombre = 'Gaseosas'
WHERE nombre = 'Bebidas'
  AND NOT EXISTS (SELECT 1 FROM categoria WHERE nombre = 'Gaseosas');

INSERT INTO categoria (nombre, orden)
SELECT 'Gaseosas', 4 WHERE NOT EXISTS (SELECT 1 FROM categoria WHERE nombre = 'Gaseosas');

INSERT INTO categoria (nombre, orden)
SELECT 'Refrescos', 5 WHERE NOT EXISTS (SELECT 1 FROM categoria WHERE nombre = 'Refrescos');

-- Productos nuevos (las bebidas las despacha la caja)
INSERT INTO producto (categoria_id, nombre, descripcion, precio, fraccion_pollo, destino_impresion)
SELECT c.id, x.nombre, x.descripcion, x.precio, 0, 'CAJA'
FROM (VALUES
  ('Gaseosas',  'Inca Kola 300 ml · vidrio',   'Botella personal de vidrio, bien helada.',              4.00),
  ('Gaseosas',  'Coca-Cola 300 ml · vidrio',   'Botella personal de vidrio, bien helada.',              4.00),
  ('Gaseosas',  'Inca Kola 625 ml · vidrio',   'Botella de vidrio para compartir entre dos.',           6.00),
  ('Gaseosas',  'Coca-Cola 625 ml · vidrio',   'Botella de vidrio para compartir entre dos.',           6.00),
  ('Gaseosas',  'Inca Kola 1 L · vidrio',      'Botella retornable de vidrio, ideal para la mesa.',     9.00),
  ('Gaseosas',  'Coca-Cola 1 L · vidrio',      'Botella retornable de vidrio, ideal para la mesa.',     9.00),
  ('Gaseosas',  'Inca Kola 1.5 L',             'Botella familiar.',                                    12.00),
  ('Gaseosas',  'Coca-Cola 1.5 L',             'Botella familiar.',                                    12.00),
  ('Gaseosas',  'Inca Kola 2.25 L',            'Botella familiar grande.',                             15.00),
  ('Gaseosas',  'Coca-Cola 2.25 L',            'Botella familiar grande.',                             15.00),
  ('Refrescos', 'Vaso de chicha morada',       'Preparada en casa con maíz morado, piña y canela.',     4.00),
  ('Refrescos', 'Vaso de limonada',            'Limonada fresca hecha al momento.',                     4.00),
  ('Refrescos', 'Jarra de limonada 1 L',       'Limonada fresca hecha al momento.',                    12.00),
  ('Refrescos', 'Vaso de maracuyá',            'Refresco natural de maracuyá.',                         4.50),
  ('Refrescos', 'Jarra de maracuyá 1 L',       'Refresco natural de maracuyá.',                        13.00)
) AS x (categoria, nombre, descripcion, precio)
JOIN categoria c ON c.nombre = x.categoria
WHERE NOT EXISTS (SELECT 1 FROM producto p WHERE p.nombre = x.nombre);

-- La jarra de chicha pasa a Refrescos
UPDATE producto SET categoria_id = (SELECT id FROM categoria WHERE nombre = 'Refrescos')
WHERE nombre = 'Jarra de chicha morada 1 L';

-- Los combos usan Inca Kola 1.5 L en lugar de la gaseosa genérica
UPDATE producto_componente pc
SET componente_id = (SELECT id FROM producto WHERE nombre = 'Inca Kola 1.5 L')
WHERE pc.componente_id = (SELECT id FROM producto WHERE nombre = 'Gaseosa 1.5 L')
  AND NOT EXISTS (
    SELECT 1 FROM producto_componente x
    WHERE x.producto_id = pc.producto_id
      AND x.componente_id = (SELECT id FROM producto WHERE nombre = 'Inca Kola 1.5 L'));

-- Las gaseosas genéricas salen de la carta (se conservan para el historial)
UPDATE producto SET activo = false
WHERE nombre IN ('Gaseosa personal 500 ml', 'Gaseosa 1.5 L');

