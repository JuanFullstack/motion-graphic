# Plan Detallado — Unidad 8: Triggers, Event Triggers y Auditorías de Bases de Datos (Nivel Examen Libre)

> **Separación v3.0:** El **Video 8A** cubre con profundidad de Examen Libre toda la teoría de disparadores DML (`BEFORE`/`AFTER`/`INSTEAD OF`, `ROW`/`STATEMENT`, tabla completa de retornos, `NEW`/`OLD` y todas las variables `TG_*`, `UPDATE OF` + `IS DISTINCT FROM` vs `<>`, `CHECK` vs Triggers, recursividad y rendimiento), Event Triggers DDL (`TG_TAG`), **los 4 mecanismos oficiales de auditoría en PostgreSQL** (`Triggers DML`, `Event Triggers`, `Logs`, `pgAudit`), Auditoría por Aplicación vs por Triggers, Planificación y Metodologías — con múltiples ejemplos variados por cada concepto. El **Video 8B** baja todo a los 6 escenarios de examen 2026, el Quiz 3 completo y las **`20` capturas reales de pgAdmin 4** (`assets/raw/paso_01.png`–`paso_20.png`).

---

## PARTE A — VIDEO 8A: TEORÍA COMPLETA (Nivel Examen Libre · Sin Saltar Nada)

**Slug sugerido:** `bd2_u8_a_teoria_triggers_event_triggers_auditorias`  
**Duración estimada:** `24–30 min` (modular en `12` escenas independientes)  
**Motor visual:** HyperFrames (`SVG`/`GSAP` con línea temporal animada `SQL → BEFORE → Disco → AFTER`, matriz booleana `<>` vs `IS DISTINCT FROM` con `NULL`, comparador de los 4 mecanismos de auditoría y diagrama de 1 función compartida por 2 tablas vía `TG_TABLE_NAME` + `shiki`).

### Bloque 1 — Arquitectura de Triggers DML en PostgreSQL (Sin Saltear un Detalle)
- **Escena 8.1 — Qué es un Trigger y el Modelo ECA (`Evento → Condición → Acción`):**
  - Por qué un `PROCEDURE` o una validación en el frontend no garantizan reglas inviolables (alguien puede entrar por `psql` o pgAdmin y hacer un `UPDATE` directo saltándose la app).
  - Separación obligatoria en **2 pasos en PostgreSQL**:
    1. Crear la **función trigger** (`CREATE FUNCTION fn_...() RETURNS TRIGGER AS $$ ... $$ LANGUAGE plpgsql;` — **siempre sin parámetros en los paréntesis**, los argumentos extra llegan por `TG_ARGV[]`).
    2. Asociarla a una tabla con **`CREATE TRIGGER tgr_... BEFORE|AFTER evento ON tabla FOR EACH ROW|STATEMENT EXECUTE FUNCTION fn_...();`** (mencionar equivalencia histórica `EXECUTE PROCEDURE` en versiones previas a PG 11).
  - **Eventos DML soportados:** `INSERT`, `UPDATE`, `UPDATE OF col1, col2`, `DELETE`, `TRUNCATE`.
- **Escena 8.2 — Momentos (`BEFORE`, `AFTER`, `INSTEAD OF`) y Granularidad (`FOR EACH ROW` vs `FOR EACH STATEMENT`):**
  - **1. `BEFORE`:** corre **antes** de escribir en disco → sirve para **validar** (`RAISE EXCEPTION`), **normalizar/modificar `NEW`** (ej. `NEW.apellido := UPPER(TRIM(NEW.apellido));`) o **cancelar silenciosamente** (`RETURN NULL;`).
  - **2. `AFTER`:** corre **después** de que la fila ya fue grabada y pasó todas las `PK`/`FK`/`CHECK` → sirve para **auditoría** (jamás auditar en `BEFORE` porque si luego falla una `FK` o `CHECK`, o si otro trigger cambia `NEW`, auditarías datos falsos!) y para **actualizar tablas derivadas** (`stock`, `comisiones`).
    - **Contraejemplo clave:** modificar `NEW.sueldo := 999;` dentro de un trigger **`AFTER`** **no surte ningún efecto** (la fila ya está en disco!).
  - **3. `INSTEAD OF`:** exclusivo para **Vistas (`VIEW`)** que no son actualizables directamente (`FOR EACH ROW`) — reemplaza el `INSERT`/`UPDATE`/`DELETE` sobre la vista por operaciones sobre las tablas base.
  - **4. Granularidad `FOR EACH ROW` vs `FOR EACH STATEMENT` (por defecto):**
    - **Ejemplo comparativo:** un `UPDATE empleado SET sueldo = sueldo * 1.10 WHERE id_cargo = 3;` que afecta a **13 filas**:
      - Con `FOR EACH ROW`: el trigger se ejecuta **13 veces** (con `NEW` y `OLD` de cada fila).
      - Con `FOR EACH STATEMENT`: el trigger se ejecuta **1 sola vez** (no existen `NEW` ni `OLD`, pero es la **única** granularidad permitida para **`TRUNCATE`** y para registrar eventos globales masivos).
    - *Caso límite `0 filas`:* un `UPDATE ... WHERE id = -999` que afecta `0` filas ejecuta un trigger `FOR EACH ROW` **0 veces**, pero ejecuta un trigger `FOR EACH STATEMENT` **1 vez**!
