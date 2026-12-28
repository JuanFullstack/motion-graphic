# Parcial 1 · Unidad 2 — Tipos de Datos, Tablas e Índices

## 1. Fundamentos y Teoría Completa (Nivel Examen Libre · Sin Resúmenes)

**Puente de origen:** En la Unidad 1 diseñaste entidades, relaciones y tablas normalizadas en papel. Al implementarlas físicamente en `PostgreSQL`, el motor necesita dos decisiones críticas que determinan si tu sistema vuela o colapsa: **qué tipo de dato exacto guarda cada columna** y **qué estructuras físicas (índices) guían al planificador para leer disco en milisegundos**.

**El problema central:** Elegir mal un tipo de dato provoca errores en producción (`out of range` o pérdida de centavos) o multiplica el desperdicio de RAM y disco por cientos de miles de filas. Ignorar cómo funcionan las páginas de disco, los árboles `B-Tree`, los 6 tipos de índices y `EXPLAIN ANALYZE` convierte cualquier consulta de 100.000+ filas en un cuello de botella.

### 1.1. Universo Completo de Tipos de Datos y Restricciones (con Variedad de Ejemplos)

#### 1. Enteros con signo y secuencias automáticas (`SMALLINT`, `INTEGER`, `BIGINT`, `SERIAL`)

**Regla física:** En `PostgreSQL`, todos los enteros son **con signo** y ocupan tamaño fijo en cada fila del disco y de cada índice que los incluya. Elegir `BIGINT` (8 bytes) cuando alcanza con `SMALLINT` (2 bytes) desperdicia 6 bytes por fila y por índice; elegir un rango demasiado chico rompe la carga de datos.

**Variedad de ejemplos concretos:**
1. **Caso típico chico (`SMALLINT`, 2 bytes, `-32.768` a `+32.767`):** `meses_garantia`, `id_cargo` (420 cargos), `id_especialidad` (50 especialidades), o temperaturas negativas (`-25 °C`, aprovechando el signo).
2. **Caso límite / desbordamiento (`out of range`):** Intentar insertar `id_persona = 114.086` (como en `hospital_guia`) o `295.000` personas dentro de un `SMALLINT` lanza inmediatamente **`ERROR: smallint out of range`** → corresponde **`INTEGER`** (4 bytes, hasta `±2.147.483.647`).
3. **Caso masivo (`BIGINT`, 8 bytes, hasta `±9,22 × 10¹⁸`):** Logs de auditoría históricos o transacciones nacionales que superan los `2.147` millones de filas.
4. **Secuencias automáticas (`SERIAL` / `BIGSERIAL` / `IDENTITY`) + caso borde tras `ROLLBACK`:** Un campo `SERIAL` crea internamente una secuencia autoincremental (`nextval`). **Detalle crítico de Examen Libre:** si ejecutás un `INSERT` que toma el ID `105` y luego hacés **`ROLLBACK`**, la secuencia **NO retrocede** (el próximo `INSERT` tomará `106`, dejando un hueco normal para evitar cuellos de botella de concurrencia).

#### 2. Decimales Exactos (`NUMERIC(p, s)`) frente a Punto Flotante (`REAL` / `DOUBLE PRECISION`) y `MONEY`

**Por qué existen dos mundos decimales:** `NUMERIC(p, s)` guarda dígitos exactos en base 10 (`p` = dígitos **totales** contando enteros + decimales; `s` = dígitos decimales a la derecha de la coma). En cambio, `REAL` (4 bytes, ~6 dígitos) y `DOUBLE PRECISION` (8 bytes, ~15 dígitos) usan binario aproximado IEEE-754.

**Variedad de ejemplos concretos:**
1. **Caso típico monetario:** `sueldo NUMERIC(10, 2)` almacena exacto hasta `99.999.999,99` (`8` dígitos enteros + `2` decimales = `10` totales).
2. **Caso límite de desbordamiento (`p - s`):** Intentar guardar `1.000.000,00` en `NUMERIC(8, 2)` lanza **`ERROR: numeric field overflow`** porque `8 - 2 = 6` dígitos enteros (su techo real es `999.999,99`). Para llegar al millón exacto necesitás al menos **`NUMERIC(9, 2)`** (pregunta oficial del Quiz 1 P14).
3. **Caso falla de punto flotante en dinero:** En `DOUBLE PRECISION`, sumar `0.1 + 0.2` produce `0.30000000000000004`, rompiendo comparaciones `WHERE saldo = 0.3` y balances contables.
4. **Contraejemplo — Cuándo `DOUBLE PRECISION` SÍ es obligatorio:** Mediciones científicas, físicas o de **error experimental con 8 decimales** (Quiz 1 P14), donde la velocidad exponencial importa y existe tolerancia de redondeo.
5. **Caso `MONEY`:** Depende de la configuración regional `lc_monetary` del servidor, por lo que en sistemas portables la cátedra y la industria prefieren `NUMERIC(p, 2)`.

#### 3. Texto (`CHAR`, `VARCHAR`, `TEXT`), Fechas (`DATE`, `TIME`, `TIMESTAMP`, `INTERVAL`), `BOOLEAN` y Tipos de Red

**Variedad de ejemplos concretos en cadenas:**
1. **`CHAR(n)` (longitud fija con relleno):** Guardar `'AR'` en `CHAR(5)` almacena `'AR   '` (rellena con espacios en blanco). Solo conviene para códigos de longitud estrictamente fija (`'AR'`, `'M'`/`'F'`).
2. **`VARCHAR(n)` (longitud variable con tope):** DNI `'30123456'` → `VARCHAR(8)`. **Por qué JAMÁS `INTEGER`:** no se suma ni promedia, y un código postal o DNI con cero inicial (`'00412'`) perdería el cero si fuera entero.
3. **Cálculo exacto con separadores:** Un teléfono con formato `54-381-4123456` suma `2 + 1 + 3 + 1 + 7 = 14` caracteres → **`VARCHAR(14)`** (Quiz 1 P14).
4. **Caso error por exceso:** Insertar `'123456789'` (9 caracteres) en `VARCHAR(8)` lanza **`ERROR: value too long for type character varying(8)`**.
5. **`TEXT`:** Observaciones clínicas o contratos sin límite predecible (internamente en PostgreSQL tiene exactamente el mismo rendimiento que `VARCHAR`).

**Fechas, tiempo, lógica y direccionamiento de red (Unidad 2 completa):**
1. **`DATE`** (`'2026-12-28'`, 4 bytes) cuando solo importa el día (`fecha_nacimiento`); **`TIMESTAMP`** (8 bytes) cuando exige fecha **y hora exacta** (`fecha_proceso`, auditorías); **`TIMESTAMPTZ`** cuando operan múltiples zonas horarias; **`TIME`** solo horario; **`INTERVAL`** (`'2 years 3 months'`, `'45 minutes'`) para lapsos y restas entre fechas (`fecha_alta - fecha_ingreso`).
2. **`BOOLEAN` (1 byte):** Lógica trivaluada **`TRUE`**, **`FALSE`** y **`NULL`** (desconocido).
3. **Tipos de Red de PostgreSQL (Estructura U2):** **`INET`** almacena direcciones IPv4/IPv6 de host con máscara opcional (`'192.168.1.15/24'`); **`CIDR`** almacena solo bloques de red válidos (`'192.168.1.0/24'`, rechaza con error si ponés bits de host como `.15/24`); **`MACADDR`** almacena direcciones físicas de placa de red (`'08:00:2b:01:02:03'`).

**Tabla maestra de tipos nativos:**

