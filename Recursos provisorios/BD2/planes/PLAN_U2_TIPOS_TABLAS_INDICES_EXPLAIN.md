# Plan Detallado — Unidad 2: Tipos de Datos, Almacenamiento Físico, Índices y `EXPLAIN ANALYZE` (Nivel Examen Libre)

> **Separación v3.0:** La teoría completa de tipos, almacenamiento físico, árbol `B-Tree`, los 6 tipos de índices y la lectura de `EXPLAIN ANALYZE` vive en el **Video 2A** (sin apresurar nada, con variedad de ejemplos por cada concepto). El **Video 2B** aplica ese criterio universal a las variantes de parcial/quiz y recorre las **`23` capturas reales de pgAdmin 4** (`assets/raw/paso_01.png`–`paso_23.png`).

---

## PARTE A — VIDEO 2A: TEORÍA COMPLETA (Nivel Examen Libre · Sin Saltar Nada)

**Slug sugerido:** `bd2_u2_a_teoria_tipos_indices_explain`  
**Duración estimada:** `22–28 min` (modular en `12` escenas independientes)  
**Motor visual:** HyperFrames (`SVG`/`GSAP` con animación de Heap en páginas 8 KB, recorrido de Árbol `B-Tree`, carrera `Seq Scan` vs `Index Scan` en `echarts`, código `shiki` con resaltado palabra a palabra).

### Bloque 1 — Universo Completo de Tipos de Datos y Restricciones en PostgreSQL
- **Escena 2.1 — Por qué elegir bien el tipo de dato importa en disco, RAM y CPU:**
  - Explicación física: una fila ocupa bytes en páginas de 8 KB; un exceso de 6 bytes por columna en 10.000.000 de filas desperdicia ~60 MB en tabla + otro tanto en cada índice; quedarse corto rompe producción con `out of range`.
  - **Variedad de ejemplos obligatorios:**
    1. **Caso típico:** `edad` o `meses_garantia` (`0..120`) → `SMALLINT` (2 bytes, hasta `32.767`).
    2. **Caso límite / desbordamiento:** intentar guardar `id_persona = 114.086` en `SMALLINT` → **ERROR `smallint out of range`** (debe ser `INTEGER` de 4 bytes, hasta `2.147.483.647`).
    3. **Caso masivo:** logs de sensores o transacciones nacionales (`> 2.147 millones`) → `BIGINT` (8 bytes).
    4. **Caso negativo válido:** temperaturas (`-40` a `+60`) o saldos contables (en PostgreSQL todos los enteros son **con signo**: `SMALLINT` va de `-32.768` a `+32.767`).
    5. **Secuencias automáticas:** `SERIAL` / `BIGSERIAL` / `GENERATED ALWAYS AS IDENTITY` — qué pasa si hacés `ROLLBACK` tras un `INSERT` (la secuencia **no retrocede**, quedan huecos normales).
- **Escena 2.2 — Decimales Exactos (`NUMERIC`/`DECIMAL`) vs Punto Flotante (`REAL`/`DOUBLE PRECISION`) vs `MONEY`:**
  - Diferencia matemática interna: base 10 exacta (`NUMERIC(p,s)`) frente a aproximación binaria IEEE-754 (`REAL`/`DOUBLE PRECISION`).
  - **Variedad de ejemplos obligatorios:**
    1. **Caso típico exacto (dinero):** `sueldo NUMERIC(10,2)` → hasta `99.999.999,99` (8 enteros + 2 decimales, **no** 10 enteros!).
    2. **Caso borde de precisión (`p, s`):** guardar `1000000.00` en `NUMERIC(8,2)` → **ERROR `numeric field overflow`** porque `8 - 2 = 6` dígitos enteros (máximo `999.999,99`).
    3. **Caso fallo de punto flotante:** en `DOUBLE PRECISION`, `0.1 + 0.2 = 0.30000000000000004` (rompe balances contables y comparaciones `= 0.3`).
    4. **Caso donde `DOUBLE PRECISION` / `REAL` SÍ es la respuesta correcta:** mediciones científicas o físicas con tolerancia de error experimental (pregunta real del Quiz 1) donde importa velocidad y rango exponencial.
    5. **Caso `MONEY`:** por qué depende del `lc_monetary` regional y suele preferirse `NUMERIC(p,2)`.