- **Escena 8.3 — La Tabla Completa de Retornos y Disponibilidad de `NEW` / `OLD` (Foco Crítico de Examen Libre):**
  - **Disponibilidad exacta de `NEW` y `OLD`:**
    - `INSERT`: existe `NEW`, **`OLD` es `NULL`** (leer `OLD.sueldo` en `INSERT` o usar un `IF` sin chequear `TG_OP` falla!).
    - `UPDATE`: existen **ambos** (`OLD` = antes, `NEW` = después).
    - `DELETE`: existe `OLD`, **`NEW` es `NULL`** (error mortal de parcial: hacer `RETURN NEW;` en un `BEFORE DELETE` equivale a `RETURN NULL;` y **cancela silenciosamente el borrado sin dar error**!).
  - **Matriz completa de retornos con consecuencia real:**
    1. `BEFORE INSERT / UPDATE` + `RETURN NEW;` → continúa y guarda `NEW` (con cualquier modificación que le hayas hecho).
    2. `BEFORE DELETE` + `RETURN OLD;` → continúa y borra la fila.
    3. `BEFORE (cualquier DML)` + **`RETURN NULL;`** → **cancela la operación sobre esa fila en silencio** (sin lanzar error — útil en particionamiento por herencia, peligroso si fue por accidente).
    4. `AFTER (cualquier DML)` + `RETURN NULL;` → el valor de retorno se ignora (por convención se escribe `RETURN NULL;`).
    5. `RAISE EXCEPTION '...'` en `BEFORE` o `AFTER` → aborta **toda la sentencia y revierte la transacción actual**.
- **Escena 8.4 — Mapa Completo de Variables Especiales `TG_*` (con 1 Ejemplo Real Cada Una):**
  - `TG_OP` (`'INSERT'`, `'UPDATE'`, `'DELETE'`, `'TRUNCATE'`).
  - `TG_TABLE_NAME` / `TG_RELNAME` (nombre de la tabla que disparó — permite reutilizar **1 sola función en 2 tablas distintas**, ej. `compra` y `tratamiento`).
  - `TG_WHEN` (`'BEFORE'`, `'AFTER'`, `'INSTEAD OF'`).
  - `TG_LEVEL` (`'ROW'`, `'STATEMENT'`).
  - `TG_NAME` (nombre del trigger activo), `TG_TABLE_SCHEMA` (esquema), `TG_NARGS` y `TG_ARGV[0]` (parámetros opcionales pasados en `CREATE TRIGGER ... EXECUTE FUNCTION fn('arg')`).
  - `TG_TAG` (exclusiva de **Event Triggers DDL**: `'CREATE TABLE'`, `'ALTER TABLE'`, `'DROP TABLE'`).
