# Parcial 2 · Unidad 8 — Triggers y Auditorías

## 1. Fundamentos y Teoría Completa (Nivel Examen Libre · Sin Resúmenes)

**Puente de origen:** En las Unidades 6 y 7 aprendiste a encapsular reglas en `PROCEDURE` y `FUNCTION`, pero ambos dependen de que alguien los llame explícitamente (`CALL` o `SELECT`). Si un usuario o script entra directo por consola y ejecuta un `UPDATE` o `DELETE`, esas validaciones quedan totalmente salteadas.

**El problema central:** Las reglas inviolables del negocio (impedir costos negativos, fechas futuras o compras a laboratorios prohibidos) y las auditorías forenses (registrar quién cambió un sueldo, cuándo, y cuánto valía antes y después) deben dispararse **automáticamente dentro del motor** ante cada evento DML o DDL.

### 1.1. Arquitectura de Triggers DML: Modelo ECA, 2 Pasos, Momentos y Granularidad

**Modelo ECA (`Evento → Condición → Acción`) y creación en 2 pasos:** En PostgreSQL un trigger siempre se construye en dos objetos separados:
1. La **función trigger** (`CREATE FUNCTION fn_...() RETURNS TRIGGER LANGUAGE plpgsql AS $$ ... $$;`), que **siempre lleva paréntesis vacíos** (si recibe argumentos extra llegan por `TG_ARGV[]`).
2. El **disparador asociado a una tabla** (`CREATE TRIGGER tgr_... BEFORE|AFTER evento ON tabla FOR EACH ROW|STATEMENT EXECUTE FUNCTION fn_...();`). Una misma función puede ser reutilizada por varios triggers en distintas tablas, y una tabla puede tener varios triggers para el mismo evento (se ejecutan en **orden alfabético por nombre**).

**Los 3 Momentos de Disparo (con contraejemplos):**
1. **`BEFORE`:** Corre **antes** de grabar en disco. Sirve para **validar y abortar** (`RAISE EXCEPTION`), **normalizar/modificar `NEW`** (ej. `NEW.apellido := UPPER(TRIM(NEW.apellido));`), o **cancelar silenciosamente** (`RETURN NULL;`).
2. **`AFTER`:** Corre **después** de que la fila ya pasó `PK`, `FK`, `CHECK` y quedó escrita. Es el momento obligatorio para **auditoría** (jamás auditar en `BEFORE`, porque si luego falla una `FK` o otro trigger altera `NEW`, registrarías datos falsos) y para **actualizar tablas derivadas** (`stock`, `comisiones`). **Contraejemplo clave:** asignar `NEW.sueldo := 999;` dentro de un **`AFTER`** **no modifica la fila** porque ya fue escrita en disco.
3. **`INSTEAD OF`:** Exclusivo para **Vistas (`VIEW`)** no actualizables directamente (`FOR EACH ROW`): reemplaza el `INSERT`/`UPDATE`/`DELETE` sobre la vista por operaciones reales sobre sus tablas base.

**Granularidad `FOR EACH ROW` vs `FOR EACH STATEMENT` (con caso límite `0` filas):**
- **`FOR EACH ROW`:** Se ejecuta **1 vez por cada fila afectada** y dispone de `NEW` y `OLD`. Si un `UPDATE empleado SET sueldo = sueldo * 1.10 WHERE id_cargo = 3;` modifica `13` empleados, corre **`13` veces**; si afecta **`0` filas**, corre **`0` veces**.
- **`FOR EACH STATEMENT` (por defecto si se omite):** Se ejecuta **1 sola vez por sentencia SQL**, sin `NEW` ni `OLD`. Es la **única** granularidad admitida para **`TRUNCATE`** y resulta muy eficiente en auditorías masivas. **Caso límite clave:** incluso si un `UPDATE ... WHERE id = -999` afecta **`0` filas**, un trigger `FOR EACH STATEMENT` igual se ejecuta **`1` vez**!

### 1.2. Disponibilidad de `NEW`/`OLD`, Tabla de Retornos y Variables `TG_*`

