# Plan Detallado — Unidad 5: Modelo Objeto-Relacional, UDTs, Herencia y Particionamiento (Nivel Examen Libre)

> **Por qué es crítica en Examen Libre:** En cursada regular a veces no entra en parcial práctico, pero forma parte oficial del programa (Unidad 5 + TP5 + preguntas del Quiz 2 sobre UDTs y UDFs). En **Examen Libre** te pueden pedir desde `CREATE TYPE` (`ENUM`, `Composite`, `Range`, `Array`, `Shell`, `External`), constructor `ROW()` y notación de punto, hasta **Herencia de Tablas (`INHERITS`, `ONLY`, propagación de constraints)** y **Particionamiento**.

---

## PARTE A — VIDEO 5A: TEORÍA COMPLETA (Nivel Examen Libre · Sin Saltar Nada)

**Slug sugerido:** `bd2_u5_a_teoria_objeto_relacional_udt_herencia`  
**Duración estimada:** `18–24 min` (modular en `9` escenas independientes)  
**Motor visual:** HyperFrames (`SVG`/`GSAP` con diagramas de comparación Relacional vs ODBMS vs ORDBMS, anatomía visual de un Tipo Compuesto y Arrays en una celda, árbol de herencia `persona → empleado/cliente` con foco en `ONLY` y router de particionamiento + `shiki`).

### Bloque 1 — Paradigma Objeto-Relacional (`ORDBMS`)
- **Escena 5.1 — Evolución: Relacional Puro vs ODBMS vs ORDBMS (PostgreSQL):**
  - **Desajuste de impedancia (`Impedance Mismatch`):** por qué las tablas planas con dominios atómicos obligan a desarmar objetos complejos (como un domicilio o una lista de teléfonos) en múltiples tablas y `JOIN`s.
  - **Comparativa con 3 ejemplos concretos:**
    1. **Relacional puro (RDBMS):** tablas planas, máximo estándar SQL, consultas rápidas con optimizador maduro, pero datos compuestos requieren tablas extra.
    2. **Orientado a Objetos puro (ODBMS):** guarda objetos en disco directamente desde Java/C++, pero sin SQL estándar ni consultas ad-hoc flexibles.
    3. **Objeto-Relacional (`ORDBMS`, como PostgreSQL):** mantiene tablas, SQL, ACID e índices, y le suma **extensibilidad** (UDTs, arreglos, herencia de tablas, funciones UDF).