- **Escena 8.5 — Trampa del `NULL`: `IS DISTINCT FROM` vs `<>` + `UPDATE OF col` + Cláusula `WHEN`:**
  - Demostración con los **5 casos posibles de comparación de sueldos** (`OLD.sueldo` vs `NEW.sueldo`):
    1. `100` vs `200` → `<>` da `TRUE` | `IS DISTINCT FROM` da `TRUE`.
    2. `100` vs `100` → `<>` da `FALSE` | `IS DISTINCT FROM` da `FALSE`.
    3. **`NULL` vs `200` (el bug silencioso!)** → `NULL <> 200` da **`NULL`** (el `IF` lo trata como **FALSO** y **NO audita el cambio!!**) | `NULL IS DISTINCT FROM 200` da **`TRUE`** (audita perfecto!).
    4. **`200` vs `NULL`** → `200 <> NULL` da **`NULL`** (falla) | `200 IS DISTINCT FROM NULL` da **`TRUE`** (funciona!).
    5. **`NULL` vs `NULL`** → `NULL IS DISTINCT FROM NULL` da **`FALSE`** (no hubo cambio real, no dispara auditoría basura).
  - Diferencia entre **`AFTER UPDATE OF sueldo`** (ni siquiera llama al trigger si actualizás `id_cargo`, pero **sí** lo llama si hacés `UPDATE empleado SET sueldo = sueldo;` con el mismo valor!) y combinarlo con `WHEN (OLD.sueldo IS DISTINCT FROM NEW.sueldo)` o `IF OLD.sueldo IS DISTINCT FROM NEW.sueldo` adentro.
- **Escena 8.6 — `CHECK` vs Triggers, Recursividad Infinita, Orden de Disparo y Costo de Rendimiento:**
  - **Prioridad de diseño (`CHECK` vs Trigger):**
    - Regla que solo mira columnas de la misma fila (`costo > 0`) → **`CHECK` es más rápido y declarativo**.
    - Regla que necesita **consultar otra tabla** (`JOIN` con `laboratorio`), usar `CURRENT_DATE` dinámico, comparar `OLD` vs `NEW` o escribir auditoría → **obligatoriamente Trigger**.
  - **Recursividad infinita:** un trigger `AFTER UPDATE` sobre `empleado` que vuelve a hacer `UPDATE empleado ...` se llama a sí mismo hasta romper la pila (`stack depth limit exceeded`) — cómo cortarla usando `pg_trigger_depth() < 1` o cambiando a `BEFORE` asignando `NEW.col := ...`.
  - **Orden alfabético:** si hay varios triggers del mismo momento (`BEFORE`) en una misma tabla, PostgreSQL los ejecuta en **orden alfabético por nombre** (`tgr_01_...` antes que `tgr_02_...`).
  - **Comandos de gestión:** `ALTER TRIGGER ... RENAME TO ...`, `ALTER TABLE ... DISABLE/ENABLE TRIGGER ...`, `DROP TRIGGER IF EXISTS ... ON tabla;`.

### Bloque 2 — Event Triggers (DDL) y Universo Completo de Auditorías de Bases de Datos
- **Escena 8.7 — Event Triggers (Auditoría y Control de DDL):**
  - Diferencia con Triggers DML: no están atados a una tabla sino a **toda la base de datos** (`CREATE EVENT TRIGGER ... ON ddl_command_end` / `ddl_command_start` / `sql_drop`).
  - La función devuelve **`RETURNS event_trigger`** y usa `TG_TAG` + `pg_event_trigger_ddl_commands()`.
  - **Ejemplo 1:** auditar quién ejecutó `CREATE TABLE`, `ALTER TABLE` o `DROP TABLE` grabando `CURRENT_USER`, `NOW()`, `TG_TAG`.
  - **Ejemplo 2:** bloquear `DROP TABLE` en horario laboral lanzando `RAISE EXCEPTION`.
- **Escena 8.8 — Los 4 Mecanismos Oficiales de Auditoría en PostgreSQL (Cuadro Comparativo Completo del Quiz 3):**
  - Comparación progresiva en 5 dimensiones (**qué captura**, **si captura `SELECT`**, **si tiene `OLD`/`NEW`**, **facilidad de consulta por SQL**, **si modifica la BD**) con 1 caso de uso ideal para cada uno:
    1. **Triggers DML:** captura `INSERT`/`UPDATE`/`DELETE`/`TRUNCATE` con valores exactos `OLD`/`NEW`, consultable con `SELECT` sobre `audita_*`, **NO captura `SELECT`** ni DDL, modifica la estructura de la BD.
    2. **Event Triggers:** captura **DDL** (`CREATE`/`ALTER`/`DROP`), consultable por SQL, NO captura DML ni `SELECT`.
    3. **Logs nativos del motor (`postgresql.conf` → `log_statement = 'all' / 'ddl' / 'mod'`):** captura todo (incluso `SELECT` y conexiones) sin tocar tablas de la BD, pero se guarda en archivos de texto plano (difícil de consultar por SQL y sin `OLD`/`NEW`).
    4. **`pgAudit` (extensión oficial):** auditoría de cumplimiento empresarial detallada a nivel de sesión u objeto (incluyendo `SELECT` sobre tablas sensibles como historia clínica), granular, sin disparadores manuales en cada tabla.