- **Escena 2.3 — Cadenas de Texto (`CHAR(n)`, `VARCHAR(n)`, `TEXT`), Fechas, Booleanos y Tipos Especiales:**
  - **Texto (con 5 ejemplos contrastados):**
    1. **`CHAR(n)` (longitud fija):** guardar `'AB'` en `CHAR(5)` almacena `'AB   '` (rellena con espacios — desperdicia espacio y puede sorprender en concatenaciones; solo sirve para códigos de largo 100 % fijo como provincia ISO `'AR'`).
    2. **`VARCHAR(n)` (longitud variable con tope):** DNI `'30123456'` → `VARCHAR(8)` (¿por qué **NO** `INTEGER`? Porque un DNI o código postal `'00412'` pierde ceros a la izquierda, no se suma ni promedia y puede llevar guiones).
    3. **Cálculo de longitud exacta con separadores:** teléfono `"+54 381 4123456"` o `"54-381-4123456"` → `2 + 1 + 3 + 1 + 7 = 14` → `VARCHAR(14)` o margen `VARCHAR(20)`.
    4. **`TEXT`:** observaciones médicas de largo impredecible (en PostgreSQL internamente tiene el mismo rendimiento que `VARCHAR`).
    5. **Caso error:** insertar cadena de 10 letras en `VARCHAR(8)` → **ERROR `value too long for type character varying(8)`**.
  - **Fechas y Tiempo (`DATE`, `TIME`, `TIMESTAMP`, `TIMESTAMPTZ`, `INTERVAL`) + `BOOLEAN` + Tipos de Red:**
    1. `DATE` (`'2026-12-28'`) para fecha de nacimiento vs `TIMESTAMP` (`'2026-12-28 14:35:00'`) para fecha y hora de internación vs `TIMESTAMPTZ` para sistemas multi-zona horaria.
    2. `INTERVAL` (`'2 years 3 months'`, `'45 minutes'`) para duraciones y restas entre fechas (`fecha_alta - fecha_ingreso`).
    3. `BOOLEAN` (`TRUE`, `FALSE`, y el tercer estado **`NULL`** = desconocido).
    4. **Tipos de Red de la Unidad 2:** `INET` (IP de host con máscara opcional `'192.168.1.10/24'`), `CIDR` (solo red válida `'192.168.1.0/24'`, rechaza bits de host), `MACADDR` (`'08:00:2b:01:02:03'`).
- **Escena 2.4 — Restricciones (`PK`, `FK`, `NOT NULL`, `UNIQUE`, `CHECK`, `DEFAULT`) y `CREATE` vs `ALTER TABLE`:**
  - **Variedad de ejemplos obligatorios:**
    1. **Coherencia exacta de `FK`:** si `equipo.id_equipo` es `SMALLINT`, la FK en `garantia_equipo.id_equipo` debe ser `SMALLINT` (si ponés `VARCHAR` falla por incompatibilidad de tipo; si ponés `BIGINT` desperdicia y rompe simetría).
    2. **`UNIQUE` + `NULL` (trampa clásica de PostgreSQL):** por defecto, `UNIQUE` permite **múltiples `NULL`** porque `NULL != NULL` (ejemplo: dos empleados sin email registrado no chocan, pero dos con el mismo `'a@b.com'` sí fallan).
    3. **`CHECK`:** `CHECK (costo > 0)` rechaza `0` y `-50`, pero **deja pasar `NULL`** salvo que agregues `NOT NULL` (otra trampa de Examen Libre).
    4. **Normalización en 2 tablas (maestro-detalle):** `campania` (datos que no se repiten por paciente) + `vacunacion` (1 fila por aplicación con FK a `campania` y `persona`).