| Grupo | Tipo de dato | Rango o capacidad | Tamaño | Cuándo elegirlo |
| :--- | :--- | :--- | :--- | :--- |
| **Entero** | `SMALLINT` | `-32.768` a `32.767` | 2 bytes | Contadores chicos, meses de duración, IDs de tablas catálogo (`cargo`, `especialidad`, `equipo`). |
| **Entero** | `INTEGER` | `-2.147.483.648` a `2.147.483.647` | 4 bytes | IDs de personas, empleados, pacientes o cualquier entidad que supere `32.767` registros. |
| **Entero** | `BIGINT` | Hasta `±9,22 × 10¹⁸` | 8 bytes | Volúmenes masivos de eventos o logs históricos de miles de millones de filas. |
| **Autonumérico** | `SERIAL` | `1` a `2.147.483.647` | 4 bytes | Clave primaria generada automáticamente por secuencia (sin retroceso tras `ROLLBACK`). |
| **Decimal exacto** | `NUMERIC(p, s)` | Exacto, `p` dígitos y `s` decimales | Variable | Montos, sueldos, costos y precios (`NUMERIC(9,2)` hasta `9.999.999,99`). |
| **Punto flotante** | `DOUBLE PRECISION` | ~15 dígitos decimales | 8 bytes | Errores experimentales o mediciones científicas con tolerancia (nunca dinero). |
| **Texto fijo/var** | `CHAR(n)` / `VARCHAR(n)` / `TEXT` | Fijo relleno / tope `n` / ilimitado | Variable | `VARCHAR(n)` para DNI (`8`), teléfonos con guiones (`14`), nombres; `TEXT` para observaciones. |
| **Fecha / Lapso** | `DATE` / `TIMESTAMP` / `INTERVAL` | Día / fecha+hora / duración | 4 / 8 / 16 B | `DATE` nacimientos; `TIMESTAMP` procesos y auditorías; `INTERVAL` duraciones. |
| **Lógico / Red** | `BOOLEAN` / `INET` / `CIDR` / `MACADDR` | `T/F/NULL` / IP host / red / MAC | 1 / 7–19 / 6 B | Banderas lógicas y direccionamiento de redes informáticas. |

#### 4. Restricciones de tabla y trampas ocultas con `NULL`

**Coherencia de `FK`:** Antes de crear una `FOREIGN KEY`, siempre se inspecciona `information_schema.columns` para igualar el tipo exacto de la `PK` padre (`equipo.id_equipo` es `SMALLINT`, `empleado.id_empleado` es `INTEGER`).

**Dos trampas de `NULL` que toman en Examen Libre:**
1. **`UNIQUE` permite múltiples `NULL`:** Por defecto en SQL estándar y PostgreSQL, `NULL != NULL`; por lo tanto una columna `email VARCHAR(100) UNIQUE` rechaza dos filas con `'ana@h.com'`, pero **acepta infinitas filas con `email = NULL`**.
2. **`CHECK` deja pasar `NULL`:** Una regla `CHECK (costo > 0)` rechaza `0` y `-50`, pero si alguien inserta `costo = NULL`, `NULL > 0` evalúa `UNKNOWN` y **`CHECK` lo deja pasar** salvo que agregues explícitamente **`NOT NULL`**.

---

### 1.2. Almacenamiento Físico (`Heap`), Árbol `B-Tree`, Los 6 Tipos de Índices y Escenarios

#### 1. Cómo guarda PostgreSQL una tabla en disco (`Heap` en páginas de 8 KB)

Por defecto, toda tabla en PostgreSQL se guarda en disco como un **Heap (montón desordenado)** dividido en **páginas (bloques) de 8 KB**. Cada fila ocupa una dirección física exacta llamada **`ctid = (nro_pagina, nro_slot)`** (por ejemplo `(412, 17)`). Como el Heap no tiene orden lógico por `dni` ni por `apellido`, al buscar `WHERE dni = '68858698'` sin índice el motor está obligado a ejecutar un **`Seq Scan` (Full Table Scan)**: leer las `1.496` páginas de `persona` una por una desde el principio hasta el final —e incluso si encuentra la fila en la página `10`, debe seguir hasta la página `1.496` porque sin índice `UNIQUE` no sabe si hay otro registro repetido más adelante.

#### 2. Qué es un Índice y cómo funciona un Árbol `B-Tree` por dentro

Un **índice** es una estructura física adicional y separada en disco que mantiene ordenadas las claves de una o más columnas junto con el puntero físico `ctid` hacia su fila real en el Heap. El índice por defecto en PostgreSQL es un árbol balanceado **`B-Tree`**:
- **Nodo Raíz:** contiene claves separadoras que deciden hacia qué subárbol bajar.
- **Nodos Internos (ramas):** afinan el rango dividiendo el universo en mitades sucesivas (`O(log N)`).
- **Nodos Hoja:** contienen **todas las claves ordenadas** con sus punteros `ctid` hacia el Heap, y además están **enlazados entre sí horizontalmente** para que consultas de rango (`BETWEEN`, `ORDER BY`) recorran las hojas en secuencia sin volver a subir a la raíz.
- En `persona` (`114.086` filas), el `B-Tree` tiene solo **3 niveles de altura**: en lugar de leer `1.496` páginas, el motor salta en **3 lecturas de página** directo a la fila exacta.

**Variedad de ejemplos — Dónde el `B-Tree` SÍ funciona y dónde FALLA (se ignora silenciosamente):**
1. **Funciona perfecto:** `WHERE dni = '68858698'`, `WHERE fecha BETWEEN '2026-01-01' AND '2026-03-31'`, `WHERE sueldo >= 2000000`, `WHERE id IN (10, 20, 30)`, `WHERE apellido LIKE 'PER%'` (prefijo fijo al inicio), `WHERE fecha_baja IS NULL` (PostgreSQL sí indexa `NULL`s en `B-Tree`), `ORDER BY apellido`.
2. **FALLA (obliga a `Seq Scan` aunque el índice exista):**
   - **Comodín al inicio:** `WHERE apellido LIKE '%EZ'` (el árbol está ordenado por la primera letra, no por la última).
   - **Función envolviendo la columna:** `WHERE LOWER(apellido) = 'perez'` (el índice guarda `'PEREZ'`, no el resultado de `LOWER(...)`; requeriría un índice funcional `ON persona(LOWER(apellido))`).
   - **Negación directa:** `WHERE dni <> '68858698'` (casi toda la tabla cumple).
   - **Tipo incompatible (cast implícito):** `WHERE dni = 68858698` sin comillas cuando `dni` es `VARCHAR` (convierte la columna y anula el índice).

#### 3. Clasificación estructural (Denso vs No Denso, Agrupado vs No Agrupado, `Index-Only Scan`)

- **Índice Denso:** tiene una entrada en las hojas por **cada fila** de la tabla (máxima precisión para búsquedas puntuales; es como funciona `B-Tree`).
- **Índice No Denso (Disperso):** tiene una sola entrada por **bloque o rango de bloques** de disco (ocupa una fracción mínima de espacio; ejemplo real en PostgreSQL: `BRIN`).
- **Índice Agrupado (`Clustered`) vs No Agrupado:** Un índice agrupado define el **orden físico real** de las filas en disco, por lo que **solo puede existir uno por tabla** (si se insertan IDs aleatorios fragmenta el disco). En PostgreSQL todos los índices son **no agrupados** por defecto (podés crear varios en distintas columnas), y el comando `CLUSTER` reordena físicamente el Heap una vez pero no mantiene ese orden automáticamente ante nuevos `INSERT`.
- **`Index-Only Scan`:** Si hacés `SELECT dni FROM persona WHERE dni = '68858698'` (o usás `INCLUDE`), todas las columnas pedidas ya están dentro del índice; si la página está marcada limpia en el **Visibility Map**, PostgreSQL **ni siquiera lee el Heap**.

