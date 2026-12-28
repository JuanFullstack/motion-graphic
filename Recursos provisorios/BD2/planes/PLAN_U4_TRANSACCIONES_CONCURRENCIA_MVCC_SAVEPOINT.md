# Plan Detallado — Unidad 4: Transacciones, Concurrencia (`MVCC`), Aislamiento y `SAVEPOINT` (Nivel Examen Libre)

> **Separación v3.0:** El **Video 4A** explica desde cero el modelo transaccional, `ACID`, estados, bloqueos vs `MVCC`, las 3 anomalías + el caso trampa "ninguna anomalía", los 4 niveles de aislamiento (SQL estándar vs PostgreSQL), `SAVEPOINT`, copia/movimiento entre esquemas y dependencias FK, siempre con múltiples ejemplos contrastados. El **Video 4B** aplica el criterio a todas las variantes de parcial/quiz y recorre las **`14` capturas reales de pgAdmin 4** (`assets/raw/paso_01.png`–`paso_14.png`).

---

## PARTE A — VIDEO 4A: TEORÍA COMPLETA (Nivel Examen Libre · Sin Saltar Nada)

**Slug sugerido:** `bd2_u4_a_teoria_transacciones_mvcc_aislamiento`  
**Duración estimada:** `22–28 min` (modular en `11` escenas independientes)  
**Motor visual:** HyperFrames (`SVG`/`GSAP` con diagrama animado del ciclo de estados, carriles temporales paralelos `T1`/`T2` para las anomalías y niveles de aislamiento, grafo de dependencias FK y `shiki`).

### Bloque 1 — Fundamentos, `ACID`, Auto-Commit y Ciclo de Vida
- **Escena 4.1 — Qué es una Transacción y Qué Pasa Cuando NO la Usás:**
  - **Ejemplo 1 (Fallo sin transacción / con Auto-Commit encendido):** transferencia bancaria de \$50.000 (`UPDATE cuenta A - 50000` se graba solo; se corta la luz antes de `UPDATE cuenta B + 50000` → el dinero desapareció del universo).
  - **Ejemplo 2 (Mismo caso dentro de `BEGIN ... COMMIT`):** si ocurre el corte o un error en el paso 2, el SGBD deshace el paso 1 automáticamente (**unidad lógica "todo o nada"**).
  - **Ejemplo 3 (Auto-Commit en pgAdmin 4):** qué significa tener el botón **Auto-Commit** encendido (cada sentencia suelta hace su propio `COMMIT` instantáneo) vs apagado o usando `BEGIN;` explícito.
- **Escena 4.2 — Las 4 Propiedades `ACID` (con Ejemplo Real de Éxito y de Violación en Cada Una):**
  1. **Atomicidad (`A`):** o se insertan `persona`, `empleado` y `trabajan` juntas, o no queda ninguna huérfana (responsabilidad del subsistema de recuperación).
  2. **Consistencia (`C`):** la BD pasa de un estado válido a otro estado válido respetando `PK`, `FK`, `CHECK` y reglas de negocio (si falla un `CHECK (sueldo > 0)` en la 3.ª sentencia, todo revierte al estado válido previo).
  3. **Aislamiento (`I`):** mientras `T1` está a medio camino insertando un empleado, `T2` no ve datos a medias ni corruptos.
  4. **Durabilidad (`D`):** una vez confirmado el `COMMIT` (escrito en el WAL / registro de transacciones en disco), aunque se desenchufe el servidor 1 milisegundo después, los datos sobreviven.
- **Escena 4.3 — Ciclo de Vida (Estados) y Modos de Acceso (`READ ONLY` vs `READ WRITE`):**
  - Animación paso a paso de los estados: **Activa** → **Parcialmente confirmada** (ejecutó la última sentencia pero aún graba a disco) → **Confirmada (`COMMIT`)** → **Finalizada**; o desde Activa/Parcialmente confirmada → **Fallida** → **Abortada/Anulada (`ROLLBACK`)** → **Finalizada**.
  - **Modos de acceso:** `BEGIN TRANSACTION READ WRITE;` (permite lecturas y escrituras) vs `BEGIN TRANSACTION READ ONLY;` (ejemplo: un reporte contable que lanza error `cannot execute UPDATE in a read-only transaction` si intenta modificar algo por accidente).

### Bloque 2 — Control de Concurrencia: Bloqueos, Deadlocks, Marcas de Tiempo y `MVCC`
- **Escena 4.4 — Enfoque Pesimista (Bloqueos / Locks) y Deadlocks:**
  - **Read-locks (Compartido / `S`):** varias transacciones leen la misma fila en simultáneo, pero nadie puede escribirla.
  - **Bloqueo de Actualización (`U`):** reserva intención de modificar para evitar choques entre dos lectores que quieren escalar a escritura.
  - **Write-locks (Exclusivo / `X`):** bloquea lecturas y escrituras ajenas hasta el `COMMIT`/`ROLLBACK`.
  - **Ejemplo de Deadlock (Abrazo Mortal):** `T1` bloquea fila `10` y pide fila `20`; `T2` bloquea fila `20` y pide fila `10` → el detector de deadlocks de PostgreSQL mata una de las dos con `ERROR: deadlock detected` para destrabar el sistema.
  - **Marcas de Tiempo (`Timestamps`):** ordenamiento cronológico por sello temporal de inicio.
