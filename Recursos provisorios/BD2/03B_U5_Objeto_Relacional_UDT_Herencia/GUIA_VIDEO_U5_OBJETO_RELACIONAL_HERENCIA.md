# Unidad 5 — Modelo Objeto-Relacional (`ORDBMS`), UDTs, Herencia y Particionamiento (Nivel Examen Libre)

> **Estándar v3.0 (Examen Libre · Cero Resúmenes):** Esta guía desarrolla al 100 % la Unidad 5 (TP5 + UDTs/UDFs del Quiz 2) con casos válidos, límites, errores exactos de PostgreSQL, trampas silenciosas y contraejemplos, preparando tanto el **Video 5A (Teoría Completa)** como el **Video 5B (Práctica TP5 y Simulacros)**.

---

## 1. Fundamentos y Teoría Completa (Nivel Examen Libre)

### 1.1. Evolución de Paradigmas: Relacional Puro vs ODBMS vs ORDBMS

**El problema del desajuste de impedancia (`Impedance Mismatch`):** En el modelo relacional puro (`RDBMS`), cada celda solo admite un valor atómico. Cuando una aplicación orientada a objetos maneja un `Domicilio` con 4 subcampos o una lista de `emails`, el desarrollador debe desarmar el objeto en múltiples tablas y reconstruirlo con `JOIN`s en cada consulta.

**Comparativa con ejemplo concreto en cada paradigma:**
1. **Relacional Puro (`RDBMS`):** Tablas planas, máximo estándar SQL, optimizador maduro, pero exige tablas auxiliares para cualquier estructura compuesta o multivaluada.
2. **Orientado a Objetos Puro (`ODBMS`):** Persiste objetos directamente desde Java/C++, pero carece de SQL estándar y resulta rígido para consultas ad-hoc y reportes gerenciales.
3. **Objeto-Relacional (`ORDBMS` — PostgreSQL):** Conserva tablas, SQL, ACID e índices, y agrega **extensibilidad** (Tipos Definidos por el Usuario `UDT`, arreglos, herencia de tablas `INHERITS`, funciones `UDF`) y **reusabilidad** de tipos complejos dentro del motor.

---

### 1.2. Tipos Definidos por el Usuario (`UDT`) y Operativa en PostgreSQL

#### 1. Tipos Enumerados (`ENUM`)
```sql
CREATE TYPE cargo_enum AS ENUM ('administrativo', 'vendedor', 'cajero', 'gerente');
```
- **Caso típico válido:** Insertar `'cajero'` en una columna `cargo_enum`.
- **Caso error (sensibilidad a mayúsculas y dominio cerrado):** Insertar `'Cajero'` o `'director'` lanza inmediatamente **`ERROR: invalid input value for enum cargo_enum`**.
- **Caso no obvio (orden interno):** En PostgreSQL, `'administrativo' < 'gerente'` es `TRUE` y `'vendedor' < 'cajero'` también es **`TRUE`** porque el orden del `ENUM` es **el orden en que se declararon las etiquetas**, NO el orden alfabético.
- **Extensión posterior:** `ALTER TYPE cargo_enum ADD VALUE 'supervisor';`.

#### 2. Tipos Compuestos (`Composite Types`), `ROW()` y Notación de Punto
```sql
CREATE TYPE domicilio AS (
    calle     VARCHAR(100),
    numero    SMALLINT,
    ciudad    VARCHAR(100),
    provincia VARCHAR(50)
);
```
- **Inserción válida (2 formas):** `ROW('Av. Roca', 1800, 'San Miguel', 'Tucuman')::domicilio` o la tupla literal `'("Av. Roca",1800,"San Miguel",Tucuman)'`.
- **Trampa obligatoria al leer con notación de punto (PARÉNTESIS):**
  - **Correcto:** `SELECT (domicilio).ciudad, (domicilio).numero FROM persona;`
  - **Error clásico sin paréntesis:** `SELECT domicilio.ciudad FROM persona;` → PostgreSQL interpreta que `domicilio` es el nombre de una tabla y lanza **`ERROR: missing FROM-clause entry for table "domicilio"`**.