- **Escena 8.9 — Auditoría por Aplicación vs por Triggers + Planificación y Metodologías de Auditoría:**
  - **Auditoría por Aplicación** (control en el backend/SPs — falla si alguien entra por consola SQL) vs **Auditoría por Triggers** (vive dentro del motor, imposible de saltear).
  - **Objetivos de control:** Integridad de datos, Mitigación de riesgos (ej. `SQL Injection`, `Buffer Overflow`, accesos indebidos) y Seguridad/Trazabilidad legal.
  - **Las 4 Etapas de Planificación de una Auditoría** + **2 Metodologías Oficiales:**
    - **Metodología Tradicional:** basada en listas de control (**checklists**) fijas predefinidas.
    - **Metodología de Evaluación de Riesgos:** prioriza objetivos de control según probabilidad e impacto en activos críticos/sensibles.
  - **Los 3 Focos de Recopilación de Evidencia:** **Sentencias SQL** (qué se ejecutó), **Privilegios** (quién puede hacer qué) y **Objetos** (cambios de estructura/esquema).

### Bloque 3 — Los 6 Escenarios Universales de Triggers en Examen (1 Ejemplo Completo Cada Uno)
- **Escena 8.10 — Los 6 Patrones Maestros de Triggers:**
  1. **Escenario 1 — Validación `BEFORE` simple y con `JOIN` externo:** bloquear `costo <= 0`, fechas futuras (`> CURRENT_DATE`) o compras al laboratorio prohibido `'GRUNENTHAL S.A.'` (SP 1T, 2T, 2da Rec 2026).
  2. **Escenario 2 — `BEFORE DELETE` en cascada manual y desvinculación (`SET NULL`):** respaldar en `pais_borrado`, actualizar `persona SET id_ciudad = NULL` sin perder personas, borrar ciudades/provincias hijas antes del país padre y cerrar con **`RETURN OLD;`** (Rec SP 2026 y `fn_borrar()` Quiz 3).
  3. **Escenario 3 — Auditoría `AFTER` con `UPDATE OF`, `IS DISTINCT FROM` y doble fila (`antes`/`después`):** grabar `registro insertado`, par `antes update`/`después update` solo si el sueldo realmente cambió, y `registro borrado` (SP 1T y SP 2T).
  4. **Escenario 4 — `AFTER` acumulador con `UPSERT` y auto-borrado:** comisión `5%` en `comision_estudios` — si existe suma, si no inserta, al borrar resta y si el saldo llega a `<= 0` elimina la fila (2da Rec SP 2026).
  5. **Escenario 5 — Una sola función compartida por 2 tablas (`TG_TABLE_NAME`):** `fn_stock()` disparada por `compra` (`+cantidad` / `±diferencia`) y por `tratamiento` (`-dosis::int` / `+dosis::int`) actualizando `medicamento.stock` (Rec SP 2026).
  6. **Escenario 6 — `TRUNCATE` (`FOR EACH STATEMENT`) + Event Trigger DDL (`TG_TAG`):** `aud_eventos_criticos` (Quiz 3 P8).

---

## PARTE B — VIDEO 8B: PRÁCTICA, CRITERIOS DE EXAMEN Y pgAdmin 4 REAL

**Slug sugerido:** `bd2_u8_b_practica_examen_pgadmin`  
**Capturas reales disponibles:** `20` PNGs limpios en `06_P2_U8_Triggers_y_Auditorias\assets\raw\paso_01.png`–`paso_20.png` (NO se re-graban).  
**Duración estimada:** `14–18 min`
- **Acto 1:** Criterio universal aplicado a **todas las variantes 2026 (1T, 2T, Rec 1, Rec 2)** y **Quiz 3 (P1–P14 completas)**.
- **Acto 2:** Recorrido real en **pgAdmin 4** (`paso_01` a `paso_20`) con `seek-safe-camera-rig` + recuadros discretos `2px`: `tgr_valida_internacion` (`BEFORE`, bloqueando `costo = 0` y fecha futura `'2027-10-31'` y habilitando casos válidos), `tgr_audita_empleado` (`AFTER`, `IS DISTINCT FROM`), matriz completa de pruebas (`INSERT`, **2 controles NO-disparo**, `UPDATE` real de sueldo, `DELETE`), exactas `4` filas verificadas en `public.audita_emp` y consulta a `information_schema.triggers`.