**Disponibilidad exacta de `NEW` y `OLD`:**
- **`INSERT`:** existe `NEW`, **`OLD` es `NULL`** (leer `OLD.sueldo` sin chequear `TG_OP` falla).
- **`UPDATE`:** existen **ambos** (`OLD` = antes, `NEW` = después).
- **`DELETE`:** existe `OLD`, **`NEW` es `NULL`** (**trampa mortal:** escribir `RETURN NEW;` en un `BEFORE DELETE` equivale a devolver `NULL` y **cancela silenciosamente todos los borrados sin lanzar error**!).

| Momento | Operación | Retorno | Efecto exacto en PostgreSQL |
| :--- | :--- | :--- | :--- |
| **`BEFORE`** | `INSERT` / `UPDATE` | **`RETURN NEW;`** | Permite la operación (conservando cualquier cambio hecho a `NEW`). |
| **`BEFORE`** | `DELETE` | **`RETURN OLD;`** | Permite que la fila sea eliminada. |
| **`BEFORE`** | Cualquiera | **`RETURN NULL;`** | **Cancela silenciosamente** esa fila sin lanzar error (útil en particionamiento, fatal si es por descuido). |
| **`AFTER`** | Cualquiera | **`RETURN NULL;`** | El motor ignora el retorno porque el cambio ya se aplicó. |
| **`BEFORE` o `AFTER`** | Cualquiera | **`RAISE EXCEPTION`** | Aborta toda la sentencia y revierte la transacción actual (`SQL state: P0001`). |

**Todas las variables especiales `TG_*`:** `TG_OP` (`'INSERT'`, `'UPDATE'`, `'DELETE'`, `'TRUNCATE'`), `TG_TABLE_NAME` / `TG_RELNAME` (nombre de la tabla origen — clave para compartir **1 sola función entre `compra` y `tratamiento`**), `TG_WHEN` (`'BEFORE'`/`'AFTER'`), `TG_LEVEL` (`'ROW'`/`'STATEMENT'`), `TG_NAME`, `TG_TABLE_SCHEMA`, `TG_NARGS` / `TG_ARGV[]`, y **`TG_TAG`** (exclusiva de **Event Triggers DDL**: `'CREATE TABLE'`, `'ALTER TABLE'`, `'DROP TABLE'`).

### 1.3. La Trampa del `NULL`: `IS DISTINCT FROM` vs `<>` + `CHECK` vs Triggers + Recursividad

**Los 5 casos posibles de `OLD.sueldo` vs `NEW.sueldo`:**

| `OLD.sueldo` | `NEW.sueldo` | `OLD <> NEW` | `OLD IS DISTINCT FROM NEW` | Qué ocurre en la auditoría |
| :---: | :---: | :---: | :---: | :--- |
| `100` | `200` | `TRUE` | `TRUE` | Ambos auditan el cambio. |
| `100` | `100` | `FALSE` | `FALSE` | Ninguno dispara auditoría (mismo valor). |
| **`NULL`** | **`200`** | **`NULL` (Falso!)** | **`TRUE`** | **`<>` PIERDE la auditoría en silencio**; `IS DISTINCT FROM` audita perfecto. |
| **`200`** | **`NULL`** | **`NULL` (Falso!)** | **`TRUE`** | **`<>` PIERDE la auditoría en silencio**; `IS DISTINCT FROM` audita perfecto. |
| **`NULL`** | **`NULL`** | `NULL` (Falso) | **`FALSE`** | No hubo cambio real: no dispara auditoría basura. |

**`UPDATE OF sueldo` vs comparación real:** Declarar `AFTER UPDATE OF sueldo` evita invocar el trigger cuando modificás otra columna (ej. `id_cargo`), pero **sí** se dispara si alguien ejecuta `UPDATE empleado SET sueldo = sueldo;` con el mismo monto. Combinar `UPDATE OF sueldo` + `IF OLD.sueldo IS DISTINCT FROM NEW.sueldo` blinda ambos frentes.