- **Actualización granular de un subcampo (AQUÍ sin paréntesis):** `UPDATE persona SET domicilio.numero = 1850 WHERE id = 1;` (cambia solo `numero` sin pisar calle, ciudad ni provincia).
- **Caso `NULL` parcial vs `NULL` total:** `ROW('Av. Roca', NULL, 'San Miguel', 'Tucuman')` tiene solo `numero` nulo (`(domicilio).numero IS NULL` es `TRUE`, pero `domicilio IS NULL` es `FALSE`).

#### 3. Arreglos (`ARRAY`) y la Trampa del Índice Base 1
```sql
CREATE TABLE persona (
    id        INTEGER PRIMARY KEY,
    email     VARCHAR(100)[],
    telefono  VARCHAR(15)[],
    domicilio domicilio
);
```
- **Inserción válida:** `ARRAY['ana@h.com', 'ana2@h.com']` o `'{ana@h.com,ana2@h.com}'`.
- **Trampa silenciosa del índice base `1`:** En PostgreSQL, los arreglos comienzan en **`[1]`**, **NO** en `[0]`. `SELECT email[1]` devuelve `'ana@h.com'`; en cambio `SELECT email[0]` **NO lanza error: devuelve `NULL` silenciosamente**!
- **Consultas sobre arreglos:** `WHERE 'ana@h.com' = ANY(email)` o con índice `GIN`: `WHERE email @> ARRAY['ana@h.com']`.
- **Contraejemplo — Cuándo NO usar `ARRAY`:** Si necesitás que cada elemento sea una `FOREIGN KEY` validada contra otra tabla, o si necesitás actualizar elementos individuales desde muchas transacciones concurrentes, usá una tabla hija normalizada `1:N`.

#### 4. Otros `UDT` Evaluados en el Quiz 2
1. **Range Types (`daterange`, `int4range`, `numrange`):** Guardan intervalos completos (`'[2026-01-01, 2026-01-15]'::daterange`) y permiten detectar solapamientos en una línea con el operador `&&` (ej. evitar dos internaciones solapadas en la misma cama).
2. **Domain Types (`CREATE DOMAIN`):** Un tipo base con validación `CHECK` reutilizable en múltiples tablas (`CREATE DOMAIN dni_arg AS VARCHAR(8) CHECK (VALUE ~ '^[0-9]{7,8}$');`).
3. **Shell Types:** Declaración vacía previa (`CREATE TYPE mi_tipo;`) usada como marcador de posición al registrar un tipo base nuevo en C cuyas funciones de entrada/salida todavía se están definiendo.
4. **External / Base Types:** Tipos implementados en lenguaje compilado externo (como C, base de extensiones como PostGIS).

---

### 1.3. Herencia entre Tablas (`INHERITS`, `ONLY` y Limitaciones Críticas)

```sql
CREATE TABLE empleado (
    legajo SMALLINT,
    cargo  cargo_enum,
    sueldo NUMERIC(8,2),
    CONSTRAINT pk_empleado PRIMARY KEY (id)
) INHERITS (persona);
```

**Comportamiento de consultas y DML (4 casos contrastados):**
1. **`SELECT id, nombre FROM persona;`** → devuelve las filas insertadas en `persona` **Y TAMBIÉN** todas las filas de sus hijas (`empleado`, `cliente`).
2. **`SELECT id, nombre FROM ONLY persona;`** → devuelve **exclusivamente** las filas propias de `persona`, ignorando todas las hijas.
3. **`SELECT nombre, sueldo FROM persona;`** → **ERROR `column "sueldo" does not exist`** (`sueldo` solo vive en `empleado`).
4. **`UPDATE persona SET ...` vs `UPDATE ONLY persona SET ...`:** Sin `ONLY`, un `UPDATE` o `DELETE` sobre el padre **se propaga automáticamente a las tablas hijas** (riesgo grave si solo querías borrar registros sueltos del padre).