- **Escena 4.5 — Enfoque de PostgreSQL: `MVCC` (Control de Concurrencia Multiversión):**
  - Cómo funciona por dentro: cada `UPDATE` no sobrescribe en el lugar; crea una **nueva versión de la tupla** etiquetada con su ID de transacción (`xmin`/`xmax`) y cada transacción ve su propia **instantánea (`Snapshot`)**.
  - **Regla de oro demostrada visualmente:** **"Los lectores nunca bloquean a los escritores, y los escritores nunca bloquean a los lectores"** (pero **dos escritores sobre la misma fila SÍ se esperan**).
  - **Ejemplo positivo:** `T1` actualiza `persona id = 5` sin `COMMIT`; `T2` hace `SELECT` de `id = 5` y obtiene al instante la versión anterior confirmada sin quedar congelada.
  - **Ejemplo de espera real:** `T1` hace `UPDATE persona SET ... WHERE id = 5;` sin `COMMIT`; `T2` hace `UPDATE persona SET ... WHERE id = 5;` → `T2` queda bloqueada esperando a que `T1` haga `COMMIT` o `ROLLBACK`.

### Bloque 3 — Las 3 Anomalías de Concurrencia + El Caso Trampa + Los 4 Niveles de Aislamiento
- **Escena 4.6 — Carriles Animados `T1` vs `T2`: Las 3 Anomalías y el Caso Trampa "Ninguna Anomalía":**
  - **Ejemplo 1 — Lectura Sucia (`Dirty Read`):** `T1` cambia el sueldo de `100` a `999` (sin `COMMIT`), `T2` lee `999` y emite un recibo, luego `T1` hace `ROLLBACK` → `T2` trabajó con un dato que jamás existió.
  - **Ejemplo 2 — Lectura No Repetible (`Non-Repeatable Read`):** `T1` lee `SELECT sueldo FROM emp WHERE id = 5;` → obtiene `100`. En el medio `T2` hace `UPDATE emp SET sueldo = 150 WHERE id = 5; COMMIT;`. Luego `T1` repite exactamente el mismo `SELECT` → ahora obtiene `150` (dos respuestas distintas dentro de la misma transacción!).
  - **Ejemplo 3 — Lectura Fantasma (`Phantom Read`):** `T1` ejecuta `SELECT COUNT(*) FROM emp WHERE id_cargo = 2;` → obtiene `10`. En el medio `T2` hace `INSERT INTO emp ... (id_cargo = 2); COMMIT;`. `T1` repite la consulta de rango → ahora aparecen `11` filas (apareció una fila "fantasma").
  - **Ejemplo 4 — Caso Trampa "Ninguna Anomalía" (muy tomado en Quiz 1):**
    - `T1` consulta `WHERE id < 154` y `T2` inserta/modifica `id = 200` (rangos disjuntos → **0 anomalías**).
    - `T1` lee antes de `T2` y nunca vuelve a leer, o `T2` todavía no hizo `COMMIT` en PostgreSQL → **0 anomalías**.
- **Escena 4.7 — Los 4 Niveles de Aislamiento (Estándar SQL vs Comportamiento Real de PostgreSQL):**
  - Matriz animada fila por fila + ejemplo concreto de qué pasa con `T1`/`T2` en cada nivel:
    1. **`READ UNCOMMITTED`:** en estándar SQL permite las 3 anomalías; **en PostgreSQL funciona igual que `READ COMMITTED`** (PostgreSQL **NUNCA permite Dirty Read**).
    2. **`READ COMMITTED` (por defecto en PostgreSQL):** cada sentencia ve un snapshot nuevo de todo lo confirmado hasta ese instante → evita `Dirty Read`, pero **permite `Non-Repeatable Read` y `Phantom Read`**.
    3. **`REPEATABLE READ`:** el snapshot se congela al inicio de la primera sentencia de la transacción → evita `Dirty Read`, `Non-Repeatable Read` **y también `Phantom Read` en PostgreSQL**.
       - **Caso error crítico (`SQL state 40001`):** si `T1` y `T2` están en `REPEATABLE READ` y ambas intentan modificar la **misma fila** tras el `COMMIT` de la primera, PostgreSQL aborta la segunda con **`ERROR: could not serialize access due to concurrent update (40001)`**.
    4. **`SERIALIZABLE`:** garantiza que el resultado equivalga a alguna ejecución en serie, evitando incluso anomalías cruzadas (**Write Skew** — ejemplo de 2 médicos de guardia que verifican al mismo tiempo si queda al menos 1 de guardia y ambos se dan de baja).

