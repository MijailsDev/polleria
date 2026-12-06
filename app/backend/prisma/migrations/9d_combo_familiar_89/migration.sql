-- Combo familiar a S/ 89 (pollo entero + Inca Kola 2.25 L): 20.
-- Generado por prisma/generar-migraciones.mjs: no editar a mano.

-- =============================================================================
-- 20 · Combo familiar a S/ 89
-- El pollo entero (S/ 80) ya trae papas y ensalada, y la Inca Kola de 2.25 L
-- cuesta S/ 15: por separado suman S/ 95. A S/ 99 el combo salía más caro que
-- pedirlo suelto; a S/ 89 el cliente ahorra S/ 6.
-- El combo queda como pollo entero (con sus papas y ensalada de siempre) más la
-- Inca Kola de 2.25 L: se quitan las porciones extra de papas y de ensalada.
-- Precio y descripción solo cambian si siguen como venían, para no pisar lo que
-- el administrador haya editado. Se puede ejecutar varias veces sin error.
-- =============================================================================


-- 1. Sin porciones extra: el pollo entero ya trae sus papas y su ensalada
DELETE FROM producto_componente pc
USING producto combo, producto comp
WHERE pc.producto_id = combo.id AND pc.componente_id = comp.id
  AND combo.nombre LIKE 'Combo familiar%'
  AND comp.nombre IN ('Porción de papas fritas', 'Porción de ensalada');

-- 2. Precio: S/ 99 → S/ 89 (también si algún canal tenía los S/ 99 aparte)
UPDATE producto SET precio = 89.00
WHERE nombre LIKE 'Combo familiar%' AND precio = 99.00;

UPDATE precio_canal pc SET precio = 89.00
FROM producto p
WHERE pc.producto_id = p.id AND p.nombre LIKE 'Combo familiar%' AND pc.precio = 99.00;

-- 3. Descripción
UPDATE producto SET descripcion = 'Pollo entero en 4 u 8 presas con sus papas fritas y ensalada fresca, más una Inca Kola de 2.25 L. Delivery gratis.'
WHERE nombre LIKE 'Combo familiar%'
  AND descripcion = 'Pollo entero en 4 u 8 presas, porción familiar de papas, ensalada fresca e Inca Kola de 2.25 L. Delivery gratis.';