**`CHECK` vs Triggers y Recursividad infinita:**
- Si la regla solo evalúa columnas de la misma fila (`costo > 0`), un **`CHECK`** nativo es más rápido; si exige consultar **otra tabla** (`JOIN` con `laboratorio`), usar `CURRENT_DATE`, comparar `OLD` vs `NEW` o registrar auditoría, es obligatorio un **Trigger**.
- **Recursividad infinita:** Si un trigger `AFTER UPDATE` sobre `empleado` vuelve a ejecutar `UPDATE empleado ...`, entra en bucle infinito hasta `stack depth limit exceeded`. Se evita modificando `NEW` en un `BEFORE`, o cortando con `IF pg_trigger_depth() > 1 THEN RETURN NULL; END IF;`.
- **Gestión DDL:** `ALTER TRIGGER ... RENAME TO ...`, `ALTER TABLE ... DISABLE/ENABLE TRIGGER ...`, `DROP TRIGGER IF EXISTS ... ON tabla;`.

### 1.4. Event Triggers (DDL), Los 4 Mecanismos de Auditoría y Metodologías Oficiales

**Event Triggers (DDL):** No viven en una tabla sino a nivel **base de datos** (`CREATE EVENT TRIGGER ... ON ddl_command_end` / `ddl_command_start` / `sql_drop`), su función retorna **`RETURNS event_trigger`** y usa **`TG_TAG`** para auditar o bloquear `CREATE TABLE`, `ALTER TABLE` o `DROP TABLE`. No tienen `NEW` ni `OLD`.

**Cuadro Maestro de los 4 Mecanismos de Auditoría en PostgreSQL (Quiz 3):**

| Mecanismo | ¿Qué eventos captura? | ¿Captura `SELECT`? | ¿Tiene `OLD`/`NEW`? | ¿Consultable por SQL? | ¿Modifica estructura BD? |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Triggers DML** | `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE` | **No** | **Sí** (`ROW`) | **Sí** (`audita_*`) | **Sí** (tablas + triggers) |
| **Event Triggers** | DDL (`CREATE`, `ALTER`, `DROP`) | **No** | **No** | **Sí** | **Sí** (event trigger) |
| **Logs (`postgresql.conf`)** | Conexiones, DDL, DML y `SELECT` (`log_statement`) | **Sí** | **No** | No (archivos texto) | **No** |
| **`pgAudit` (extensión)** | Auditoría granular por sesión/objeto (`SELECT`, DML, DDL, `EXECUTE`) | **Sí** | **No** | Parcial (logs estructurados) | **No** (solo extensión) |

**Auditoría por Aplicación vs por Triggers, Planificación y Metodologías:** La auditoría por aplicación falla si alguien modifica datos directo en `psql`/pgAdmin; la auditoría por triggers vive en el motor y es ineludible. Una auditoría formal persigue **Integridad**, **Mitigación de riesgos** (`SQL Injection`, `Buffer Overflow`) y **Seguridad**, aplicando las **4 etapas de planificación**, eligiendo entre metodología **Tradicional** (lista de control fija) o de **Evaluación de riesgos** (objetivos de control por criticidad) y recopilando evidencia en 3 focos: **Sentencias SQL**, **Privilegios** y **Objetos**.

## 2. Criterio Reutilizable de Examen (Cómo Resolver Cualquier Variante)

### 2.1. Tabla de decodificación del enunciado

| Frase disparadora del enunciado | Qué significa / Regla oculta | Qué tenés que escribir |
| :--- | :--- | :--- |
| **"impedir que ocurra la operación y terminar"** | Validación previa que aborta la sentencia. | **`BEFORE INSERT OR UPDATE`** + `RAISE EXCEPTION` + `RETURN NEW;`. |
| **"auditar cada vez que se inserte, borre o modifique"** | Registro histórico posterior al cambio. | **`AFTER INSERT OR DELETE OR UPDATE OF col`** + `INSERT INTO audita_...`. |
| **"solo cuando modifique sueldo por valor distinto"** | Evitar disparos inútiles y manejar `NULL` correctamente. | `AFTER UPDATE OF sueldo` + **`IF OLD.sueldo IS DISTINCT FROM NEW.sueldo THEN`**. |
| **"guardar antes y después del update"** | Doble `INSERT` en la misma rama `UPDATE`. | Primero con **`OLD.*`** (`'antes update'`) y luego con **`NEW.*`** (`'después update'`). |
| **"reutilice la misma función para 2 tablas"** | Leer dinámicamente el origen. | Usar **`TG_TABLE_NAME`** / **`TG_RELNAME`**. |