#### 4. Mapa Completo de los 6 Tipos de Índices de PostgreSQL (Clase 1)

| Tipo de índice | Cómo funciona | Ejemplo concreto donde GANA | Cuándo FALLA o NO sirve |
| :--- | :--- | :--- | :--- |
| **`B-Tree`** **(defecto)** | Árbol balanceado ordenado con hojas enlazadas. | `WHERE dni = '...'`, `WHERE fecha BETWEEN ...`, `ORDER BY sueldo`. | Búsqueda dentro de arrays, JSONB o `LIKE '%texto%'`. |
| **`Hash`** | Función hash directa clave → cubeta (`O(1)`). | Igualdad exacta `=` en cadenas muy largas (URLs, tokens SHA-256). | **NO soporta** `<`, `<=`, `>`, `>=`, `BETWEEN`, `ORDER BY` ni índices `UNIQUE` compuestos. |
| **`GiST`** | Árbol de búsqueda generalizado para regiones/solapamiento. | Datos geoespaciales (`PostGIS`), rangos de fechas (`daterange &&`), vecinos más cercanos. | Igualdades simples sobre enteros/texto donde `B-Tree` es más rápido y compacto. |
| **`SP-GiST`** | Árbol particionado por espacio no balanceado (quad-tree / radix). | Prefijos de teléfonos, direcciones IP (`INET`), puntos 2D con distribución desigual. | Consultas relacionales estándar de rango numérico simple. |
| **`GIN`** | Índice invertido (descompone un valor compuesto en sus elementos). | `JSONB` (`@>`), `ARRAY` (`tags @> ARRAY['urgente']`), Full-Text Search (`tsvector @@ tsquery`). | Tablas con escritura intensiva (actualizar un `GIN` es mucho más costoso que un `B-Tree`). |
| **`BRIN`** | Guarda solo `(min, max)` por cada bloque de 128 páginas. | Tablas de decenas de millones de logs/sensores insertados en orden cronológico (`timestamp`). | **FALLA completamente** si las filas se insertan desordenadas o se actualizan aleatoriamente. |

#### 5. Los 6 Escenarios Universales de Indexación (con Contraejemplos)

1. **Escenario 1 — Simple de alta selectividad:** Columna con muchos valores distintos (`persona(dni)`, `empleado(cuil)`). **Contraejemplo:** indexar `sexo` solo (`2` valores) no filtra casi nada y el motor lo ignora.
2. **Escenario 2 — Rangos y ordenamiento:** `internacion(fecha_ingreso)` para `BETWEEN` y `ORDER BY fecha_ingreso DESC`.
3. **Escenario 3 — Compuesto `(col1, col2)` + Cardinalidad + Regla del Prefijo Izquierdo:** En `CREATE INDEX idx_emp_esp_cargo ON empleado(id_especialidad, id_cargo)`, se mide la cardinalidad real con `SELECT col, COUNT(*) FROM tabla GROUP BY col;` y se pone primero la columna más selectiva. **Regla del prefijo izquierdo:** este índice acelera `WHERE id_especialidad = 3 AND id_cargo = 5` **y también** `WHERE id_especialidad = 3` solo, pero **NO sirve** para `WHERE id_cargo = 5` solo.
4. **Escenario 4 — Índice Parcial (`WHERE`):** `CREATE INDEX idx_equipo_abbott ON equipo(nombre) WHERE marca = 'ABBOTT';` o `ON factura(fecha) WHERE pagada = 'N';`. Solo indexa el subconjunto caliente, ahorrando espacio y escrituras. **Contraejemplo:** si una consulta busca `WHERE marca = 'SIEMENS'` o no incluye `marca = 'ABBOTT'`, **no puede usar** ese índice parcial.
5. **Escenario 5 — Claves Foráneas (`FK`) en `JOIN`:** PostgreSQL crea índice automático en toda **`PK`** y **`UNIQUE`**, pero **NO indexa automáticamente las `FK`**. Indexar las FKs acelera `INNER JOIN` y evita escaneos completos al borrar padres.
6. **Escenario 6 — Cuándo NO crear un índice + Índices duplicados:** No indexar tablas chicas (ej. `especialidad` con `50` filas cabe en 1 página), tablas de escritura masiva (`INSERT`/`UPDATE`/`DELETE` deben actualizar cada índice existente) ni columnas ya cubiertas por la `PK` o por el prefijo izquierdo de un índice compuesto. Auditar siempre con `pg_indexes` y borrar redundancias con `DROP INDEX`.

---

### 1.3. Cómo Usar y Leer `EXPLAIN` y `EXPLAIN ANALYZE` Línea por Línea

**Diferencia crítica entre ambos comandos:**
- **`EXPLAIN SELECT ...`**: solo consulta al planificador y devuelve el **plan estimado** sin ejecutar nada.
- **`EXPLAIN ANALYZE SELECT ...`** (y **`EXPLAIN (ANALYZE, BUFFERS)`**): **ejecuta realmente** la sentencia, mide los tiempos reales en milisegundos, cuenta las filas reales descartadas y reporta cuántas páginas de 8 KB se leyeron de RAM (`shared hit`) o disco (`shared read`).
- **Trampa peligrosa en producción:** Si corrés `EXPLAIN ANALYZE DELETE FROM persona;` o `UPDATE ...`, **modifica o borra los datos de verdad**! Para probar sentencias DML con `EXPLAIN ANALYZE` siempre envolvelas en **`BEGIN; EXPLAIN ANALYZE ...; ROLLBACK;`**.

**Anatomía exacta de cada dato que muestra PostgreSQL:**
- **Nodos de acceso:** `Seq Scan` (escaneo secuencial completo), `Index Scan` (recorre el árbol y salta al Heap por `ctid`), `Bitmap Index Scan` + `Bitmap Heap Scan` (cuando coinciden muchas filas intermedias, marca páginas en un mapa de bits y las lee secuencialmente) e `Index Only Scan` (resuelve sin tocar el Heap).
- **Métricas estimadas vs reales:**
  - `cost=0.00..2922.07`: costo en unidades arbitrarias de I/O (**no** son milisegundos): primer número = costo de arranque hasta la 1.ª fila; segundo número = costo total.
  - `rows=1` y `width=84`: filas estimadas y ancho promedio de fila en bytes.
  - `actual time=0.045..0.068`: tiempo real en **milisegundos** (primera fila..última fila).
  - `loops=1`: cuántas veces se ejecutó ese nodo (el tiempo total real del nodo es `actual time × loops`).
  - `Rows Removed by Filter: 114085`: cuántas filas leyó y tuvo que tirar a la basura (síntoma inequívoco de falta de índice).
  - `Buffers: shared hit=1496`: páginas de 8 KB leídas (al crear `idx_persona_dni` baja de **`1.496` buffers** a **`3` buffers**, reduciendo el tiempo real en `hospital_guia` de **`13.383 ms` a `0.070 ms` = `191×` más rápido**).
  - `Planning Time` vs `Execution Time`: cuánto tardó el optimizador en elegir estrategia frente a cuánto tardó en correrla.

**4 escenarios reales de `EXPLAIN ANALYZE` (incluyendo cuando el motor IGNORA tu índice):**
1. **Tabla grande sin índice (`persona`, 114.086 filas):** `Seq Scan`, `13.383 ms`, `1.496` buffers, `114.085` filas descartadas.
2. **Misma consulta con `idx_persona_dni`:** `Index Scan`, `0.070 ms`, `3` buffers (**191× speedup**).
3. **Tabla chica (`especialidad`, 50 filas) CON índice creado:** PostgreSQL **ignora el índice y elige `Seq Scan`** porque leer 1 sola página de Heap cuesta menos que abrir el árbol + el Heap.
4. **Consulta poco selectiva (devuelve el 60 % de las filas):** El planificador descarta `Index Scan` y pasa automáticamente a `Bitmap Heap Scan` o `Seq Scan` para evitar saltos aleatorios caros en disco.