**Las 4 Limitaciones Ocultas de la Herencia en PostgreSQL (Preguntas Favoritas de Examen Libre):**
- **Qué SÍ hereda la hija:** columnas, valores `DEFAULT`, `NOT NULL` y restricciones `CHECK`.
- **Qué NO hereda la hija (y obliga a trabajo manual):**
  1. **`PRIMARY KEY` NO se hereda:** Podés insertar `id = 1` en `persona` y **otro `id = 1` en `empleado`**; incluso si declarás `PRIMARY KEY (id)` en `empleado`, PostgreSQL solo garantiza unicidad dentro de `empleado`, **no** entre padre e hija.
  2. **`UNIQUE` NO se hereda** entre tablas de la jerarquía.
  3. **`FOREIGN KEY` hacia el padre NO ve a las hijas:** Si `pedido` declara `REFERENCES persona(id)` y el cliente `id = 50` se insertó en `cliente`, el `INSERT INTO pedido` **falla** (`Key (id_cliente)=(50) is not present in table "persona"`). Solución real (TP5): que `pedido` referencie directamente a `cliente(id)` y `empleado(id)`.
  4. **Índices NO se heredan:** Un índice en `persona(dni)` no acelera búsquedas en `empleado(dni)`; hay que crearlo en cada hija.

---

### 1.4. Particionamiento de Tablas (Herencia + Triggers vs Declarativo Moderno)

**Por qué particionar:** Dividir lógicamente una tabla gigante (`facturas`, 50 millones de filas) en particiones físicas más chicas (`facturas_2024`, `facturas_2025`, `facturas_2026`) logra dos ventajas enormes: **Partition Pruning** (el planificador descarta al instante los años que no entran en el `WHERE`) y purga instantánea (`DROP TABLE facturas_2019` tarda milisegundos sin generar basura ni bloqueos masivos como un `DELETE`).

**Los 2 Enfoques en PostgreSQL:**
1. **Particionamiento Clásico por Herencia (TP5 / Programa U5):**
   - Tabla madre `facturas` vacía + particiones hijas `INHERITS (facturas)` con `CHECK (fecha >= '2026-01-01' AND fecha < '2027-01-01')` + **Trigger `BEFORE INSERT`** cuya función despacha `NEW` hacia la partición correspondiente y termina con **`RETURN NULL;`** para impedir que el registro se duplique también en la madre.
   - **Caso límite:** si llega una fecha de `2029` sin partición creada, el `ELSE` debe lanzar `RAISE EXCEPTION 'Sin partición para %', NEW.fecha;` o derivar a una partición por defecto.
2. **Particionamiento Declarativo Nativo (PostgreSQL 10+):**
   - `CREATE TABLE facturas (...) PARTITION BY RANGE (fecha);` (soporta `RANGE`, `LIST` y `HASH`) + `CREATE TABLE facturas_2026 PARTITION OF facturas FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');`. Redirige filas nativamente en C sin triggers manuales y con rendimiento muy superior.

---

## 2. Ficha de Producción para `MOTION GRAPHY`

| Campo | Valor |
| :--- | :--- |
| **Video 5A (Teoría Completa)** | `bd2_u5_a_teoria_objeto_relacional_udt_herencia` (`1280×720` @ `24 fps` · Voz `es-419-advisor-3` · `nuevas-auto`) |
| **Video 5B (Práctica TP5 + Examen)** | `bd2_u5_b_practica_tp5_examen` (`1280×720` @ `24 fps` · Voz `es-419-advisor-3` · `nuevas-auto`) |
| **Plan detallado** | `D:\1\MOTION GRAPHY\Recursos provisorios\BD2\planes\PLAN_U5_OBJETO_RELACIONAL_UDT_HERENCIA_PARTICIONAMIENTO.md` |