### 2.2. Matriz de variantes 2026

| Examen | Trigger `a)` (Validación `BEFORE`) | Trigger `b)` (Auditoría `AFTER`) |
| :--- | :--- | :--- |
| **SP 2026 (1T — Modelo)** | `internacion`: impedir `fecha_inicio > CURRENT_DATE` o `costo <= 0`. | `audita_emp` sobre `empleado` (solo dispara `UPDATE` si cambia **`sueldo`**). |
| **SP 2026 (2T)** | `estudio_realizado`: impedir `fecha > CURRENT_DATE` o `precio <= 0`. | `audita_med` sobre `medicamento` (solo dispara `UPDATE` si cambia **`precio`**). |
| **Rec SP 2026 (1ra Rec)** | `BEFORE DELETE` en `pais`: respaldo en `pais_borrado` + `persona SET id_ciudad = NULL` + borrado de hijas (`RETURN OLD;`). | **1 sola función `fn_stock()`** compartida por 2 triggers (`compra` y `tratamiento`) vía **`TG_TABLE_NAME`** para actualizar `medicamento.stock`. |
| **2da Rec SP 2026** | `BEFORE INSERT OR UPDATE` en `compra`: `JOIN` a `medicamento`/`laboratorio` bloqueando `'GRUNENTHAL S.A.'`. | `AFTER` acumulador en `comision_estudios` (`5%` con `UPSERT`, resta al borrar y auto-elimina si llega a `<= 0`). |

### 2.3. Trampas eliminatorias de la cátedra

**Trampa 1 — Usar `<>` en lugar de `IS DISTINCT FROM`:** Si `OLD.sueldo` es `NULL` y `NEW.sueldo` es `500`, `NULL <> 500` evalúa **`NULL` (falso)** en SQL y **no se audita el cambio**. **`IS DISTINCT FROM`** trata `NULL` correctamente como distinto de cualquier número.

**Trampa 2 — Olvidar `RETURN NEW;` en un `BEFORE`:** Hace que los `INSERT`/`UPDATE` válidos no se guarden aunque tampoco arrojen error.

**Trampa 3 — Crear el trigger como `PROCEDURE` o con `RETURNS void`:** La función de un trigger **siempre** se crea con `CREATE FUNCTION ... RETURNS TRIGGER` (`EXECUTE FUNCTION ...`).

**Trampa 4 — Confundir Triggers DML con Event Triggers DDL:** Los **Event Triggers** reaccionan únicamente a eventos DDL (`CREATE`, `ALTER`, `DROP`) y no tienen variables `NEW`/`OLD`.

## 3. Conexión con los Quizzes Oficiales 2026

**Fuente oficial:** `Quiz 3 (Triggers - Auditorias) - 2026 - 1er turno` (`14` preguntas).

