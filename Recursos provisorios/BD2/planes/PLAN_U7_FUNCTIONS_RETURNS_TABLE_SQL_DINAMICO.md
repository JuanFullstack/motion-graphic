# Plan Detallado — Unidad 7: Functions (`RETURNS TABLE`, `SETOF`, `RETURN QUERY` / `RETURN NEXT` y UDFs) (Nivel Examen Libre)

> **Separación v3.0:** El **Video 7A** profundiza toda la teoría de `CREATE FUNCTION` en PostgreSQL: los 3 modos de retorno, diferencia mecánica entre `RETURN`, `RETURN NEXT` y `RETURN QUERY`, sobrecarga y reglas de `CREATE OR REPLACE` vs `DROP FUNCTION`, parámetros `OUT` en funciones, `STRICT`/`IMMUTABLE`/`STABLE`/`VOLATILE`, relación con UDTs/UDFs, y las trampas fatales de `RETURNS TABLE` — siempre con casos válidos, límites, errores exactos y contraejemplos. El **Video 7B** aplica todo a las variantes 2026 y recorre las **`22` capturas reales de pgAdmin 4** (`assets/raw/paso_01.png`–`paso_22.png`).

---

## PARTE A — VIDEO 7A: TEORÍA COMPLETA (Nivel Examen Libre · Sin Saltar Nada)

**Slug sugerido:** `bd2_u7_a_teoria_functions_returns_table`  
**Duración estimada:** `20–26 min` (modular en `10` escenas independientes)  
**Motor visual:** HyperFrames (`SVG`/`GSAP` comparando flujo interno de `RETURN` vs `RETURN NEXT` vs `RETURN QUERY`, diagrama de resolución de sobrecarga por firma, tabla de compatibilidad estricta de tipos de retorno + `shiki`).

### Bloque 1 — Arquitectura de `CREATE FUNCTION` y Los 3 Modos de Retorno
- **Escena 7.1 — Anatomía Formal de `CREATE FUNCTION` y Dónde Puede Invocarse:**
  - Diferencia en la invocación según lo que devuelve:
    1. **Escalar:** `SELECT fn_iva(1000);` o dentro de `WHERE sueldo > fn_sueldo_promedio()`.
    2. **Conjunto de filas (`SETOF` / `RETURNS TABLE`):** se invoca como si fuera una tabla en el `FROM`: **`SELECT * FROM fn_modifica_sueldo('empleado', 12, 10);`** (también permite agregar `WHERE`, `ORDER BY`, `LIMIT` o `JOIN` encima!).
    3. **Caso trampa:** llamar una función `RETURNS TABLE` con `SELECT fn_x(...);` sin `FROM` devuelve tuplas empaquetadas `(12,"PEREZ",...)` en una sola columna `record` en lugar de columnas separadas.
- **Escena 7.2 — Los 3 Modos de Retorno (con 1 Ejemplo Completo + Caso Límite Cada Uno):**
  1. **Modo 1 — Retorno Escalar (`RETURNS NUMERIC` / `VARCHAR` / `INTEGER` / `BOOLEAN`):**
     - Devuelve 1 solo valor y termina inmediatamente al ejecutar `RETURN expr;`.
     - **Caso borde:** ¿qué pasa si la función llega al `END;` sin haber ejecutado ningún `RETURN`? → **ERROR `control reached end of function without RETURN`**.
     - *Caso `RETURNS VOID`:* permitido en `FUNCTION` (a diferencia de `PROCEDURE`), termina sin devolver valor.
  2. **Modo 2 — Conjunto de Filas de Tabla Existente (`RETURNS SETOF empleado`):**
     - Hereda exactamente las columnas de una tabla o tipo compuesto ya existente.
     - **Ventaja:** si solo querés devolver filas enteras de `empleado`, no reescribís columnas.
     - **Limitación:** si necesitás sumar columnas calculadas o combinar `persona + empleado + cargo`, `SETOF empleado` **no alcanza** → tenés que usar `RETURNS TABLE`.
  3. **Modo 3 — Tabla Personalizada a Medida (`RETURNS TABLE (col1 tipo1, col2 tipo2, ...)`):**
     - Define una estructura virtual a medida para el resultado (ideal para reportes, `JOIN`s y devolución de registros actualizados).
     - **Detalle interno clave:** los nombres definidos dentro de `RETURNS TABLE(...)` **actúan como variables `OUT` dentro de la función** — eso explica la trampa de ambigüedad con columnas de igual nombre!