**Monitoreo de espacio en disco (herramientas del DBA):**
```sql
SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'persona';
SELECT pg_size_pretty(pg_relation_size('public.persona'))       AS solo_tabla,
       pg_size_pretty(pg_indexes_size('public.persona'))        AS solo_indices,
       pg_size_pretty(pg_total_relation_size('public.persona')) AS total_en_disco;
```

## 2. Criterio Reutilizable de Examen (Cómo Resolver Cualquier Variante)

### 2.1. Tabla de decodificación del enunciado

**Objetivo de la comparativa:** Traducir cada frase típica de los parciales de la cátedra a la decisión exacta de DDL (`CREATE TABLE` / `ALTER TABLE`) o de indexación (`CREATE INDEX`). **Cómo leerla:** Buscá la frase disparadora en tu enunciado y aplicá la regla de la tercera columna sin improvisar.

| Frase disparadora del enunciado | Qué significa / Regla oculta | Qué tenés que hacer o escribir |
| :--- | :--- | :--- |
| **"pk se genera automáticamente"** | La secuencia debe autoincrementar el identificador. | Declarar `SERIAL PRIMARY KEY` (o `BIGSERIAL` solo si supera 2.147 millones). |
| **"un empleado/paciente puede tener más de un ..."** | Relación **1:N**; falta la clave foránea hacia el padre. | Agregar `id_empleado` (o `id_paciente`) como `NOT NULL` + `CONSTRAINT fk_... FOREIGN KEY`. |
| **"Recuerde que siempre debe normalizar las tablas"** | Mezcla entidad maestra con detalle de eventos repetidos. | Separar en **2 tablas** (ej. `campania` + `vacunacion` con PK compuesta y 3 FKs). |
| **"Se requiere agregar ... a cada proveedor/paciente"** | No se pide tabla nueva, sino extender una existente. | Usar `ALTER TABLE ... ADD COLUMN ...` (y `ADD CONSTRAINT fk_...` si refiere a otra tabla). |
| **"a lo sumo 295.000 personas" / "más de 60.000"** | Supera el tope de `SMALLINT` (`32.767`). | Elegir `INTEGER` (jamás `SMALLINT`). |
| **"monto / sueldo / precio / costo"** | Requiere precisión decimal exacta en moneda. | Usar `NUMERIC(p, 2)` (jamás `REAL` ni `DOUBLE PRECISION`). |
| **"todos tienen X, pero no siempre tienen Y"** | Regla de obligatoriedad (`NULL` vs `NOT NULL`). | `X` lleva `NOT NULL`; `Y` permite `NULL` (omitir `NOT NULL`). |
| **"donde ... = 'valor' (único o muy selectivo)"** | Filtro puntual de alta selectividad. | Índice simple `B-Tree`: `CREATE INDEX idx_... ON tabla(col);`. |
| **"col_baja = 'N' AND col_alta = 'valor'"** | Baja selectividad combinada con columna selectiva o rango. | **Índice parcial**: `ON tabla(col_alta) WHERE col_baja = 'N';` o compuesto `(col_alta, col_baja)`. |
| **"INNER JOIN ... USING (id_x) WHERE filtro = '...'"** | PostgreSQL **no** indexa automáticamente las `FK`s. | Indexar las **FKs de los JOINs** + la columna del **`WHERE`** (no las PKs, ya indexadas). |

### 2.2. Árbol de decisión reutilizable (`Si te piden X → hacés Y`)

**Paso 0 — Antes de escribir una sola línea:** Inspeccioná las tablas involucradas en `pgAdmin` para confirmar los nombres reales y el tipo exacto de cada `PK` que vayas a referenciar.

**Si te piden crear una tabla nueva:** Asigná cada columna por rango y naturaleza (`SERIAL`, `SMALLINT`/`INTEGER`, `NUMERIC(p,2)`, `DATE`/`TIMESTAMP`, `BOOLEAN`, `VARCHAR(n)`/`TEXT`), marcá `NOT NULL` en los datos obligatorios, definí `PRIMARY KEY` y agregá una `FOREIGN KEY` por cada entidad padre que mencione el enunciado.

**Si te piden optimizar una consulta con índices:** Primero identificá si la columna del `WHERE` ya es `PK` (si es `PK`, ya tiene índice automático y **no** se vuelve a indexar). Si hay una sola columna en el `WHERE`, creá un índice simple. Si hay dos columnas en el `WHERE`, evaluá si una tiene baja selectividad (`hemisferio`, `pagada`, `estado`): si el valor es constante en la consulta, usá **índice parcial**; si puede cambiar, usá **índice compuesto** poniendo primero la columna más selectiva (mayor cantidad de valores distintos). Si la consulta tiene `INNER JOIN`, indexá las **claves foráneas** usadas en el cruce y la columna del `WHERE`.

### 2.3. Matriz de variantes 2025–2026

**Objetivo de la comparativa:** Comprobar que los parciales de BD2 repiten exactamente el mismo patrón estructural cambiando únicamente las tablas y consultas. **Cómo leerla:** Verificá en la columna **Índice clave** cómo el mismo árbol de decisión resuelve las 5 versiones.

| Examen | Ejercicio 1a (Tablas / Tipos) | Ejercicio 1b (Consultas a indexar) | Índice clave esperado |
| :--- | :--- | :--- | :--- |
| **PP 2026 (2T — Modelo)** | Crear `garantia_equipo` (FK `equipo`) y `contacto_empleado` (FK `empleado`). | `persona(dni)`, `ciudad(hemisferio, ciudad)`, `pais JOIN provincia JOIN ciudad`. | Simple `persona(dni)`, parcial/compuesto en `ciudad`, FKs `provincia(id_pais)` y `ciudad(id_provincia)` + `pais(pais)`. |
| **PP 2026 (1T)** | Crear `lote_medicamento` (`refrigerado`, `costo_unitario`) y `contacto_cliente` (FK `paciente`). | `equipo(marca)`, `pais(hemisferio, pais)`, `medicamento JOIN compra JOIN proveedor`. | Simple `equipo(marca)`, parcial/compuesto en `pais`, FKs en `compra` + `proveedor(proveedor)`. |
| **Rec PP 2026** | Sin creación de tablas (4 consultas de índices). | `factura(fecha >= ..., pagada='N')`, `obra_social(provincia, localidad)`, 2 consultas con `INNER JOIN`. | Parcial `factura(fecha) WHERE pagada='N'`, compuesto en `obra_social`, FKs en `estudio_realizado`, `estudio`, `consulta` + filtros `WHERE`. |
| **PP 2025** | Crear `familiar_empleado` y agregar `ciudad` y `provincia` a `paciente`. | `factura(pagada='N', fecha > ...)`, `obra_social(localidad, provincia)`, `medicamento JOIN compra JOIN proveedor`. | Parcial `factura(fecha) WHERE pagada='N'`, compuesto `obra_social(localidad, provincia)`, FKs + `proveedor(proveedor)`. |
| **Rec PP 2025** | Normalizar `campania` + `vacunacion` (2 tablas) y `ALTER TABLE proveedor` (`cuit`, `id_pais`). | `mantenimiento_equipo(estado <> 'reparado', fecha_ingreso)`, `factura(fecha, hora)`, `medicamento(presentacion, nombre)`. | Parcial/compuesto en `mantenimiento_equipo`, compuesto `(hora, fecha)` o `(fecha, hora)` según cardinalidad en `factura` y `medicamento`. |