| Pregunta | Qué evalúa el Quiz 3 2026 | Respuesta correcta oficial |
| :--- | :--- | :--- |
| **P1** | Reglas generales de triggers. | Un trigger se asocia a **una sola tabla**; una función puede ser llamada por **diferentes triggers**; una tabla puede tener varios triggers para el mismo evento. |
| **P2** | Completar `fn_borrar()`. | `RETURNS TRIGGER`, `DELETE ... WHERE id = OLD.id`, `RETURN OLD;`, `BEFORE DELETE ON medicamento FOR EACH ROW`. |
| **P4 y P5** | Event Triggers vs Triggers DML vs Logs vs `pgAudit`. | Event Triggers auditan **DDL** (`CREATE`/`ALTER`/`DROP`), sin `NEW`/`OLD`. Triggers DML auditan `INSERT`/`UPDATE`/`DELETE` con `NEW`/`OLD`. `pgAudit` y Logs auditan incluso `SELECT`. |
| **P6** | Tabla de retornos `BEFORE`/`AFTER`. | `BEFORE INSERT/UPDATE` → `RETURN NEW`; `BEFORE DELETE` → `RETURN OLD`; `BEFORE` + `RETURN NULL` cancela silenciosamente; `AFTER` → `RETURN NULL`. |
| **P7, P10, P11, P14** | Metodologías y planificación de auditoría. | **Tradicional** (lista de control) vs **Evaluación de riesgos** (objetivos de control). |
| **P8** | Completar `aud_eventos_criticos`. | `RETURNS TRIGGER`, `DEFAULT`, `NOW()`, `USER`, `TG_TABLE_NAME`, `TG_OP`, `AFTER TRUNCATE ... FOR EACH STATEMENT`. |
| **P9** | Logs y `TG_TAG`. | `TG_TAG` devuelve `CREATE TABLE`/`ALTER TABLE`/`DROP TABLE`; `pgAudit` registra `SELECT`, DML, DDL y `EXECUTE`. |
| **P12 y P13** | Variables y `ROW` vs `STATEMENT`. | `NEW`, `TG_WHEN`, `TG_RELNAME`, `TG_NARGS`; `FOR EACH ROW` tiene `OLD`/`NEW` y audita cambios por fila; `FOR EACH STATEMENT` es más eficiente en operaciones masivas. |

## 4. Resolución del Ejercicio Modelo de Parcial

### [Segundo Parcial 2026 — 1er Turno] — Ejercicio N° 3: Trigger

> [!example] **Enunciado**
> **a)** Escriba un trigger que se dispare cada vez que se inserte o modifique una `internacion`. Si la `fecha_inicio` es posterior a la fecha del sistema o el `costo` es cero o negativo el trigger debe impedir que ocurra la operación y terminar la ejecución, de lo contrario el trigger no debe realizar ninguna acción, es decir, debe permitir la operación.
>
> **b)** Escriba un trigger para auditar la tabla `empleado`, cada vez que se inserte, borre o modifique un registro, se debe insertar un registro en una nueva tabla llamada `audita_emp`, la misma debe tener todos campos de la tabla `empleado`, además de la `operacion`, `usuario`, `fecha`, `hora` y `observación`. El trigger debe dispararse con cualquier `insert` o `delete` y debe guardar en el campo observación `"registro insertado"` o `"registro borrado"`, según corresponda, en el caso de `update` solo se debe disparar cuando se modifique el campo `sueldo` por un valor distinto, en ese caso se deben insertar en la tabla los registro antes de la modificación y después de la modificación, el campo observación debe decir `"antes update"` y `"después update"` según corresponda.

> [!warning] **Diferencias verificadas con `hospital_guia` (PostgreSQL 18)**
> - La fecha del sistema es **`2026-12-28`**, por lo que la prueba de fecha futura usa **`'2027-10-31'`** para disparar realmente el bloqueo.
> - En `hospital_guia`, `public.empleado` tiene **5 columnas** (`id_empleado`, `fechaingreso`, `sueldo`, `id_especialidad`, `id_cargo`, sin `fecha_baja`), y `empleado.id_empleado` tiene FK hacia `persona.id_persona` (por eso el test inserta primero `persona` `200000` y al final la limpia).

#### SQL completo ejecutado en `hospital_guia`