### Bloque 2 — Tipos Definidos por el Usuario (`UDT`) y Sintaxis Operativa
- **Escena 5.2 — Los Tipos `UDT` en PostgreSQL (Todos los Evaluados en Unidad 5 y Quiz 2):**
  - **1. Tipos Enumerados (`ENUM`):** `CREATE TYPE cargo_enum AS ENUM ('administrativo', 'vendedor', 'cajero', 'gerente');`
    - **Ejemplo válido:** insertar `'cajero'`.
    - **Ejemplo error (sensibilidad y dominio cerrado):** insertar `'Cajero'` (mayúscula) o `'director'` → **ERROR `invalid input value for enum cargo_enum`**.
    - **Ejemplo orden interno:** `'administrativo' < 'gerente'` es `TRUE` porque el orden del `ENUM` es el **orden en que fueron declarados**, NO alfabético!
    - **Mantenimiento:** `ALTER TYPE cargo_enum ADD VALUE 'supervisor';`.
  - **2. Tipos Compuestos (`Composite Type`):** `CREATE TYPE domicilio AS (calle VARCHAR(100), numero SMALLINT, ciudad VARCHAR(100), provincia VARCHAR(50));`
    - *Ejemplo inserción con `ROW()` vs cadena tupla:* `ROW('Av. Roca', 1800, 'SMT', 'Tucuman')::domicilio` o `('Av. Roca', 1800, 'SMT', 'Tucuman')`.
    - *Ejemplo lectura con **notación de punto** (trampa obligatoria de paréntesis!):* `SELECT (domicilio).ciudad FROM persona;` (**SIEMPRE con paréntesis `(col).campo`** — si escribís `SELECT domicilio.ciudad FROM persona;` PostgreSQL cree que `domicilio` es el nombre de una tabla y lanza **`ERROR: missing FROM-clause entry for table "domicilio"`**!).
    - **Ejemplo actualización de un subcampo sin pisar los demás:** `UPDATE persona SET domicilio.numero = 1850 WHERE id = 1;` (aquí **sin** paréntesis en el `SET`).
    - *Ejemplo `NULL` parcial vs `NULL` total:* `ROW('Av. Roca', NULL, 'SMT', 'Tucuman')` vs `domicilio IS NULL`.
  - **3. Arreglos (`ARRAY`):** `email VARCHAR(100)[]`, `telefono VARCHAR(15)[]`.
    - **Ejemplo inserción:** `ARRAY['a@h.com', 'b@h.com']` o `'{a@h.com,b@h.com}'`.
    - *Ejemplo **trampa del índice base 1**:* en PostgreSQL los arrays empiezan en **`[1]`**, NO en `[0]` (`email[1]` devuelve `'a@h.com'`; `email[0]` devuelve **`NULL`** silenciosamente!).
    - **Ejemplo búsqueda dentro de un array:** `WHERE 'a@h.com' = ANY(email)` o con índice `GIN`: `WHERE email @> ARRAY['a@h.com']`.
    - *Contraejemplo (cuándo NO usar `ARRAY`):* si necesitás crear una `FOREIGN KEY` apuntando a cada elemento o actualizar elementos individuales con alta concurrencia, conviene tabla normalizada `1:N`.
  - **4. Otros `UDT` oficiales del Quiz 2 (con ejemplo de uso cada uno):**
    - **Range Types (`daterange`, `int4range`, `numrange`):** `'[2026-01-01, 2026-01-31]'::daterange` para verificar solapamientos de turnos con operador `&&` (ej. dos internaciones en la misma cama).
    - **Domain Types (`CREATE DOMAIN`):** tipo base + validación reutilizable (`CREATE DOMAIN dni_arg AS VARCHAR(8) CHECK (VALUE ~ '^[0-9]{7,8}$');`).
    - **Shell Types:** marcador de posición vacío (`CREATE TYPE mi_tipo;`) necesario antes de definir funciones de entrada/salida en C para tipos base nuevos.
    - **External / Base Types:** tipos implementados en lenguaje compilado externo (ej. C, como los tipos geométricos de PostGIS).

### Bloque 3 — Herencia de Tablas (`INHERITS`, `ONLY` y Limitaciones Críticas)
- **Escena 5.3 — Cómo Funciona la Herencia entre Tablas (`INHERITS`):**
  - Ejemplo real del TP5: tabla madre `persona(id, nombre, dni, email[], domicilio)` y tablas hijas `empleado(legajo, cargo, sueldo, sector) INHERITS (persona)` y `cliente(cta_cte) INHERITS (persona)`.
  - **Comportamiento de consultas (3 ejemplos contrastados):**
    1. `SELECT nombre FROM persona;` → devuelve las filas insertadas en `persona` **Y TAMBIÉN** todas las filas de `empleado` y `cliente` (polimorfismo hacia abajo).
    2. `SELECT nombre FROM ONLY persona;` → devuelve **únicamente** las filas insertadas directamente en `persona`, ignorando `empleado` y `cliente`.
    3. `SELECT nombre, sueldo FROM persona;` → **FALLA** (`column "sueldo" does not exist`) porque `sueldo` solo existe en la hija `empleado`.
    4. `UPDATE ONLY persona SET ...` vs `UPDATE persona SET ...` (sin `ONLY`, propaga el `UPDATE` o `DELETE` a todas las tablas hijas — peligro si no lo sabés!).