### 2.4. Trampas eliminatorias de la cátedra

**Trampa 1 — Usar `INTEGER` o `BIGINT` sin mirar el rango:** Si una entidad guarda a lo sumo `36` meses o `20` cargos, usar `BIGINT` desperdicia 6 bytes por fila; por el contrario, usar `SMALLINT` cuando el enunciado dice `295.000` o `60.000` personas provoca error de desbordamiento (`out of range`).

**Trampa 2 — Guardar dinero en `REAL` o `FLOAT`:** La cátedra penaliza directamente usar coma flotante binaria para `sueldo`, `monto_cobertura`, `precio` o `costo_unitario`. La única opción exacta es `NUMERIC(p, s)`.

**Trampa 3 — Olvidar la `FK` que el enunciado deja implícita:** En `contacto_empleado`, el enunciado lista `id_contacto, nombre, telefono y relación` y recién al final aclara **"un empleado puede tener más de un contacto de emergencia"**. Si no agregás la columna `id_empleado` con `FOREIGN KEY`, perdés el punto por error de diseño relacional.

**Trampa 4 — Indexar la `PK` o ignorar las `FK`s en un `JOIN`:** `CREATE INDEX` sobre `pais(id_pais)` o `persona(id_persona)` crea un índice duplicado inútil porque la `PRIMARY KEY` ya posee su árbol `B-Tree` automático. En cambio, las **claves foráneas** (`provincia.id_pais`, `ciudad.id_provincia`) **no** tienen índice automático en PostgreSQL y deben indexarse explícitamente.

**Trampa 5 — Invertir el orden en un índice compuesto:** Poner `hemisferio` primero en `(hemisferio, ciudad)` obliga al motor a barrer la mitad de la tabla antes de filtrar por ciudad. Siempre se coloca primero la columna con **mayor selectividad** (`ciudad` antes que `hemisferio`), o directamente se excluye `hemisferio` usando un **índice parcial** `WHERE hemisferio = 'Norte'`.

## 3. Conexión con los Quizzes Oficiales 2026

**Fuente oficial:** `Quiz 1 (Índice y tipos de datos - usuarios y permisos - transacciones) - 1er turno` (`Quiz 1Parcial.pdf`). Las **Preguntas 1, 13, 14, 15 y 16** evalúan exactamente las mismas reglas que se aplican en el Ejercicio 1 del parcial.

| Pregunta | Qué evalúa el Quiz 2026 | Respuesta correcta oficial | Por qué descarta a las demás y cómo impacta en el parcial |
| :--- | :--- | :--- | :--- |
| **P1** | Índice para `SELECT apellido, nombre FROM empleado WHERE cuil = '20-40999999-9'` | `CREATE INDEX idx_empleado ON empleado (cuil);` | Se indexa la columna del **`WHERE`**, **no** las columnas del `SELECT` (`apellido, nombre`) ni la `PK` (`id_emp`). |
| **P13** | Índices para `SELECT e.id_emp, e.apellido, e.nombre FROM empleado e INNER JOIN sector s USING(id_sector) WHERE sector = 'ventas'` | `empleado (id_cargo)` en clave Moodle* y `sector (sector)` | **Atención:** El filtro del `WHERE` va sobre `sector(sector)` (no sobre `id_sector`, que ya es PK). En la corrección automática del Quiz figuró `id_cargo` por errata de carga de la cátedra al referenciar `empleado`: en un parcial real la columna correcta de cruce del `JOIN` es la FK **`id_sector`**. |
| **P14** | Elección exacta de 5 tipos de datos por caso de negocio | `id_persona` (≤ 295.000) → `integer`; `fecha_proc` (con hora) → `timestamp`; `error` (cifra chica, 8 dec.) → `double precision`; `sueldo` (máx. 1 millón) → `numeric(9,2)`; `teléfono` (`2+3+7` con 2 guiones) → `character varying(14)` | Descarta `smallint` (no llega a 295.000), `date` (pierde hora), `numeric(8,2)` (no llega a 1.000.000,00 porque necesita 7 enteros + 2 decimales = 9) y `varchar(15)` (sobra 1 carácter respecto a `2+1+3+1+7 = 14`). |
| **P15** | `CREATE TABLE empleado` con nulabilidad según reglas de negocio (60.000+ empleados, todos tienen sector, función opcional) | `id_empleado integer not null`, `nombre/apellido varchar(100) not null`, `dni varchar(8) not null`, `id_funcion smallint` (acepta NULL), `id_sector smallint not null`, `sueldo numeric(9,2) not null` | Traduce **"no siempre tienen asignada una función"** a omitir `NOT NULL`, y **"todos tienen asignado un sector"** a exigir `NOT NULL`. `dni` va como `varchar(8)`. |
| **P16** | Criterios teóricos para elegir tipos de datos | Rendimiento (velocidad/almacenamiento), Naturaleza de los Datos (entero vs texto), Precisión y Escala (decimales exactos), Longitud y Tamaño (ajustar largo de texto) | Confirma la misma tabla teórica de la Clase 1: no confundir **"Longitud Variable"** (un tipo) con el criterio **"Longitud y Tamaño"**. |

## 4. Resolución del Ejercicio Modelo de Parcial

### [Primer Parcial 2026 — 2do Turno] — Ejercicio N° 1: Índices y Tipos de Datos

> [!example] **Enunciado**
> **EJERCICIO N° 1: Índices y Tipo de datos**
>
> **a)** Crear las tablas y definir el tipo de dato de cada uno de los campos.
>
> **1.** Se desea incorporar un módulo de Garantía de Equipos Médicos. Cree la tabla `garantia_equipo` definiendo el tipo de dato más preciso para cada campo:
> - `id_garantia` (pk se genera automáticamente)
> - `id_equipo`
> - `fecha_inicio`
> - `meses_duracion` (cantidad de meses que dura la garantía)
> - `monto_cobertura` (monto a pagar por la garantía)
> - `internacional` (indica si el esquipo es internacional)
> - `tel_soporte`
> - `terminos_condiciones` (resumen del contrato de los términos y condiciones de la garantía)
>
> **2.** Se requiere agregar la información de contacto de emergencia para los empleados. Agregue a la tabla `contacto_empleado` con los siguientes campos: `id_contacto`, `nombre`, `telefono` y `relación`. Recuerde que un empleado puede tener más de un contacto de emergencia.
>
> **b)** Cree los índices necesarios para optimizar las siguientes consultas (considere que todas las tablas tienen la cantidad de registros suficientes para hacer que la creación de índices sea necesaria).
>
> **1.** `select apellido, nombre from persona where dni = '20200101'`
> **2.** `select ciudad from ciudad where hemisferio = 'Norte' and ciudad = 'Brasilia'`
> **3.** `select c.ciudad, pr.provincia from pais p inner join provincia pr using (id_pais) inner join ciudad c using (id_provincia) where p.pais = 'Alemania'`

#### Resumen de pasos y dependencias