### Bloque 2 — Almacenamiento Físico (`Heap`), Árbol `B-Tree` y Los 6 Tipos de Índices
- **Escena 2.5 — Cómo guarda PostgreSQL una tabla en disco (`Heap` de páginas de 8 KB) y qué es un `Seq Scan`:**
  - Animación de bloques de disco de 8 KB con tuplas desordenadas (`ctid = (pagina, offset)`).
  - Por qué cuando buscás `WHERE dni = '68858698'` sin índice, el motor tiene que leer las `1.496` páginas una por una (e incluso tras encontrar una coincidencia, sigue leyendo hasta el final por si hay otra fila igual).
- **Escena 2.6 — Qué es un Índice y Cómo Funciona un Árbol `B-Tree` por Dentro (Animación Paso a Paso):**
  - Estructura física separada en disco: **Nodo Raíz → Nodos Internos → Nodos Hoja ordenados** (enlazados entre sí para recorridos de rango) con punteros físicos `ctid` hacia el Heap.
  - Por qué con `114.086` filas el árbol tiene solo **3 niveles de altura** (`O(log N)`): en 3 lecturas de página llegás directo a la fila exacta.
  - **Variedad de ejemplos de operadores en `B-Tree` (dónde SÍ funciona y dónde FALLA):**
    1. **Funciona perfecto:** `WHERE dni = '68858698'`, `WHERE fecha BETWEEN '2026-01-01' AND '2026-03-31'`, `WHERE sueldo > 500000`, `WHERE id IN (10, 20, 30)`, `ORDER BY apellido`, `WHERE apellido LIKE 'PER%'` (prefijo fijo).
    2. **FALLA (no puede usar el B-Tree estándar):** `WHERE apellido LIKE '%EZ'` (comodín al inicio), `WHERE LOWER(apellido) = 'perez'` (función envolviendo la columna indexada), `WHERE dni <> '12345678'` (negación), `WHERE id_persona = 68858698` (comparar `VARCHAR` contra entero provoca cast implícito que invalida el índice).
- **Escena 2.7 — Clasificación Estructural (Denso vs No Denso, Agrupado vs No Agrupado, `Index-Only Scan`) + Los 6 Tipos de Índices de PostgreSQL:**
  - **Denso** (una entrada por cada fila — búsqueda exacta rápida) vs **No Denso / Disperso** (una entrada por bloque/página — menos espacio, ej. `BRIN`).
  - **Agrupado (`Clustered`)** (ordena físicamente las filas en disco; máximo 1 por tabla; en PostgreSQL se aplica puntualmente con `CLUSTER` pero no se mantiene automáticamente ante nuevos `INSERT`) vs **No Agrupado** (estructura separada con punteros; puede haber varios por tabla).
  - **`Index-Only Scan`:** cuando todas las columnas pedidas en el `SELECT` ya viven dentro del índice (ni siquiera toca el Heap, solo revisa el Visibility Map).
  - **Los 6 Tipos de Índices de PostgreSQL (Clase 1) con 1 ejemplo concreto + cuándo NO usar cada uno:**
    1. **`B-Tree` (por defecto):** igualdad, rangos, ordenamiento (`dni`, `fecha`, `sueldo`). **Cuándo no:** búsqueda dentro de texto libre o arrays.
    2. **`Hash`:** **solo igualdad estricta (`=`)** sobre valores largos (URLs, hashes). **Falla en:** `<`, `>`, `BETWEEN`, `ORDER BY`.
    3. **`GiST` (Generalized Search Tree):** datos geométricos/geoespaciales (`PostGIS`), rangos solapados (`daterange`), búsqueda de vecinos cercanos.
    4. **`SP-GiST` (Space-Partitioned GiST):** datos no balanceados particionables por espacio (prefijos de teléfonos, árboles cuaternarios/quad-trees, direcciones IP).
    5. **`GIN` (Generalized Inverted Index):** valores compuestos con muchos elementos internos: **`JSONB`**, **`ARRAY`** (`tags @> ARRAY['urgente']`), búsqueda **Full-Text Search** (`tsvector`). **Costo:** más lento al escribir (`INSERT`/`UPDATE`).
    6. **`BRIN` (Block Range Index):** tablas gigantescas (decenas de millones de filas) insertadas en orden natural (ej. `logs_sensores` ordenados por `timestamp`), guarda solo `(min, max)` por rango de bloques — pesa kilobytes en vez de gigabytes. **Falla completamente** si los datos están desordenados en disco.