### Bloque 2 — `RETURN` vs `RETURN NEXT` vs `RETURN QUERY` (Por Dentro del Motor)
- **Escena 7.3 — Animación Comparativa de las 3 Sentencias de Retorno:**
  1. **`RETURN valor;`:** solo para funciones escalares; corta la ejecución en el acto.
  2. **`RETURN NEXT;` (o `RETURN NEXT expr;`):** **NO corta la función**; agrega una fila al buffer de salida y sigue ejecutando el bucle (`FOR ... LOOP`). Ideal cuando cada fila requiere cálculos complejos paso a paso, `IF`s por fila o generación sintética.
  3. **`RETURN QUERY SELECT ...;`:** inyecta el resultado entero de un `SELECT` (o `UPDATE ... RETURNING`) en el buffer de salida de una sola vez — **mucho más rápido y limpio** que un bucle fila por fila para conjuntos grandes.
  4. **`RETURN QUERY EXECUTE format(...);`:** combinación de `RETURN QUERY` con SQL dinámico para tablas o columnas variables.
  5. **Caso especial (combinación múltiple):** se pueden ejecutar **varios `RETURN QUERY` o `RETURN NEXT` consecutivos** en la misma función (se van apilando en el resultado) y terminar con un `RETURN;` vacío al final.
  6. **Caso vacío válido:** si `RETURN QUERY` no encuentra filas, la función termina limpiamente devolviendo **0 filas** (tabla vacía, NO error — salvo que vos valides `IF NOT FOUND THEN RAISE EXCEPTION ...`).

### Bloque 3 — Sobrecarga, `CREATE OR REPLACE` vs `DROP`, Volatilidad y UDT/UDF
- **Escena 7.4 — Sobrecarga de Funciones (Polimorfismo por Firma) y Sus Trampas:**
  - **Ejemplo válido:** `fn_buscar(INTEGER)` (busca por ID) y `fn_buscar(VARCHAR)` (busca por DNI) conviven en el mismo esquema porque su **firma (nombre + tipos de argumentos `IN`)** es distinta.
  - **Ejemplo que FALLA (no es sobrecarga válida):** dos funciones con el mismo nombre y mismos tipos de entrada pero distinto tipo de retorno (`fn_x(INT) RETURNS INT` vs `fn_x(INT) RETURNS TEXT`) → PostgreSQL lo rechaza porque al invocar no sabría cuál elegir.
  - **Trampa de `DEFAULT` en parámetros:** `fn_x(INT)` y `fn_x(INT, INT DEFAULT 0)` generan **ambigüedad** al llamar `fn_x(5)` (`function fn_x(integer) is not unique`).
  - **Borrado con sobrecarga:** `DROP FUNCTION fn_buscar;` falla si hay 2 versiones; debés indicar firma exacta: `DROP FUNCTION fn_buscar(VARCHAR);`.
- **Escena 7.5 — Límites Reales de `CREATE OR REPLACE FUNCTION` (Cuándo Exige `DROP FUNCTION` Primero):**
  - **Qué SÍ permite `CREATE OR REPLACE`:** cambiar el cuerpo interno (`BEGIN ... END`), cambiar comentarios o `SECURITY`.
  - **Qué NO permite `CREATE OR REPLACE` (y lanza error `cannot change return type / name of input parameter`):**
    1. Cambiar el **tipo de retorno** o las columnas de `RETURNS TABLE(...)`.
    2. Cambiar el **nombre de un parámetro** existente.
    3. Cambiar la **cantidad o tipo de parámetros** (¡si cambiás los tipos, **no reemplaza** la vieja sino que crea una **segunda función sobrecargada** y te deja código viejo fantasma!).
    - Solución limpia: `DROP FUNCTION IF EXISTS fn_nombre(tipos);` antes de recrear.
- **Escena 7.6 — Volatilidad (`VOLATILE`, `STABLE`, `IMMUTABLE`), `STRICT` y Relación con UDTs/UDFs:**
  - **`VOLATILE` (por defecto):** puede modificar la BD (`INSERT`/`UPDATE`/`DELETE`) o devolver distintos valores ante la misma entrada (ej. `random()`, `fn_modifica_sueldo`).
  - **`STABLE`:** no modifica la BD y dentro de una misma sentencia devuelve siempre igual (ej. `CURRENT_DATE`, funciones de solo lectura `fn_medicamento_paciente` → permite usar índices).
  - **`IMMUTABLE`:** depende **solo** de sus argumentos, jamás cambia (ej. `fn_calcular_iva(monto)` → habilita índices funcionales). **Peligro:** marcar como `IMMUTABLE` una función que lee tablas da resultados obsoletos/corruptos!
  - **`STRICT` (`RETURNS NULL ON NULL INPUT`):** si cualquier argumento es `NULL`, ni siquiera ejecuta el cuerpo y devuelve `NULL` directo (contraejemplo: si querés lanzar `RAISE EXCEPTION` cuando llega un `NULL`, **NO** pongas `STRICT`).
  - **UDFs + UDTs (Quiz 2):** cómo las UDFs operan sobre `Composite`, `ENUM`, `Range`, `Shell` y `External Types` aportando modularidad y rendimiento.