**Pedido** : `garantia_equipo` , `contacto_empleado` , `idx_persona_dni` , `idx_ciudad_norte` , `idx_prov_pais` , `idx_ciudad_prov` , `idx_pais_nombre`

 1 - **Datos Explícitos** : $\textcolor{#2563eb}{\text{columnas pedidas}}$ , $\textcolor{#2563eb}{\text{filtros WHERE}}$ , $\textcolor{#2563eb}{\text{claves de JOIN}}$

 2 - **Datos Implícitos** : $\textcolor{#0ea5e9}{\text{equipo.id\_equipo: smallint}}$ , $\textcolor{#0ea5e9}{\text{empleado.id\_empleado: integer}}$ , $\textcolor{#0ea5e9}{\text{FK en contacto\_empleado}}$

 3 - $\textcolor{#dc2626}{\text{garantia\_equipo}} \leftarrow \text{FK}(\textcolor{#16a34a}{\text{public.equipo}})$ **( x 1 , 2 )**

 4 - $\textcolor{#dc2626}{\text{contacto\_empleado}} \leftarrow \text{FK}(\textcolor{#16a34a}{\text{public.empleado}})$ **( x 1 , 2 )**

 5 - $\textcolor{#dc2626}{\text{CREATE INDEX}} \leftarrow \text{WHERE / FK sin índice previo}$ **( x 1 , 2 )**

> [!warning] **Diferencia verificada con el esquema real de `hospital_guia` (PostgreSQL 18)**
> Al inspeccionar `information_schema.columns` en `hospital_guia` (`29` tablas iniciales en `public`), se comprobaron tres hechos clave:
> 1. **`equipo.id_equipo` es `smallint NOT NULL`** (y no `integer`, aunque algunos SQL de alumnos usaron `integer` por descuido). La FK correcta en `garantia_equipo` es `smallint NOT NULL`.
> 2. **`empleado.id_empleado` es `integer NOT NULL`** (y `persona` tiene **114.086 filas** reales con `dni character varying(8)` y sin índice secundario previo; solo existe `PK2_1` sobre `id_persona`).
> 3. **Las tablas `ciudad`, `pais` y `provincia` NO existen en el dump `hospital_guia` de 2026.** Por eso, el código de los incisos `b.2` y `b.3` se documenta exactamente como pide el parcial, pero en la demostración viva sobre `hospital_guia` se ejecutan y comprueban índices **100 % reales** (`idx_persona_dni`, `idx_empleado_especialidad`, `idx_empleado_cargo` y el parcial `idx_equipo_abbott`).

#### Resolución SQL Paso a Paso

##### Inciso a.1 — Tabla `garantia_equipo`

*Alineando `id_equipo` al tipo real `smallint` de `public.equipo`, usando `SERIAL` para la clave autogenerada y `NUMERIC(12, 2)` para preservar centavos exactos en moneda:*

```sql
CREATE TABLE public.garantia_equipo (
    id_garantia serial NOT NULL,
    id_equipo smallint NOT NULL,
    fecha_inicio date NOT NULL,
    meses_duracion smallint NOT NULL,
    monto_cobertura numeric(12, 2) NOT NULL,
    internacional boolean,
    tel_soporte character varying(20),
    terminos_condiciones text,
    PRIMARY KEY (id_garantia),
    CONSTRAINT fk_equipo_garantia FOREIGN KEY (id_equipo)
        REFERENCES public.equipo (id_equipo) MATCH SIMPLE
        ON UPDATE NO ACTION
        ON DELETE NO ACTION
        NOT VALID
);
```

##### Inciso a.2 — Tabla `contacto_empleado`

*Dado que un empleado puede tener múltiples contactos de emergencia, incorporamos explícitamente la clave foránea `id_empleado` (`integer NOT NULL`, igual que `public.empleado.id_empleado`):*

```sql
CREATE TABLE public.contacto_empleado (
    id_contacto serial NOT NULL,
    id_empleado integer NOT NULL,
    nombre character varying(50) NOT NULL,
    telefono character varying(20),
    relacion character varying(30) NOT NULL,
    PRIMARY KEY (id_contacto),
    CONSTRAINT fk_empleado_contacto FOREIGN KEY (id_empleado)
        REFERENCES public.empleado (id_empleado) MATCH SIMPLE
        ON UPDATE NO ACTION
        ON DELETE NO ACTION
        NOT VALID
);
```

##### Inciso b — Índices para las 3 consultas del parcial

*Aplicando el árbol de decisión de alta selectividad, predicado parcial para columnas con pocos valores y cobertura de FKs en `JOIN`:*

```sql
-- b.1) Igualdad de alta selectividad sobre dni (no existe índice previo en persona.dni)
CREATE INDEX idx_persona_dni ON public.persona (dni);

-- b.2) Dos alternativas válidas y defendibles para hemisferio = 'Norte' AND ciudad = 'Brasilia':
-- Opción recomendada (índice parcial: evita inflar el índice con baja selectividad de hemisferio)
CREATE INDEX idx_ciudad_norte ON public.ciudad (ciudad)
WHERE hemisferio = 'Norte';

-- Alternativa compuesta (si el hemisferio cambia entre consultas, primero la más selectiva)
CREATE INDEX idx_ciudad_nombre_hem ON public.ciudad (ciudad, hemisferio);

-- b.3) JOIN de 3 tablas: indexar las FKs (no las PKs ya indexadas) + filtro WHERE
CREATE INDEX idx_prov_pais ON public.provincia (id_pais);
CREATE INDEX idx_ciudad_prov ON public.ciudad (id_provincia);
CREATE INDEX idx_pais_nombre ON public.pais (pais);
```

##### Índices reales ejecutados en `hospital_guia` (demostración verificable)

*Para demostrar creación y ganancia real de velocidad con `EXPLAIN ANALYZE` sobre las tablas que sí existen en `hospital_guia` (PostgreSQL 18):*

```sql
CREATE INDEX idx_persona_dni ON public.persona (dni);
CREATE INDEX idx_empleado_especialidad ON public.empleado (id_especialidad);
CREATE INDEX idx_empleado_cargo ON public.empleado (id_cargo);
CREATE INDEX idx_equipo_abbott ON public.equipo (nombre) WHERE marca = 'ABBOTT';
```

## 5. Paso a Paso Real en pgAdmin 4 (Capturas Atómicas)

En la práctica de parcial conviene usar el **asistente gráfico de pgAdmin 4** para crear tablas (asegura tipos, `NOT NULL`, `PK` y `FK` con `SQL` autogenerado sin errores de sintaxis) y pasar al **Query Tool** para crear índices y ejecutar `EXPLAIN ANALYZE`, donde se necesitan predicados `WHERE` y lectura del plan de ejecución.

#### Paso 01 — Ubicar el esquema `public` en `hospital_guia`

Expandir **`Servers → PostgreSQL 18 → Databases → hospital_guia → Schemas (1) → public → Tables (29)`**. En la captura: `1` señala la base aislada **`hospital_guia`** (nunca `hospital`), `2` el esquema **`public`** y `3` el nodo **`Tables (29)`**.

![Paso 01 — Explorador en hospital_guia](./assets/raw/paso_01.png)

#### Paso 02 — Abrir el asistente de creación de tabla

Hacer clic derecho sobre **`Tables (29)`**, posicionar el puntero en **`Create`** (`1`) y hacer clic en **`Table...`** (`2`).

![Paso 02 — Menú Create Table](./assets/raw/paso_02.png)

#### Paso 03 — Pestaña `General` de `garantia_equipo`

En el modal **`Create - Table`**, verificar la pestaña **`General`** (`1`), escribir **`garantia_equipo`** en `Name` (`2`) y confirmar que `Schema` sea **`public`** (`3`).

![Paso 03 — Pestaña General](./assets/raw/paso_03.png)

#### Paso 04 — Carga de las 8 columnas y tipos exactos

Cambiar a la pestaña **`Columns`** (`1`) y pulsar el botón **`+`** (`2`) para cada campo. Cargar `id_garantia` como **`serial`**, `Not NULL = Yes` y `Primary key = Yes` (`3`); `id_equipo` como **`smallint`** `Not NULL`; `fecha_inicio` como **`date`** `Not NULL`; `meses_duracion` como **`smallint`** `Not NULL`; `monto_cobertura` como **`numeric`** con `Precision = 12` y `Scale = 2` (`4`); `internacional` como **`boolean`**; `tel_soporte` como **`character varying(20)`** y `terminos_condiciones` como **`text`**.

![Paso 04 — Pestaña Columns completa](./assets/raw/paso_04.png)

#### Paso 05 — Agregar la fila de Clave Foránea (`Foreign Key`)

Ir a la pestaña **`Constraints`** (`1`), seleccionar la subpestaña **`Foreign Key`** (`2`), pulsar **`+`** (`3`) y luego hacer clic en el **ícono del lápiz** (`4`) para abrir la configuración detallada de la restricción.

![Paso 05 — Agregar Foreign Key](./assets/raw/paso_05.png)

#### Paso 06 — Nombrar la restricción `fk_equipo_garantia`

Dentro de la subpestaña **`General`** de la FK (`1`), escribir **`fk_equipo_garantia`** en el campo `Name` (`2`).

![Paso 06 — Nombre de la FK](./assets/raw/paso_06.png)

#### Paso 07 — Vincular columna local con `public.equipo(id_equipo)`

En la subpestaña **`Columns`** de la FK (`1`), elegir `Local column = id_equipo`, `References = public.equipo`, `Referencing = id_equipo` y presionar **`Add`** (`2`). Verificar que la fila de mapeo aparezca agregada abajo (`3`).

![Paso 07 — Mapeo de la FK](./assets/raw/paso_07.png)

#### Paso 08 — Revisar la pestaña `SQL` antes de guardar

Cambiar a la pestaña **`SQL`** del modal (`1`) para auditar el DDL generado por pgAdmin —incluyendo `PRIMARY KEY (id_garantia)` y `CONSTRAINT fk_equipo_garantia` (`2`)— antes de presionar **`Save`** (`3`).

![Paso 08 — Revisión SQL y guardado](./assets/raw/paso_08.png)

#### Paso 09 — Confirmar `garantia_equipo` en el árbol de objetos

Tras guardar, refrescar `Tables` y confirmar que el contador pasó a **`Tables (30)`** (`1`) y que **`garantia_equipo`** aparece listada en orden alfabético (`2`).

![Paso 09 — Tabla garantia_equipo guardada](./assets/raw/paso_09.png)

#### Paso 10 — Crear `contacto_empleado` y revisar su `SQL`

Repetir el mismo flujo para `contacto_empleado` (`id_contacto serial PK`, `id_empleado integer NOT NULL`, `nombre varchar(50) NOT NULL`, `telefono varchar(20)`, `relacion varchar(30) NOT NULL` y `fk_empleado_contacto` hacia `public.empleado(id_empleado)`). Inspeccionar la pestaña **`SQL`** (`1`), validar la **`CONSTRAINT fk_empleado_contacto`** (`2`) y hacer clic en **`Save`** (`3`).

![Paso 10 — SQL de contacto_empleado](./assets/raw/paso_10.png)

#### Paso 11 — Comprobar qué índices existen **ANTES** de crear ninguno (`pg_indexes`)

En el **Query Tool** conectado a `hospital_guia`, ejecutar `SELECT tablename, indexname, indexdef FROM pg_indexes WHERE schemaname = 'public' AND tablename IN ('persona', 'empleado', 'equipo') ORDER BY tablename, indexname;` (`1`). En **`Data Output`** aparecen **6 índices previos**: `persona` solo tiene `PK2_1` y `equipo` solo `PK1_1_1_1_1` (`3`), pero **`empleado` ya tiene `Ref32` (`id_especialidad`), `Ref3887` (`id_cargo`) y `Ref48` (`id_empleado`)** (`2`), demostrando en vivo por qué siempre se consulta `pg_indexes` antes de crear índices duplicados.

![Paso 11 — Índices existentes antes de crear](./assets/raw/paso_11.png)

#### Paso 12 — Medir el plan **ANTES** del índice (`EXPLAIN ANALYZE`)

Ejecutar `EXPLAIN ANALYZE SELECT apellido, nombre FROM persona WHERE dni = '20200101';` (`1`). En **`Data Output`** se observa que PostgreSQL realiza un **`Seq Scan on persona`** descartando las **114.086 filas** (`2`) con un tiempo total de **`13.383 ms`** (`3`).

![Paso 12 — EXPLAIN ANALYZE antes del índice](./assets/raw/paso_12.png)

#### Paso 13 — Abrir el asistente gráfico `Create - Index` sobre `persona`

En el Object Explorer, hacer clic derecho sobre **`persona → Indexes`**, posicionar el cursor en **`Create`** (`1`) y hacer clic en **`Index...`** (`2`).

![Paso 13 — Menú Create Index en persona](./assets/raw/paso_13.png)

#### Paso 14 — Pestaña `General` de `idx_persona_dni`

En la pestaña **`General`** (`1`), escribir **`idx_persona_dni`** en `Name` (`2`).

![Paso 14 — Pestaña General del índice](./assets/raw/paso_14.png)

#### Paso 15 — Pestaña `Definition` (`Access Method: btree`)

Cambiar a **`Definition`** (`1`) y confirmar que `Access Method` sea **`btree`** (`2`), el árbol balanceado óptimo para búsquedas por igualdad y rangos.

![Paso 15 — Pestaña Definition btree](./assets/raw/paso_15.png)

#### Paso 16 — Pestaña `Columns` (agregar columna `dni`)

Cambiar a **`Columns`** (`1`), seleccionar **`dni`** y verificar que la fila aparezca agregada abajo (`2`) con orden `ASC` por defecto.

![Paso 16 — Pestaña Columns del índice](./assets/raw/paso_16.png)

#### Paso 17 — Pestaña `SQL` y guardado de `idx_persona_dni`

Abrir la pestaña **`SQL`** (`1`), verificar `CREATE INDEX idx_persona_dni ON public.persona USING btree (dni) WITH (deduplicate_items=True);` (`2`) y hacer clic en **`Save`** (`3`).

![Paso 17 — SQL generado de idx_persona_dni](./assets/raw/paso_17.png)

#### Paso 18 — Confirmar `idx_persona_dni` en el Object Explorer

Expandir **`persona`** (`1`) → **`Indexes (1)`** (`2`) en el panel izquierdo y comprobar que **`idx_persona_dni`** (`3`) quedó registrado físicamente (la clave primaria `PK2_1` se muestra aparte bajo `Constraints`).

![Paso 18 — Índice visible en persona](./assets/raw/paso_18.png)

#### Paso 19 — Medir el plan **DESPUÉS** del índice (`EXPLAIN ANALYZE`)

Volver a ejecutar exactamente la misma consulta `EXPLAIN ANALYZE` (`1`). Ahora el plan cambia a **`Index Scan using idx_persona_dni on persona`** (`2`) y el tiempo de ejecución cae a **`0.070 ms`** (`3`), una mejora real de **191×** sobre las 114.086 filas.

![Paso 19 — EXPLAIN ANALYZE después del índice](./assets/raw/paso_19.png)

#### Paso 20 — Índice parcial desde la interfaz (`idx_equipo_abbott`)

Repetir **`equipo → Indexes → Create → Index...`**: nombrar `idx_equipo_abbott`, agregar la columna `nombre` y cargar `marca = 'ABBOTT'` en `Definition → Constraint`. En la pestaña **`SQL`** (`1`), comprobar la cláusula **`WHERE marca = 'ABBOTT';`** (`2`) y hacer clic en **`Save`** (`3`).

![Paso 20 — Índice parcial en equipo](./assets/raw/paso_20.png)

#### Paso 21 — Índices de `FK` por Query Tool (ejemplo sin líneas cortadas)

En **Query Tool**, ejecutar `CREATE INDEX idx_empleado_especialidad ON public.empleado (id_especialidad);` y `CREATE INDEX idx_empleado_cargo ON public.empleado (id_cargo);` (`1`) pulsando **`Execute / F5`** (`2`). En **`Messages`** aparece **`Query returned successfully in 54 msec.`** (`3`). **Nota pedagógica:** como vimos en el **Paso 11**, en este dump `empleado` ya traía índices automáticos (`Ref32` y `Ref3887`) sobre esas mismas columnas; en un parcial real hay que consultar `pg_indexes` antes para no duplicar mantenimiento.

![Paso 21 — Creación de índices FK en Query Tool](./assets/raw/paso_21.png)

#### Paso 22 — Verificación final completa de índices (`pg_indexes`)

Ejecutar nuevamente la consulta sobre **`pg_indexes`** (`1`). **`Data Output`** confirma las **10 filas reales**: los 6 índices originales más los 4 nuevos (`idx_equipo_abbott` parcial en **`2`**, `idx_persona_dni` en **`3`**, `idx_empleado_cargo` e `idx_empleado_especialidad`).

![Paso 22 — Verificación final pg_indexes](./assets/raw/paso_22.png)

#### Paso 23 — Verificación final de tablas creadas (`information_schema.columns`)

Ejecutar `SELECT table_name, column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema = 'public' AND table_name IN ('garantia_equipo', 'contacto_empleado') ORDER BY table_name, ordinal_position;` (`1`). **`Data Output`** muestra las **13 columnas reales** con sus tipos exactos (`equipo` → `smallint`, `empleado` → `integer`, `monto_cobertura` → `numeric`) y nulabilidad (`2`).

![Paso 23 — Verificación final de columnas](./assets/raw/paso_23.png)

## 6. Cómo Comprobar que Está Bien (Verificación Real en pgAdmin)

### 6.1. Consultas de verificación sobre `hospital_guia`

Ejecutá este bloque en **Query Tool** para confirmar columnas, tipos reales, restricciones y todos los índices creados:

```sql
-- 1. Verificar columnas y tipos reales de las 2 tablas nuevas (ver Paso 23)
SELECT table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('garantia_equipo', 'contacto_empleado')
ORDER BY table_name, ordinal_position;

-- 2. Verificar TODOS los índices ANTES y DESPUÉS (ver Pasos 11 y 22)
SELECT tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN ('persona', 'empleado', 'equipo')
ORDER BY tablename, indexname;
```

### 6.2. Comparativa real verificada (`EXPLAIN ANALYZE` sobre 114.086 filas)

| Métrica | Antes (`paso_12.png`) | Después (`paso_19.png`) | Impacto real |
| :--- | :--- | :--- | :--- |
| **Nodo del plan** | `Seq Scan on persona` | `Index Scan using idx_persona_dni on persona` | Evita barrer toda la tabla |
| **Costo estimado** | `0.00..2922.07` | `0.42..8.44` | **346× menor** |
| **Filas descartadas** | `114086` (`Rows Removed by Filter`) | `0` (`Index Searches: 1`) | Salto directo en el árbol B-Tree |
| **Páginas leídas (`Buffers`)** | `shared hit=1496` | `shared read=3` | **~499× menos bloques** |
| **`Execution Time`** | **`13.383 ms`** | **`0.070 ms`** | **191× más rápido** |

**Salida literal obtenida ANTES del índice:**

```text
Seq Scan on persona  (cost=0.00..2922.07 rows=1 width=21) (actual time=13.363..13.363 rows=0.00 loops=1)
  Filter: ((dni)::text = '20200101'::text)
  Rows Removed by Filter: 114086
  Buffers: shared hit=1496
Planning:
  Buffers: shared hit=11 read=2
Planning Time: 1.814 ms
Execution Time: 13.383 ms
```

**Salida literal obtenida DESPUÉS del índice:**

```text
Index Scan using idx_persona_dni on persona  (cost=0.42..8.44 rows=1 width=21) (actual time=0.055..0.055 rows=0.00 loops=1)
  Index Cond: ((dni)::text = '20200101'::text)
  Index Searches: 1
  Buffers: shared read=3
Planning:
  Buffers: shared hit=16 read=1 dirtied=1
Planning Time: 1.492 ms
Execution Time: 0.070 ms
```

## 7. Ficha de Producción para `MOTION GRAPHY`

| Parámetro | Valor |
| :--- | :--- |
| **Slug sugerido** | `bd2-p1-u2-tipos-datos-e-indices` |
| **Resolución y FPS** | `1280×720` @ `24 fps` (capturas limpias `assets/raw/` en `1024×640` reales de pgAdmin 4 (resaltado discreto `2px` + `seek-safe-camera-rig` en HyperFrames; PROHIBIDO flechas gruesas)) |
| **Voz recomendada** | `Charon` (estilo didáctico claro, español neutro latinoamericano) |
| **Duración objetivo** | `5:30 – 6:30 min` |
| **Total de capturas reales** | `23` PNGs (`./assets/raw/paso_01.png`–`paso_23.png` y `./assets/raw/paso_01.png`–`paso_23.png`) |

### Mapa de escenas sugerido para HyperFrames

1. **Escena 1 — Fundamentos (`0:00–0:45`):** Problema de elegir mal un tipo (`INTEGER` vs `SMALLINT`, `NUMERIC` vs `FLOAT`, `VARCHAR` vs `CHAR`) y analogía del libro con índice vs escaneo secuencial.
2. **Escena 2 — Criterio Reutilizable y Trampas (`0:45–1:30`):** Tabla disparadora (`Si dice X → hacés Y`), diferencia entre índice simple, compuesto y parcial, y las 5 trampas eliminatorias.
3. **Escena 3 — Quiz 1 2026 (`1:30–2:00`):** Claves rápidas de P1, P13 (con aviso de la errata `id_cargo` vs `id_sector`), P14 (`295.000` → `integer`, `varchar(14)`), P15 y P16.
4. **Escena 4 — pgAdmin: Crear tablas y FKs (`2:00–3:45`):** Secuencia `paso_01` a `paso_10` mostrando `garantia_equipo` (`smallint` FK) y `contacto_empleado` (`integer` FK).
5. **Escena 5 — pgAdmin: Índices paso a paso y `EXPLAIN ANALYZE` (`3:45–5:45`):** Secuencia `paso_11` a `paso_21` (`pg_indexes` previo, `Seq Scan` `13.383 ms`, creación gráfica `General`→`Definition`→`Columns`→`SQL`, `Index Scan` `0.070 ms`, índice parcial `idx_equipo_abbott` y FKs en `empleado`).
6. **Escena 6 — Cierre y Verificación (`5:45–6:20`):** Secuencia `paso_22` y `paso_23` (`pg_indexes` final con 10 filas + `information_schema.columns` con 13 columnas reales).

### Glosario fonético para el archivo `.tts`

| Término en pantalla | Lectura fonética recomendada |
| :--- | :--- |
| `SQL` | `ese cu ele` |
| `DDL` | `de de ele` |
| `PK` | `clave primaria` |
| `FK` | `clave foránea` |
| `NOT NULL` | `no nulo` |
| `VARCHAR(20)` | `varchar de veinte` |
| `NUMERIC(12,2)` | `numeric doce coma dos` |
| `SMALLINT` | `smol int` |
| `BIGINT` | `big int` |
| `B-Tree` | `árbol be` |
| `Seq Scan` | `escaneo secuencial` |
| `Index Scan` | `escaneo por índice` |
| `EXPLAIN ANALYZE` | `explain analais` |
| `JOIN` | `yoin` |
| `ms` | `milisegundos` |