- **Escena 2.8 — Los 6 Escenarios de Decisión de Indexación (con Múltiples Ejemplos y Contraejemplos):**
  1. **Escenario 1 — Índice Simple (alta selectividad / cardinalidad):** `persona(dni)`. Contraste con columna de baja selectividad (`sexo` con solo 2 valores).
  2. **Escenario 2 — Rango y Ordenamiento:** `internacion(fecha_ingreso)` para `BETWEEN` y `ORDER BY fecha_ingreso DESC`.
  3. **Escenario 3 — Índice Compuesto `(col1, col2)` + Cardinalidad + Regla del Prefijo Izquierdo:**
     - Ejemplo `CREATE INDEX idx_emp_esp_cargo ON empleado(id_especialidad, id_cargo);`:
     - **Caso que SÍ lo usa:** `WHERE id_especialidad = 3 AND id_cargo = 5` y también `WHERE id_especialidad = 3`.
     - **Caso que NO lo usa (viola prefijo izquierdo):** `WHERE id_cargo = 5` solo.
     - Cómo medir cardinalidad real con `SELECT col, COUNT(*) FROM tabla GROUP BY col;`.
  4. **Escenario 4 — Índice Parcial (`WHERE`):** `CREATE INDEX idx_equipo_abbott ON equipo(nombre) WHERE marca = 'ABBOTT';` o `WHERE pagada = 'N'`.
     - **Caso que SÍ lo usa:** consulta que incluye exactamente `WHERE marca = 'ABBOTT' AND nombre = '...'`.
     - **Caso que NO lo usa:** consulta que busca `WHERE marca = 'SIEMENS'` o que omite el predicado `marca = 'ABBOTT'`.
  5. **Escenario 5 — Claves Foráneas en `JOIN`:** PostgreSQL indexa automáticamente las `PK` y `UNIQUE`, **NO** indexa automáticamente las `FK` → por qué crear índices en FKs acelera `JOIN` y evita bloqueos al borrar padres.
  6. **Escenario 6 — Cuándo NO crear un índice + Penalización de Escritura + Índices Duplicados:**
     - Tabla chica (`especialidad` con 50 filas): leer 1 página de Heap es más rápido que leer índice + Heap.
     - Tabla de escritura intensiva (cada `INSERT`/`UPDATE`/`DELETE` tiene que actualizar **todos** los índices de la tabla).
     - Tamaño excesivo en disco (índices pesando más que la propia tabla).
     - **Índices duplicados o redundantes:** si ya existe `(a, b)` y alguien crea `(a)` aparte, o dos índices idénticos sobre `(dni)` con distinto nombre → detectar con `pg_indexes` y limpiar con `DROP INDEX`.