- **Escena 5.4 — Las Limitaciones Ocultas de la Herencia en PostgreSQL (Preguntas Clásicas de Examen Libre):**
  - **Qué SÍ se hereda automáticamente:** columnas, valores `DEFAULT`, restricciones `NOT NULL` y restricciones `CHECK`.
  - **Qué NO se hereda automáticamente (4 trampas mortales demostradas con ejemplos):**
    1. **`PRIMARY KEY` NO se hereda:** podés insertar `id = 1` en `persona` y **otro `id = 1` en `empleado`** sin que PostgreSQL proteste (hay que definir `PK` explícita en cada hija, y aún así la unicidad global entre padre e hija no queda garantizada sola).
    2. **`UNIQUE` NO se hereda** entre tablas de la jerarquía.
    3. **`FOREIGN KEY` apuntando a la tabla padre NO ve filas de las hijas:** si `pedido` tiene `FK` a `persona(id)` y el cliente `id = 50` está guardado en `cliente` (hija), el `INSERT INTO pedido` **FALLA** (`Key (id_cliente)=(50) is not present in table "persona"`). Por eso en TP5 las `FK`s de `pedido` apuntan directamente a `empleado` y `cliente`.
    4. **Índices NO se heredan:** crear un índice en `persona(dni)` no indexa `empleado(dni)`; hay que crearlo en cada hija.

### Bloque 4 — Particionamiento de Tablas (Por Herencia + Triggers vs Declarativo Moderno)
- **Escena 5.5 — Qué es el Particionamiento y Cuándo Usarlo:**
  - Dividir lógicamente una tabla masiva (ej. `facturas` con 50 millones de filas) en tablas físicas más chicas (`facturas_2024`, `facturas_2025`, `facturas_2026`) para acelerar búsquedas (**Partition Pruning**) y permitir borrados instantáneos (`DROP TABLE facturas_2018` en milisegundos en vez de `DELETE` de millones de filas).
- **Escena 5.6 — Los 2 Enfoques de Particionamiento en PostgreSQL (con Ejemplo Completo Cada Uno):**
  1. **Enfoque Clásico por Herencia (TP5 / Programa U5):**
     - Tabla padre vacía + tablas hijas con `INHERITS (facturas)` y `CHECK (fecha >= '2025-01-01' AND fecha < '2026-01-01')` + **Trigger `BEFORE INSERT` con función despachadora** que redirige cada `NEW` a la partición correspondiente y retorna **`RETURN NULL;`** para que la fila no se duplique en el padre.
     - **Caso borde:** ¿qué pasa si llega una fecha de `2029` sin partición creada? → `RAISE EXCEPTION` o tabla `particion_default`.
  2. **Enfoque Declarativo Nativo moderno (PostgreSQL 10+ — ideal mencionar en Examen Libre):**
     - `CREATE TABLE facturas (...) PARTITION BY RANGE (fecha);` (también `LIST` por provincia/sector y `HASH` por `id_cliente`) + `CREATE TABLE facturas_2026 PARTITION OF facturas FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');`.
     - Ventaja: sin trigger manual, redirección automática y mucho más rápida.

---

## PARTE B — VIDEO 5B: PRÁCTICA TP5 Y SIMULACROS DE EXAMEN LIBRE (UNIDAD 5)

**Slug sugerido:** `bd2_u5_b_practica_tp5_examen`  
**Duración estimada:** `10–14 min`
- **Escena B.1:** Construcción completa del modelo del TP5 (`domicilio`, `ENUM`s, `persona` con arrays, `empleado` y `cliente` con `INHERITS`, `pedido` con `FK`s) destacando cada trampa (`(domicilio).ciudad`, índices base `1`, `ONLY`).
- **Escena B.2:** Implementación paso a paso de un particionamiento por año con `INHERITS` + `CHECK` + función trigger despachadora (`RETURN NULL`).
- **Escena B.3:** Resolución de los 5 simulacros de `Unidad 5/Examen.md` y preguntas de UDT/UDF del Quiz 2.