```sql
-- a) Validación BEFORE en internacion
CREATE OR REPLACE FUNCTION public.fn_valida_internacion()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.fecha_inicio > CURRENT_DATE THEN
        RAISE EXCEPTION 'Fecha inicio (%) posterior a hoy.', NEW.fecha_inicio;
    END IF;
    IF NEW.costo <= 0 THEN
        RAISE EXCEPTION 'Costo debe ser > 0. Ingresado: %', NEW.costo;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER tgr_valida_internacion
BEFORE INSERT OR UPDATE ON public.internacion
FOR EACH ROW
EXECUTE FUNCTION public.fn_valida_internacion();

-- b) Auditoría AFTER en empleado
CREATE TABLE public.audita_emp (
    id_empleado integer,
    fechaingreso date,
    sueldo numeric(9,2),
    id_especialidad integer,
    id_cargo integer,
    operacion varchar(20),
    usuario varchar(50),
    fecha date,
    hora time,
    observacion varchar(50)
);

CREATE OR REPLACE FUNCTION public.fn_audita_empleado()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.audita_emp VALUES (
            NEW.id_empleado, NEW.fechaingreso, NEW.sueldo,
            NEW.id_especialidad, NEW.id_cargo,
            TG_OP, CURRENT_USER, CURRENT_DATE, CURRENT_TIME,
            'registro insertado');
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        INSERT INTO public.audita_emp VALUES (
            OLD.id_empleado, OLD.fechaingreso, OLD.sueldo,
            OLD.id_especialidad, OLD.id_cargo,
            TG_OP, CURRENT_USER, CURRENT_DATE, CURRENT_TIME,
            'registro borrado');
        RETURN OLD;
    ELSIF TG_OP = 'UPDATE' THEN
        IF OLD.sueldo IS DISTINCT FROM NEW.sueldo THEN
            INSERT INTO public.audita_emp VALUES (
                OLD.id_empleado, OLD.fechaingreso, OLD.sueldo,
                OLD.id_especialidad, OLD.id_cargo,
                TG_OP, CURRENT_USER, CURRENT_DATE, CURRENT_TIME,
                'antes update');
            INSERT INTO public.audita_emp VALUES (
                NEW.id_empleado, NEW.fechaingreso, NEW.sueldo,
                NEW.id_especialidad, NEW.id_cargo,
                TG_OP, CURRENT_USER, CURRENT_DATE, CURRENT_TIME,
                'después update');
        END IF;
        RETURN NEW;
    END IF;
END;
$$;

CREATE TRIGGER tgr_audita_empleado
AFTER INSERT OR DELETE OR UPDATE OF sueldo ON public.empleado
FOR EACH ROW
EXECUTE FUNCTION public.fn_audita_empleado();
```

## 5. Paso a Paso Real en pgAdmin 4 (20 Capturas Atómicas)

#### Paso 01 — Confirmar estado inicial (`0` triggers en `public`)
Consultar `information_schema.triggers` (`1`): **`Total rows: 0`** (`2`).
![Paso 01 — Sin triggers previos](./assets/raw/paso_01.png)

#### Paso 02 — Crear función `fn_valida_internacion()`
Ejecutar `CREATE OR REPLACE FUNCTION ... RETURNS TRIGGER` (`1`). `Messages` confirma **`CREATE FUNCTION`** (`2`).
![Paso 02 — Función de validación](./assets/raw/paso_02.png)

#### Paso 03 — Asociar trigger `tgr_valida_internacion` (`BEFORE`)
Ejecutar `CREATE TRIGGER tgr_valida_internacion BEFORE INSERT OR UPDATE` (`1`). `Messages`: **`CREATE TRIGGER`** (`2`).
![Paso 03 — Creación trigger validación](./assets/raw/paso_03.png)

#### Paso 04 — Confirmar en Object Explorer (`internacion → Triggers (1)`)
Expandir `internacion → Triggers (1)` (`1`) → **`tgr_valida_internacion → fn_valida_internacion()`** (`2`).
![Paso 04 — Trigger en árbol internacion](./assets/raw/paso_04.png)

#### Paso 05 — Bloqueo 1: **`costo = 0`**
Ejecutar `UPDATE` con `costo = 0` (`1`). `Messages` bloquea: **`ERROR: Costo debe ser > 0. Ingresado: 0.00`** (`2`).
![Paso 05 — Bloqueo costo cero](./assets/raw/paso_05.png)

#### Paso 06 — Bloqueo 2: **fecha futura (`'2027-10-31'`)**
Ejecutar `UPDATE` con fecha futura (`1`). `Messages` bloquea: **`ERROR: Fecha inicio (2027-10-31) posterior a hoy.`** (`2`).
![Paso 06 — Bloqueo fecha futura](./assets/raw/paso_06.png)