### Bloque 3 — Cómo Usar y Leer `EXPLAIN` y `EXPLAIN ANALYZE` Línea por Línea
- **Escena 2.9 — `EXPLAIN` vs `EXPLAIN ANALYZE` vs `EXPLAIN (ANALYZE, BUFFERS)`:**
  - **Diferencia vital:** `EXPLAIN` solo muestra la **estimación** del planificador (sin ejecutar); `EXPLAIN ANALYZE` **ejecuta realmente** la sentencia y mide tiempos y filas reales.
  - **Caso peligroso (trampa de producción):** si corrés `EXPLAIN ANALYZE DELETE FROM persona;` **borrás la tabla de verdad** → siempre envolverlo en `BEGIN; EXPLAIN ANALYZE ...; ROLLBACK;`.
- **Escena 2.10 — Anatomía Completa de un Plan de Ejecución (con 4 Escenarios Comparados):**
  - Desglose línea por línea animado con `shiki`:
    - Métodos de escaneo: **`Seq Scan`** (lee todo), **`Index Scan`** (índice → puntero al Heap), **`Bitmap Index Scan` + `Bitmap Heap Scan`** (cuando coinciden muchas filas intermedias, arma un mapa de bits de páginas para leerlas ordenadas), **`Index Only Scan`** (sin tocar el Heap).
    - Métricas exactas: `cost=inicio..total` (en unidades arbitrarias de página, **no** milisegundos), `rows` (estimadas vs reales), `width` (bytes promedio por fila), `actual time=primera_fila..ultima_fila` (en `ms`), `loops` (cuántas veces se ejecutó el nodo — el tiempo real es `actual time * loops`), `Rows Removed by Filter`, `Buffers: shared hit` (en caché RAM) vs `shared read` (leído desde disco), `Planning Time` vs `Execution Time`.
  - **4 ejemplos reales comparados:**
    1. Tabla grande sin índice (`persona`, 114.086 filas): `Seq Scan`, `13.383 ms`, `1.496` buffers, `Rows Removed by Filter: 114085`.
    2. Misma consulta con `idx_persona_dni`: `Index Scan`, `0.070 ms`, `3` buffers (**191× más rápido**).
    3. Tabla chica (`especialidad`, 50 filas) con índice creado: el planificador **igualmente elige `Seq Scan`** porque estima que es más barato leer 1 sola página (explica por qué crear un índice NO obliga a PostgreSQL a usarlo).
    4. Consulta que devuelve el 60 % de la tabla: PostgreSQL descarta `Index Scan` y pasa a `Bitmap Heap Scan` o `Seq Scan`.
- **Escena 2.11 — Monitoreo de Espacio y Catálogo del DBA:**
  - Uso concreto de `pg_indexes`, `pg_size_pretty(pg_relation_size('persona'))`, `pg_size_pretty(pg_indexes_size('persona'))` y `pg_size_pretty(pg_total_relation_size('persona'))`.

---

## PARTE B — VIDEO 2B: PRÁCTICA, CRITERIOS DE EXAMEN Y pgAdmin 4 REAL

**Slug sugerido:** `bd2_u2_b_practica_examen_pgadmin`  
**Capturas reales disponibles:** `23` PNGs limpios en `01_P1_U2_Tipos_Datos_e_Indices\assets\raw\paso_01.png`–`paso_23.png` (NO se re-graban).  
**Duración estimada:** `12–16 min`
- **Acto 1:** Criterio universal aplicado a **todas las variantes 2025/2026** (garantías, teléfonos, vacunaciones, presupuestos, índices compuestos/parciales/FK/duplicados) y **trampas del Quiz 1 (P1, P13–P16)**.
- **Acto 2:** Recorrido real paso a paso en **pgAdmin 4** (`paso_01` a `paso_23`) con **`seek-safe-camera-rig`** + **recuadros finos translúcidos (`2px`) sin flechas gruesas**: inspección de tipos reales (`equipo.id_equipo smallint`, `empleado.id_empleado integer`), creación GUI de tablas y restricciones, auditoría previa `pg_indexes`, creación de índices simple/FK/parcial vía GUI, verificación posterior y demostración real `EXPLAIN ANALYZE` (`13.383 ms → 0.070 ms`).