### Bloque 4 — Las 2 Trampas Técnicas Mortales de `RETURNS TABLE` + Los 3 Patrones de Examen
- **Escena 7.7 — Las 2 Trampas Mortales de `RETURNS TABLE` (con Error Exacto y Corrección):**
  1. **Trampa 1 — `ERROR: structure of query does not match function result type`:**
     - **Por qué ocurre:** declaraste `apellido VARCHAR(50)` en `RETURNS TABLE`, pero en `hospital_guia` la columna real `persona.apellido` es **`VARCHAR(100)`** (o pusiste `INTEGER` donde viene `BIGINT` de un `COUNT(*)`, o `NUMERIC` donde viene `DOUBLE PRECISION`).
     - **Cómo prevenirlo siempre:** consultar `information_schema.columns` antes de escribir la firma, o usar `TEXT` / `CAST(col AS ...)` explícito.
  2. **Trampa 2 — `ERROR: column reference "id_empleado" is ambiguous`:**
     - **Por qué ocurre:** dentro de `RETURNS TABLE(id_empleado INT, ...)` PostgreSQL crea una variable `OUT` llamada `id_empleado`, que choca con la columna `empleado.id_empleado` en cualquier `SELECT`, `WHERE` o `UPDATE`.
     - **Cómo prevenirlo siempre:** usar alias de tabla en **todas** las columnas (`e.id_empleado`, `p.apellido`) o nombrar las columnas de salida con prefijo (`out_id_empleado`).
- **Escena 7.8 — Los 3 Patrones Universales de Functions en Examen (1 Ejemplo Completo Cada Uno):**
  1. **Patrón 1 — Modificación multi-rama con `CASE` + validación + `RETURN QUERY`:** `fn_modifica_sueldo(p_tabla, p_id, p_porcentaje)` / `fn_modifica_precio` (3 ramas válidas `empleado`/`especialidad`/`cargo` + 4 caminos de error: tabla inválida, ID inexistente, porcentaje inválido, `0` filas).
  2. **Patrón 2 — Reporte de solo lectura con validación temporal (`p_fecha > CURRENT_DATE`) y `LIMIT 1`:** `fn_medicamento_paciente` (2da Rec SP 2026) — muestra cómo validar que la fecha no sea futura, verificar existencia del paciente y devolver `RETURN QUERY` limpio sin modificar tablas.
  3. **Patrón 3 — Flujo condicional multi-tabla con 3 bifurcaciones + retorno de estado actualizado:** `fn_pago_factura` (Rec SP 2026) — rama 1 no existe factura → `INSERT`; rama 2 existe y coincide DNI → `INSERT` pago + `UPDATE` saldo/`pagada='S'`; rama 3 existe pero DNI no coincide → `RAISE EXCEPTION` — cerrando con `RETURN QUERY` sobre la factura actualizada.

---

## PARTE B — VIDEO 7B: PRÁCTICA, CRITERIOS DE EXAMEN Y pgAdmin 4 REAL

**Slug sugerido:** `bd2_u7_b_practica_examen_pgadmin`  
**Capturas reales disponibles:** `22` PNGs limpios en `05_P2_U7_Functions_Returns_Table\assets\raw\paso_01.png`–`paso_22.png` (NO se re-graban).  
**Duración estimada:** `14–18 min`
- **Acto 1:** Criterio universal aplicado a **todas las variantes 2026 (1T, 2T, Rec 1, Rec 2)** y **Quiz 2 (P1–P3, P9, P11–P12)**, más matriz comparativa `TP6 (SP)` vs `TP7 (Function)`.
- **Acto 2:** Recorrido real en **pgAdmin 4** (`paso_01` a `paso_22`) con `seek-safe-camera-rig` + recuadros discretos `2px`: inspección de `information_schema.columns` (`VARCHAR(100)`), creación GUI de `fn_modifica_sueldo` activando **`Custom return type?`** con `TABLE(...)`, prueba de las **3 ramas válidas** (`empleado 12` → 1 fila, `especialidad 3` → 13 filas, `cargo 5` → 1 fila), los **4 errores `P0001`**, comprobación en `information_schema.routines` y verificación de sueldos persistidos (`ANTES` vs `DESPUÉS`).