#### Paso 07 — Operación válida 1: **`costo = 10`**
Ejecutar `UPDATE` con `costo = 10` (`1`). `Messages`: **`UPDATE 1`** (`2`).
![Paso 07 — Update válido costo](./assets/raw/paso_07.png)

#### Paso 08 — Operación válida 2: **`fecha_inicio = '2026-05-31'`**
Ejecutar `UPDATE` con fecha válida (`1`). `Messages`: **`UPDATE 1`** (`2`).
![Paso 08 — Update válido fecha](./assets/raw/paso_08.png)

#### Paso 09 — Crear tabla de auditoría `public.audita_emp`
Crear la tabla con las columnas reales de `empleado` + metadata (`1`). `Messages`: **`CREATE TABLE`** (`2`).
![Paso 09 — Tabla audita_emp](./assets/raw/paso_09.png)

#### Paso 10 — Crear función `fn_audita_empleado()` (`IS DISTINCT FROM`)
Ejecutar la función con `INSERT` (`1`), `UPDATE` doble (`antes update` / `después update` usando `IS DISTINCT FROM`) (`2`) y `DELETE`. `Messages`: **`CREATE FUNCTION`** (`3`).
![Paso 10 — Función auditoría](./assets/raw/paso_10.png)

#### Paso 11 — Asociar trigger `tgr_audita_empleado` (`AFTER`)
Ejecutar `CREATE TRIGGER tgr_audita_empleado AFTER INSERT OR DELETE OR UPDATE OF sueldo` (`1`). `Messages`: **`CREATE TRIGGER`** (`2`).
![Paso 11 — Trigger auditoría](./assets/raw/paso_11.png)

#### Paso 12 — Confirmar en Object Explorer (`empleado → Triggers (1)`)
Expandir `empleado → Triggers (1)` (`1`) → **`tgr_audita_empleado → fn_audita_empleado()`** (`2`).
![Paso 12 — Trigger en árbol empleado](./assets/raw/paso_12.png)

#### Paso 13 — Prueba 1: **`INSERT`** en `empleado` (`200000`, `sueldo = 900000`)
Insertar `persona (200000)` y `empleado (200000)` (`1`). `Messages`: **`INSERT 0 1`** (`2`).
![Paso 13 — Test INSERT empleado](./assets/raw/paso_13.png)

#### Paso 14 — Control NO-disparo 1: **`UPDATE` sin tocar `sueldo`**
Ejecutar `UPDATE public.empleado SET id_cargo = 394` (`1`). `Messages`: **`UPDATE 1`** (`2`), sin agregar filas en `audita_emp`.
![Paso 14 — Control sin sueldo](./assets/raw/paso_14.png)

#### Paso 15 — Control NO-disparo 2: **`UPDATE` con mismo sueldo (`900000`)**
Ejecutar `UPDATE ... SET sueldo = 900000` (`1`). `Messages`: **`UPDATE 1`** (`2`), `IS DISTINCT FROM` da `FALSE` y no audita ruido.
![Paso 15 — Control mismo sueldo](./assets/raw/paso_15.png)

#### Paso 16 — Prueba 4: **`UPDATE` real de sueldo (`900000 → 391000`)**
Ejecutar `UPDATE ... SET sueldo = 391000` (`1`). `Messages`: **`UPDATE 1`** (`2`), generando `antes update` + `después update`.
![Paso 16 — Cambio real de sueldo](./assets/raw/paso_16.png)

#### Paso 17 — Prueba 5: **`DELETE`** de `empleado` (`200000`)
Ejecutar `DELETE FROM public.empleado` y limpiar `persona` (`1`). `Messages`: **`DELETE 1`** (`2`).
![Paso 17 — Test DELETE empleado](./assets/raw/paso_17.png)

#### Paso 18 — Verificación completa de `public.audita_emp` (`SELECT *`)
Consultar todas las columnas ordenadas por `fecha, hora` (`1`). **`Data Output`** devuelve **exactamente 4 filas** (`2`).
![Paso 18 — SELECT * audita_emp](./assets/raw/paso_18.png)