### Bloque 4 — `SAVEPOINT`, Copiar vs Mover Esquemas y Carga Encadenada por Claves Foráneas
- **Escena 4.8 — Puntos de Control (`SAVEPOINT`, `ROLLBACK TO SAVEPOINT`, `RELEASE SAVEPOINT`):**
  - **Ejemplo 1 (El problema sin `SAVEPOINT`):** en PostgreSQL, si en un `BEGIN` de 10 pasos falla el paso 6 (por ej. un `UNIQUE` duplicado), la transacción entera entra en estado **`ERROR: current transaction is aborted, commands ignored until end of transaction block`** — no podés seguir sin hacer `ROLLBACK` total y perder los pasos 1–5.
  - **Ejemplo 2 (Con `SAVEPOINT`):** creás `SAVEPOINT sp_paso5;` antes del paso 6 → si falla el paso 6, corrés `ROLLBACK TO SAVEPOINT sp_paso5;`, el estado se limpia, los pasos 1–5 siguen intactos, corregís el paso 6 y hacés `COMMIT;`.
  - **Ejemplo 3 (`RELEASE SAVEPOINT`):** elimina la marca intermedia manteniendo los cambios (libera memoria).
  - **Ejemplo 4 (Error fatal de parcial):** poner `ROLLBACK;` y `COMMIT;` juntos al final del script, o intentar hacer `ROLLBACK TO SAVEPOINT` **después** de un `COMMIT;` (ya no existe ninguna transacción abierta).
- **Escena 4.9 — Copiar vs Mover Tablas entre Esquemas (3 Comandos y Sus Diferencias Ocultas):**
  1. **Copiar datos rápido:** `CREATE TABLE rrhh.cargo AS SELECT * FROM public.cargo;` → copia columnas y filas, pero **NO copia `PK`, `FK`, `DEFAULT` ni índices** (si una tabla hija necesita apuntar a `rrhh.cargo`, **fallará** hasta que agregues `ALTER TABLE rrhh.cargo ADD PRIMARY KEY (id_cargo);`).
  2. **Copiar estructura completa sin datos:** `CREATE TABLE rrhh.cargo (LIKE public.cargo INCLUDING ALL);` (sí copia `PK`, índices, `DEFAULT`, `CHECK`; luego cargás con `INSERT INTO ... SELECT *`).
  3. **Mover físicamente (sin duplicar):** `ALTER TABLE public.persona SET SCHEMA rrhh;` → **desaparece de `public`** y se traslada íntegra a `rrhh` conservando todos sus datos, índices y constraints.
- **Escena 4.10 — Grafo de Inserción y Eliminación por Claves Foráneas + Subconsultas Dinámicas:**
  - **Inserción encadenada (de Padre → Hijo → Nieto):** aunque el enunciado nombre primero `trabajan`, después `empleado` y último `persona`, el orden real obligatorio es `1. persona → 2. empleado → 3. trabajan` (mostrar el error exacto `violates foreign key constraint` si lo hacés al revés).
  - **Eliminación encadenada (exactamente al revés: de Nieto → Hijo → Padre):** primero `trabajan`, después `empleado`, último `persona`.
  - **Cero IDs hardcodeados:** uso de `(SELECT COALESCE(MAX(id_persona), 0) + 1 FROM ...)` (explicar por qué `COALESCE` evita el bug `NULL + 1 = NULL` en tabla vacía!) y subconsultas escalares `WHERE dni = '...'` / `UPPER(cargo) = 'MEDICO'`.

---

## PARTE B — VIDEO 4B: PRÁCTICA, CRITERIOS DE EXAMEN Y pgAdmin 4 REAL

**Slug sugerido:** `bd2_u4_b_practica_examen_pgadmin`  
**Capturas reales disponibles:** `14` PNGs limpios en `03_P1_U4_Transacciones_y_Savepoint\assets\raw\paso_01.png`–`paso_14.png` (NO se re-graban).  
**Duración estimada:** `10–14 min`
- **Acto 1:** Criterio universal aplicado a **las 5 variantes 2025/2026** y **Quiz 1 (P7–P12)** (anomalías, `40001`, transacciones y esquemas).
- **Acto 2:** Recorrido real en **pgAdmin 4** (`paso_01` a `paso_14`) con `seek-safe-camera-rig` + recuadros discretos `2px`: copia de `cargo`/`especialidad` (`420`/`50` en ambos esquemas), traslado de `persona`/`empleado`/`trabajan` a `recursos_humanos`, demostración en vivo de error controlado + **`ROLLBACK TO SAVEPOINT sp_persona;`**, alta completa de Franco Colapinto y verificación final con `information_schema.tables` + `JOIN` multi-tabla.