#### Paso 19 — Resumen limpio de las **4 filas exactas**
Consultar las 5 columnas clave (`1`). **`Data Output`** muestra juntas (`2`): `registro insertado (900000.00)`, `antes update (900000.00)`, `después update (391000.00)` y `registro borrado (391000.00)`.
![Paso 19 — Las 4 filas exactas](./assets/raw/paso_19.png)

#### Paso 20 — Verificación final en catálogo (`information_schema.triggers`)
Consultar `information_schema.triggers` (`1`). **`Data Output`** confirma las **5 entradas** de ambos triggers (`tgr_audita_empleado` `AFTER` y `tgr_valida_internacion` `BEFORE`) (`2`).
![Paso 20 — Catálogo final de triggers](./assets/raw/paso_20.png)

## 6. Cómo Comprobar que Está Bien (Verificación Real en pgAdmin)

**Las 4 filas exactas de `public.audita_emp` (`paso_19.png`):**

| `id_empleado` | `sueldo` | `operacion` | `usuario` | `observacion` |
| :---: | :---: | :--- | :--- | :--- |
| `200000` | `900000.00` | `INSERT` | `postgres` | `registro insertado` |
| `200000` | `900000.00` | `UPDATE` | `postgres` | `antes update` |
| `200000` | `391000.00` | `UPDATE` | `postgres` | `después update` |
| `200000` | `391000.00` | `DELETE` | `postgres` | `registro borrado` |

**Triggers activos (`paso_20.png` — `information_schema.triggers`):**
- `tgr_audita_empleado` (`empleado` · `AFTER` · `INSERT`, `UPDATE`, `DELETE`)
- `tgr_valida_internacion` (`internacion` · `BEFORE` · `INSERT`, `UPDATE`)

## 7. Ficha de Producción para `MOTION GRAPHY`

| Parámetro | Valor |
| :--- | :--- |
| **Slug sugerido** | `bd2-p2-u8-triggers-y-auditorias` |
| **Resolución y FPS** | `1280×720` @ `24 fps` (capturas limpias `assets/raw/` en `1024×640` reales de pgAdmin 4 (resaltado discreto `2px` + `seek-safe-camera-rig` en HyperFrames; PROHIBIDO flechas gruesas)) |
| **Voz recomendada** | `Charon` (estilo didáctico claro, español neutro latinoamericano) |
| **Duración objetivo** | `6:00 – 7:00 min` |
| **Total de capturas reales** | `20` PNGs (`./assets/raw/paso_01.png`–`paso_20.png` y `./assets/raw/paso_01.png`–`paso_20.png`) |

### Mapa de escenas sugerido para HyperFrames

1. **Escena 1 — Fundamentos (`0:00–0:45`):** `BEFORE` vs `AFTER`, retornos (`NEW`/`OLD`/`NULL`) y `FOR EACH ROW` vs `STATEMENT`.
2. **Escena 2 — Criterio y Quiz 3 (`0:45–1:45`):** `IS DISTINCT FROM`, `TG_OP`/`TG_TABLE_NAME`, Event Triggers vs DML vs `pgAudit`.
3. **Escena 3 — Trigger `a)` de validación (`1:45–3:15`):** `paso_01` a `paso_08` (2 bloqueos `P0001` y 2 `UPDATE 1`).
4. **Escena 4 — Trigger `b)` de auditoría (`3:15–5:15`):** `paso_09` a `paso_17` (5 pruebas incluyendo los 2 controles NO-disparo).
5. **Escena 5 — Las 4 filas exactas y cierre (`5:15–6:20`):** `paso_18` a `paso_20`.

### Glosario fonético para el archivo `.tts`

| Término en pantalla | Lectura fonética recomendada |
| :--- | :--- |
| `BEFORE` / `AFTER` | `bifor` / `after` |
| `FOR EACH ROW` | `for ich rou` |
| `FOR EACH STATEMENT` | `for ich esteitment` |
| `IS DISTINCT FROM` | `is distinct from` |
| `TG_OP` | `te ge o pe` |
| `TG_TABLE_NAME` | `te ge teibol neim` |
| `pgAudit` | `pe ge odit` |
