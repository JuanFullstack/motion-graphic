# Parcial 2 · Unidad 6 — Stored Procedures (`CREATE PROCEDURE`)

## 1. Fundamentos y Teoría Completa (Nivel Examen Libre · Sin Resúmenes)

**Puente de origen:** En el Parcial 1 aprendiste a construir tablas eficientes, protegerlas con roles y envolver operaciones en transacciones manuales. Sin embargo, cuando una organización tiene múltiples aplicaciones cliente (web, escritorio, móvil) ejecutando las mismas reglas de negocio, depender del cliente genera viajes repetidos por red y reglas duplicadas difíciles de mantener.

**El problema central:** Si cada cliente programa sus propios `SELECT` de validación e `INSERT`, un cambio mínimo en una regla obliga a recompilar todos los clientes y multiplica el tráfico de red. La solución profesional es mover la lógica crítica **dentro del servidor de base de datos** usando **`PL/pgSQL`** y **Stored Procedures (`CREATE PROCEDURE`)**.

### 1.1. Programación en el Servidor y `PROCEDURE` frente a `FUNCTION`

**Ventajas y contraejemplo real:** Ejecutar lógica en el servidor reduce viajes cliente-servidor, centraliza reglas de negocio para todas las aplicaciones, aprovecha planes de consulta cacheados y permite encapsular permisos. **Contraejemplo (cuándo NO programar en la BD):** cálculos pesados de renderizado de imágenes, compresión de video o procesamiento intensivo de CPU sin relación con datos tabulares saturan el servidor de BD y deben quedar en la capa de aplicación.

**Lenguajes soportados en PostgreSQL:** **`PL/pgSQL`** es el lenguaje procedimental nativo por defecto; PostgreSQL además admite extensiones como `PL/Python`, `PL/Perl`, `PL/Tcl` y `C`.

**Tabla definitiva `PROCEDURE` vs `FUNCTION` (con errores exactos si se confunden):**

| Característica | `PROCEDURE` (Unidad 6) | `FUNCTION` (Unidad 7) | Error típico si los confundís |
| :--- | :--- | :--- | :--- |
| **Invocación** | **`CALL`** `sp_x(...);` | **`SELECT`** `fn_x(...);` | `SELECT sp_x()` → `ERROR: sp_x() is a procedure`. |
| **Cláusula `RETURNS`** | **PROHIBIDA** (ni siquiera `RETURNS void`) | **Obligatoria** (`RETURNS ...`) | Poner `RETURNS void` en `CREATE PROCEDURE` → error de sintaxis. |
| **Devolución de datos** | Parámetros **`OUT`** / **`INOUT`** | `RETURNS` escalar / `SETOF` / `TABLE` | Olvidar `NULL` posicional al llamar `CALL sp_out('dni', NULL);`. |
| **Uso en `SELECT`/`WHERE`/`TRIGGER`** | **NO** | **SÍ** | Intentar asociar un `PROCEDURE` a `CREATE TRIGGER` falla. |
| **`COMMIT` / `ROLLBACK` internos** | **SÍ** (si no está dentro de un `BEGIN` externo) | **NO** | `COMMIT` dentro de `FUNCTION` → `invalid transaction termination`. |

### 1.2. Anatomía de un Bloque `PL/pgSQL`, Variables y Seguridad

**Bloques, delimitadores `$$` y subbloques:** Un programa `PL/pgSQL` consta de `DECLARE` (opcional), `BEGIN ... END;` (obligatorio) y `EXCEPTION` (opcional). Los delimitadores **`$$ ... $$`** (o `$cuerpo$ ... $cuerpo$`) envuelven el código para evitar escapar cada comilla simple `'CARDIOLOGIA'`. Se pueden anidar **subbloques** `DECLARE ... BEGIN ... END;` cuyo ámbito de variables vive solo dentro de ese bloque.

**`SECURITY INVOKER` (defecto) vs `SECURITY DEFINER`:**
- **`SECURITY INVOKER`:** El SP corre con los permisos del **usuario que ejecuta `CALL`** (si `recepcion` no tiene `INSERT` en `consulta`, falla con `permission denied`).
- **`SECURITY DEFINER`:** El SP corre con los permisos del **dueño que lo creó** (permite que `recepcion` ejecute un alta validada y controlada sin darle `INSERT` libre sobre la tabla base).

**Universo completo de variables en `PL/pgSQL` (6 ejemplos contrastados):**
1. **Escalar inicializada vs sin inicializar (trampa `NULL`):** `v_cont INTEGER := 0;` arranca en `0`. Si declarás `v_cont INTEGER;` sin valor inicial, arranca en **`NULL`**, y **`NULL + 1` devuelve `NULL`** silenciosamente!
2. **`%TYPE` (copia el tipo de una columna):** `v_dni persona.dni%TYPE;` — si mañana `persona.dni` crece de `VARCHAR(8)` a `VARCHAR(12)`, tu SP se adapta automáticamente.
3. **`%ROWTYPE` (fila fija completa de una tabla):** `v_emp empleado%ROWTYPE;` → accedés a `v_emp.sueldo`, `v_emp.id_cargo`.
4. **`RECORD` (fila dinámica polimórfica):** `v_fila RECORD;` — indispensable cuando hacés un `SELECT` con **`JOIN` de varias tablas**. **Error típico:** leer `v_fila.campo` antes de cargarlo lanza `record "v_fila" is not assigned yet`.
5. **`ALIAS FOR` y `$1`:** `p_dni ALIAS FOR $1;` — da nombre legible a parámetros posicionales.
6. **Prefijos obligatorios `p_` y `v_`:** Si un parámetro se llama igual que una columna (`dni`), `WHERE dni = dni` se vuelve siempre verdadero o dispara **`column reference "dni" is ambiguous`**.

### 1.3. Asignación (`:=`), `SELECT ... INTO` y los 5 Escenarios de `FOUND`

**Diferencia de operadores:** `:=` asigna un valor a una variable (`v_total := 10;`), mientras que `=` compara igualdad booleana (`IF v_total = 10 THEN`).

**Los 5 comportamientos reales de `SELECT ... INTO` (clave para Examen Libre):**
1. **Devuelve exactamente 1 fila:** carga las variables y pone **`FOUND = TRUE`**.
2. **Devuelve 0 filas (sin `STRICT`):** deja las variables en **`NULL`** y pone **`FOUND = FALSE`** (NO lanza error — por eso tenés que validar `IF NOT FOUND` o `IF v_id IS NULL`).
3. **Devuelve 0 filas con `SELECT ... INTO STRICT`:** lanza inmediatamente excepción `NO_DATA_FOUND`.
4. **Devuelve 2+ filas (sin `STRICT`):** carga silenciosamente la **primera fila** y descarta el resto (con `STRICT` lanza `TOO_MANY_ROWS`; si el enunciado pide "elegir el primero", usar **`ORDER BY ... LIMIT 1`**).
5. **Trampa mortal con agregados (`COUNT`, `MAX`, `SUM`):** `SELECT COUNT(*) INTO v_cant FROM consulta WHERE id = -1;` **siempre devuelve 1 fila** (con valor `0`), por lo tanto **`FOUND` vale `TRUE` aunque `v_cant = 0`!** En agregados validá siempre `IF v_cant = 0`, jamás `IF NOT FOUND`.

### 1.4. Control de Flujo: Condicionales, Bucles (`LOOP`/`WHILE`/`FOR`) y Cursores

**Condicionales (`IF` y `CASE`):**
- En `PL/pgSQL` se escribe **`IF ... THEN ... ELSIF ... ELSE ... END IF;`** (nunca `ELSE IF` sin otro `END IF`). **Trampa `NULL`:** si `v_x` es `NULL`, tanto `IF v_x > 0` como `IF v_x <= 0` son falsos y caen en `ELSE`.
- **`CASE` Simple** (`CASE LOWER(TRIM(p_tipo)) WHEN 'a' THEN ...`) vs **`CASE` Buscado** (`CASE WHEN v_monto < 1000 THEN ...`). **Trampa:** un `CASE` sin `ELSE` que no coincide con ningún `WHEN` lanza **`ERROR: case not found`**.

**Estructuras repetitivas y Cursores (5 casos):**
1. **`LOOP ... EXIT WHEN cond; ... END LOOP;`** (bucle incondicional; soporta `CONTINUE WHEN` para saltear una vuelta; si olvidás `EXIT WHEN` se cuelga infinito).
2. **`WHILE cond LOOP ... END LOOP;`** (evalúa antes de entrar: si arranca falsa corre **0 veces**).
3. **`FOR i IN 1..10 BY 2 LOOP`** y **`FOR i IN REVERSE 10..1 LOOP`** (si escribís `10..1` sin `REVERSE`, corre **0 veces**).
4. **`FOR v_rec IN SELECT ... LOOP ... END LOOP;`** (recorrido más limpio y eficiente sobre consultas).
5. **Cursores explícitos (`DECLARE c CURSOR FOR SELECT ...; OPEN c; FETCH c INTO v_rec; CLOSE c;`):** permiten recorrer por lotes controlados o devolver cursores abiertos.

### 1.5. Parámetros `OUT`/`INOUT`, `RAISE`, `EXCEPTION`, SQL Dinámico (`EXECUTE` + `format()`) y Mantenimiento

**Modos de parámetros:** `IN` es solo lectura (asignarle valor adentro da error); **`OUT p_total INTEGER`** devuelve un resultado al finalizar y se invoca con **`CALL sp(..., NULL);`**; **`INOUT p_val NUMERIC`** recibe un valor, lo modifica adentro y lo devuelve actualizado.

**`RAISE` y bloque `EXCEPTION`:** Niveles de `RAISE`: `DEBUG`, `LOG`, `INFO`, **`NOTICE`** (informativo no destructivo), `WARNING` y **`EXCEPTION`** (aborta y revierte cambios con `SQL state: P0001`). En un bloque `EXCEPTION` podés capturar errores puntuales (`WHEN unique_violation THEN`, `WHEN division_by_zero THEN`) o genéricos (`WHEN OTHERS THEN RAISE NOTICE '% - %', SQLSTATE, SQLERRM;`).

**SQL Dinámico (`EXECUTE` + `format()`) contra SQL Injection:** Cuando el nombre de una tabla o columna llega como parámetro, SQL estático no lo admite y debés usar `EXECUTE`. La función `format()` blinda la construcción mediante tres marcadores: **`%I`** (identificador de tabla/columna con comillas dobles seguras), **`%L`** (literal escapado y seguro contra `'; DROP TABLE persona; --` y `NULL`), y **`%s`** (texto crudo sin escapar — no usar con datos sin validar). Alternativa recomendada para valores: `EXECUTE 'SELECT ... WHERE dni = $1' USING p_dni;`.

**Mantenimiento:** `CREATE OR REPLACE PROCEDURE` no puede cambiar los tipos de parámetros `IN`/`OUT`; `DROP PROCEDURE nombre(tipos)` solo puede ser ejecutado por el **dueño** o superusuario y exige indicar la firma si existe sobrecarga.

## 2. Criterio Reutilizable de Examen (Cómo Resolver Cualquier Variante)

### 2.1. Tabla de decodificación del enunciado

**Objetivo de la comparativa:** Traducir cada frase típica del Ejercicio 1 del Segundo Parcial a la pieza exacta de código PL/pgSQL. **Cómo leerla:** Seguí el orden de arriba hacia abajo para no olvidar ninguna validación ni detalle de formato.

| Frase disparadora del enunciado | Qué significa / Regla oculta | Qué tenés que escribir |
| :--- | :--- | :--- |
| **"Escriba el procedimiento almacenado sp_..."** | Objeto DDL de tipo `PROCEDURE`, invocado con `CALL`. | `CREATE OR REPLACE PROCEDURE sp_...(...) LANGUAGE plpgsql AS $$ ... $$;` |
| **"recibirá el dni del paciente, dni del empleado..."** | No recibís IDs internos: recibís datos humanos únicos. | `JOIN persona p ON p.id_persona = pac.id_paciente WHERE p.dni = dni_p` |
| **"si hay más de uno, elegir el primero"** | Evitar error `more than one row returned`. | Agregar **`LIMIT 1`** en el `SELECT ... INTO`. |
| **"recuerde hacer todos los controles de existencia"** | Validar **cada** parámetro antes del `INSERT`. | `IF v_id IS NULL THEN RAISE EXCEPTION '... %', param; END IF;` (o `IF NOT FOUND`). |
| **"concatenación: paciente: X, empleado: Y, fecha: Z"** | Armado de texto exacto con `CURRENT_DATE`. | `v_resultado := format('paciente: %s, empleado: %s, fecha: %s', v_ape_p, v_ape_e, CURRENT_DATE);` |
| **"fecha y hora deben ser las del sistema"** | No hardcodear fechas fijas. | Usar `CURRENT_DATE` y `CURRENT_TIME`. |
| **"devuelva el total / resultado por parámetro"** | Variante con parámetro de salida (`OUT`). | `OUT p_total integer` + `SELECT COUNT(*) INTO p_total ...;` + `CALL sp(..., NULL);`. |

### 2.2. Plantilla universal de 5 pasos para cualquier Stored Procedure

**Paso 1 (`DECLARE`):** Declarar todas las variables `v_...` que recibirán IDs, apellidos o el texto concatenado `v_resultado TEXT`.

**Paso 2 (Validar cada entidad):** Por cada parámetro de entrada, ejecutar `SELECT ... INTO` y cortar inmediatamente con `IF v_id IS NULL THEN RAISE EXCEPTION ...; END IF;` si no existe.

**Paso 3 (Normalizar textos):** Al buscar nombres de consultorios, medicamentos o especialidades, comparar con **`UPPER(col) = UPPER(p_col)`** para no fallar por mayúsculas o minúsculas.

**Paso 4 (Construir textos con `format()`):** Usar `format()` para armar la cadena exactamente con los espacios, dos puntos y comas que exige el enunciado.

**Paso 5 (Ejecutar DML + `RAISE NOTICE`):** Insertar o actualizar en la tabla destino y emitir un `RAISE NOTICE` confirmando la operación.

### 2.3. Matriz de variantes 2025–2026

| Examen | Nombre del Procedure | Parámetros | Tabla destino | Particularidad clave |
| :--- | :--- | :--- | :--- | :--- |
| **SP 2026 (1T — Modelo)** | `sp_inserta_consulta` | `(dni_p, dni_e, consultorio)` | `consulta` | Concatenar `paciente: ..., empleado: ..., fecha: ...` con `CURRENT_DATE`/`CURRENT_TIME`. |
| **SP 2026 (2T)** | `sp_inserta_tratamiento` | `(dni_p, medicamento, dni_e)` | `tratamiento` | Si hay más de un medicamento con el mismo nombre, elegir el primero (`LIMIT 1`), `dosis = 1`, `costo = 1000`. |
| **Rec SP 2026 (1ra Rec)** | `sp_estudio` | `(estudio, descripcion, precio)` | `estudio` | **Patrón Upsert:** si el estudio ya existe hace `UPDATE`; si no existe hace `INSERT` (`IF FOUND THEN ... ELSE ...`). |
| **2da Rec SP 2026** | `sp_calcula` | `(IN p_dni, OUT p_total)` | Multi-tabla (`paciente` vs `empleado`) | Distingue si el DNI pertenece a paciente o empleado y devuelve el conteo correspondiente en el parámetro `OUT`. |
| **Variante `OUT` (Demo)** | `sp_cuenta_consultas` | `(IN p_dni, OUT p_total)` | Solo lectura + retorno | Muestra cómo usar `Mode = OUT` en pgAdmin y llamarlo con `CALL sp('...', NULL);`. |

### 2.4. Trampas eliminatorias de la cátedra

**Trampa 1 — Poner `RETURNS void` en un `CREATE PROCEDURE`:** En PostgreSQL, los procedimientos **no llevan cláusula `RETURNS`**. Poner `RETURNS void` produce error de sintaxis inmediato (y es una trampa textual del Quiz 2, P3).

**Trampa 2 — Repetir `CREATE PROCEDURE` dentro de la pestaña `Code` de pgAdmin:** En el asistente gráfico de pgAdmin 4, la pestaña `Code` lleva **únicamente** el cuerpo `DECLARE ... BEGIN ... END;` — pgAdmin agrega automáticamente `CREATE PROCEDURE ... AS $BODY$ ... $BODY$`.

**Trampa 3 — No distinguir `persona` de `paciente` / `empleado`:** Un DNI puede existir en `persona` y **no** ser paciente (o no ser empleado). Si omitís el `JOIN paciente` o `JOIN empleado`, insertás un ID inválido y rompés la FK.

**Trampa 4 — Probar solo el caso válido:** La cátedra prueba también DNIs y nombres inexistentes. Si no hacés `IF v_id IS NULL THEN RAISE EXCEPTION`, el `INSERT` falla con un error crudo de `NOT NULL` en lugar de tu mensaje controlado.

## 3. Conexión con los Quizzes Oficiales 2026

**Fuente oficial:** `Quiz 2 (Stored Procedure & Function) - 2026 - 1er turno` (`13` preguntas). Las preguntas clave para **Unidad 6 (`PROCEDURE`)** son:

| Pregunta | Qué evalúa el Quiz 2 2026 | Respuesta correcta oficial | Impacto en el parcial |
| :--- | :--- | :--- | :--- |
| **P1 y P12** | Tabla comparativa `Procedure` vs `Function`. | `Procedure`: se llama con `CALL`, acepta `IN/OUT/INOUT`, soporta transacciones, **no** se usa en `SELECT` ni en `TRIGGERS`, **no** admite `RETURNS TABLE`. | Justifica por qué `sp_inserta_consulta` es `PROCEDURE` y `fn_modifica_sueldo` es `FUNCTION`. |
| **P3 y P13** | Afirmaciones verdaderas/falsas de `CREATE`/`DROP`. | `DROP PROCEDURE` exige ser propietario; `SECURITY INVOKER` es el valor por defecto; **falso** que `CREATE PROCEDURE` lleve `RETURNS void` o reemplace sin `OR REPLACE`. | Evita errores de firma y sintaxis en examen. |
| **P4 y P8** | Ventajas de usar SP/FN en el servidor. | Menor tráfico de red (ejecución en el servidor), reutilización de lógica para múltiples clientes, planes cacheados (rendimiento) y sobrecarga. | Pregunta teórica fija de parcial y final. |
| **P5** | Elementos de definición. | `name`, `argname`, `argtype`, `langname` (`plpgsql`), `SECURITY INVOKER` (privilegios de quien llama), `SECURITY DEFINER` (privilegios del dueño). | Exactamente los campos que completás en `General` y `Definition` de pgAdmin. |
| **P6 y P7** | Variables y `SELECT INTO`. | `%type` (tipo de un campo), `%rowtype` (fila entera), `record` (estructura dinámica), `FOUND` (`TRUE`/`FALSE` tras `SELECT INTO`), `IS NULL`. | Exactamente el patrón de validación de `sp_inserta_consulta`. |
| **P10** | Manejo de errores. | Bloque `EXCEPTION`, `handler statements` y sentencia **`RAISE`** para informar errores (`RAISE EXCEPTION`) o avisos (`RAISE NOTICE`). | Aplicado en los 3 controles y en el aviso final de éxito. |

## 4. Resolución del Ejercicio Modelo de Parcial

### [Segundo Parcial 2026 — 1er Turno] — Ejercicio N° 1: Stored Procedure

> [!example] **Enunciado**
> **Ejercicio N° 1: Stored Procedure**
>
> Escriba el procedimiento almacenado `sp_inserta_consulta` el mismo recibirá como parámetros el dni del paciente, dni del empleado y el nombre del consultorio. El procedimiento debe insertar un registro en la tabla `consulta` siguiendo las siguientes pautas, además de `id_paciente`, `id_empleado`, `id_consultorio`, los campos `fecha` y `hora` deben ser la fecha y hora del sistema, en el campo `resultado` debe insertar la siguiente concatenación `"paciente: (apellido del paciente), empleado: (apellido del empleado), fecha: (fecha del sistema)"`. Ejemplo de la concatenación `"paciente: Messi, empleado: Scaloni, fecha: 2026-07-02"`.
>
> Se recomienda usar la siguiente firma `sp_inserta_consulta (dni_p varchar, dni_e varchar, consultorio varchar)`
>
> Nota: recuerde hacer todos los controles de existencia
>
> Prueba: `call sp_inserta_consulta ('36245367', '71776316', 'CARDIOLOGIA');`

#### Resumen de pasos y dependencias

**Pedido** : `sp_inserta_consulta` + `INSERT INTO consulta` + 3 controles de existencia + demo variante `OUT`

 1 - **Datos Explícitos** : $\textcolor{#2563eb}{\text{dni\_p}}$ , $\textcolor{#2563eb}{\text{dni\_e}}$ , $\textcolor{#2563eb}{\text{consultorio}}$

 2 - **Datos Implícitos** : $\textcolor{#0ea5e9}{\text{JOIN paciente / empleado}}$ , $\textcolor{#0ea5e9}{\text{prefijo p\_consultorio}}$ , $\textcolor{#0ea5e9}{\text{PK (id\_pac, id\_emp, fecha)}}$

 3 - $\textcolor{#dc2626}{\text{SELECT ... INTO}} + \text{IF IS NULL RAISE EXCEPTION}$ **( x 1 , 2 )**

 4 - $\textcolor{#dc2626}{\text{format()}} \to \textcolor{#dc2626}{\text{INSERT INTO consulta}} \to \textcolor{#16a34a}{\text{RAISE NOTICE}}$ **( x 3 )**

> [!warning] **Diferencia verificada con los datos reales de `hospital_guia` (PostgreSQL 18)**
> Los valores de prueba del PDF (`'36245367'`, `'71776316'`, `'CARDIOLOGIA'`) **no existen** en `hospital_guia` (el consultorio `1` aparece codificado como `'CARDIOLOGÃ A'`). Por eso, en las pruebas reales en vivo se usaron registros verificados de `hospital_guia`:
> - Paciente real: **`'68858698'`** (`id_paciente = 503`, `PONCE DE LEON PINHEIRO`)
> - Empleado real: **`'16564581'`** (`id_empleado = 6`, `MONTAÑEZ IBAÑEZ`)
> - Consultorio real: **`'ODONTOLOGIA'`** (`id_consultorio = 2`)

#### Resolución SQL completa (`sp_inserta_consulta` + variante `OUT`)

```sql
CREATE OR REPLACE PROCEDURE public.sp_inserta_consulta(
    IN dni_p character varying,
    IN dni_e character varying,
    IN p_consultorio character varying
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_paciente INT;
    v_ape_paciente VARCHAR;
    v_id_empleado INT;
    v_ape_empleado VARCHAR;
    v_id_consultorio INT;
    v_resultado TEXT;
BEGIN
    -- 1. Validar paciente
    SELECT p.id_persona, p.apellido
      INTO v_id_paciente, v_ape_paciente
    FROM persona p
    JOIN paciente pac ON p.id_persona = pac.id_paciente
    WHERE p.dni = dni_p;
    IF v_id_paciente IS NULL THEN
        RAISE EXCEPTION 'No existe paciente con DNI %', dni_p;
    END IF;

    -- 2. Validar empleado
    SELECT p.id_persona, p.apellido
      INTO v_id_empleado, v_ape_empleado
    FROM persona p
    JOIN empleado emp ON p.id_persona = emp.id_empleado
    WHERE p.dni = dni_e;
    IF v_id_empleado IS NULL THEN
        RAISE EXCEPTION 'No existe empleado con DNI %', dni_e;
    END IF;

    -- 3. Validar consultorio
    SELECT id_consultorio INTO v_id_consultorio
    FROM consultorio
    WHERE UPPER(nombre) = UPPER(p_consultorio);
    IF v_id_consultorio IS NULL THEN
        RAISE EXCEPTION 'No existe consultorio %', p_consultorio;
    END IF;

    -- 4. Armar resultado e insertar
    v_resultado := format(
        'paciente: %s, empleado: %s, fecha: %s',
        v_ape_paciente, v_ape_empleado, CURRENT_DATE
    );
    INSERT INTO consulta
        (id_paciente, id_empleado, id_consultorio, fecha, hora, resultado)
    VALUES
        (v_id_paciente, v_id_empleado, v_id_consultorio,
         CURRENT_DATE, CURRENT_TIME, v_resultado);

    RAISE NOTICE 'OK: %', v_resultado;
END;
$$;
```

## 5. Paso a Paso Real en pgAdmin 4 (24 Capturas Atómicas)

#### Paso 01 — Ubicar `Procedures` y revisar restricciones de `consulta`

En `hospital_guia → Schemas (3) → public`, localizar el nodo **`Procedures`** (`1`) y revisar las restricciones reales de `consulta` (`PK` compuesta y 3 `FK`s) en **`Data Output`** (`2`).

![Paso 01 — Nodo Procedures y constraints de consulta](./assets/raw/paso_01.png)

#### Paso 02 — Inspeccionar columnas reales de `consulta`

Consultar `information_schema.columns` (`1`) para confirmar los **6 campos exactos** (`id_paciente`, `id_empleado`, `fecha`, `hora`, `resultado`, `id_consultorio`) y sus tipos (`2`).

![Paso 02 — Columnas reales de consulta](./assets/raw/paso_02.png)

#### Paso 03 — Verificar datos reales de prueba

Ejecutar el `UNION ALL` de verificación (`1`) confirmando en **`Data Output`** (`2`) que existen `'68858698'` (paciente), `'16564581'` (empleado) y `'ODONTOLOGIA'` (consultorio).

![Paso 03 — Datos reales de prueba](./assets/raw/paso_03.png)

#### Paso 04 — Confirmar estado **ANTES** de llamar al procedimiento

Consultar `consulta` filtrando `id_paciente = 503 AND id_empleado = 6` (`1`). **`Data Output`** devuelve **`Total rows: 0`** (`2`).

![Paso 04 — Sin consulta previa](./assets/raw/paso_04.png)

#### Paso 05 — Abrir el asistente `Create → Procedure...`

Clic derecho sobre **`Procedures`**, posicionar en **`Create`** (`1`) y hacer clic en **`Procedure...`** (`2`).

![Paso 05 — Menú Create Procedure](./assets/raw/paso_05.png)

#### Paso 06 — Pestaña `General` de `sp_inserta_consulta`

En **`General`** (`1`), escribir **`sp_inserta_consulta`** en `Name` (`2`), manteniendo `Schema = public`.

![Paso 06 — General de sp_inserta_consulta](./assets/raw/paso_06.png)

#### Paso 07 — Pestaña `Definition` (`Language: plpgsql`)

Cambiar a **`Definition`** (`1`) y elegir **`plpgsql`** en `Language` (`2`).

![Paso 07 — Language plpgsql](./assets/raw/paso_07.png)

#### Paso 08 — Agregar **Argumento 1** (`IN dni_p`)

Pulsar **`+`** en `Arguments` (`1`) y cargar `character varying | IN | dni_p` (`2`).

![Paso 08 — Argumento 1 dni_p](./assets/raw/paso_08.png)

#### Paso 09 — Agregar **Argumento 2** (`IN dni_e`)

Pulsar **`+`** (`1`) y cargar `character varying | IN | dni_e` (`2`).

![Paso 09 — Argumento 2 dni_e](./assets/raw/paso_09.png)

#### Paso 10 — Agregar **Argumento 3** (`IN p_consultorio`)

Pulsar **`+`** (`1`) y cargar `character varying | IN | p_consultorio` (`2`). Ahora los **3 argumentos** están listos.

![Paso 10 — Los 3 argumentos cargados](./assets/raw/paso_10.png)

#### Paso 11 — Pestaña `Code` (solo cuerpo `DECLARE ... BEGIN ... END;`)

Abrir **`Code`** (`1`) y pegar **únicamente** el cuerpo `DECLARE ... BEGIN ... END;` (`2`), sin repetir `CREATE PROCEDURE`.

![Paso 11 — Código PL/pgSQL en pestaña Code](./assets/raw/paso_11.png)

#### Paso 12 — Pestaña `SQL` autogenerada y guardado

Abrir **`SQL`** (`1`), verificar el `CREATE PROCEDURE public.sp_inserta_consulta(...)` completo (`2`) y hacer clic en **`Save`** (`3`).

![Paso 12 — SQL generado antes de guardar](./assets/raw/paso_12.png)

#### Paso 13 — Confirmar `sp_inserta_consulta` en el árbol

Expandir **`Procedures (2)`** (`1`) y verificar **`sp_inserta_consulta(IN dni_p ...)`** (`2`). *(Ya existía previamente el procedimiento plantilla `hola_base` en `hospital_guia`.)*

![Paso 13 — Procedure listado en árbol](./assets/raw/paso_13.png)

#### Paso 14 — Prueba **VÁLIDA** (`CALL sp_inserta_consulta`)

Ejecutar **`CALL public.sp_inserta_consulta('68858698', '16564581', 'ODONTOLOGIA');`** (`1`). **`Messages`** muestra **`NOTICE: OK: paciente: PONCE DE LEON PINHEIRO, empleado: MONTAÑEZ IBAÑEZ, fecha: 2026-12-28`** (`2`).

![Paso 14 — CALL válido y NOTICE](./assets/raw/paso_14.png)

#### Paso 15 — Verificar la fila real insertada en `consulta`

Ejecutar `SELECT` filtrando `id_paciente = 503 AND id_empleado = 6` (`1`). **`Data Output`** devuelve **`1 fila`** con `id_consultorio = 2`, fecha, hora y el texto concatenado (`2`).

![Paso 15 — Fila real insertada](./assets/raw/paso_15.png)

#### Paso 16 — Prueba de **ERROR 1**: DNI de paciente inexistente

Ejecutar `CALL ... ('00000000', '16564581', 'ODONTOLOGIA');` (`1`). **`Messages`** corta limpiamente con **`ERROR: No existe paciente con DNI 00000000`** (`SQL state: P0001`) (`2`).

![Paso 16 — Error paciente inexistente](./assets/raw/paso_16.png)

#### Paso 17 — Prueba de **ERROR 2**: DNI de empleado inexistente

Ejecutar `CALL ... ('68858698', '00000000', 'ODONTOLOGIA');` (`1`). **`Messages`** corta con **`ERROR: No existe empleado con DNI 00000000`** (`SQL state: P0001`) (`2`).

![Paso 17 — Error empleado inexistente](./assets/raw/paso_17.png)

#### Paso 18 — Prueba de **ERROR 3**: consultorio inexistente

Ejecutar `CALL ... ('68858698', '16564581', 'INEXISTENTE');` (`1`). **`Messages`** corta con **`ERROR: No existe consultorio INEXISTENTE`** (`SQL state: P0001`) (`2`).

![Paso 18 — Error consultorio inexistente](./assets/raw/paso_18.png)

#### Paso 19 — Variante `OUT`: `General` de `sp_cuenta_consultas`

Abrir `Procedures → Create → Procedure...`, ir a **`General`** (`1`) y nombrar **`sp_cuenta_consultas`** (`2`).

![Paso 19 — General de sp_cuenta_consultas](./assets/raw/paso_19.png)

#### Paso 20 — Variante `OUT`: configurar parámetros `IN` y `OUT`

En `Definition`, configurar `p_dni` como **`IN`** (`1`) y `p_total` (`integer`) como **`OUT`** (`2`).

![Paso 20 — Parámetros IN y OUT](./assets/raw/paso_20.png)

#### Paso 21 — Variante `OUT`: pestaña `Code`

En **`Code`** (`1`), escribir `BEGIN SELECT COUNT(*) INTO p_total ... END;` (`2`).

![Paso 21 — Code de sp_cuenta_consultas](./assets/raw/paso_21.png)

#### Paso 22 — Variante `OUT`: pestaña `SQL` y guardado

En **`SQL`** (`1`), revisar `CREATE PROCEDURE public.sp_cuenta_consultas(IN p_dni character varying, OUT p_total integer)` (`2`) y hacer clic en **`Save`** (`3`).

![Paso 22 — SQL de sp_cuenta_consultas](./assets/raw/paso_22.png)

#### Paso 23 — Probar el parámetro `OUT` con `CALL`

Ejecutar **`CALL public.sp_cuenta_consultas('68858698', NULL);`** (`1`). **`Data Output`** devuelve **`p_total = 6`** (`2`).

![Paso 23 — Retorno OUT en Data Output](./assets/raw/paso_23.png)

#### Paso 24 — Verificación final en el catálogo (`information_schema.routines`)

Consultar `information_schema.routines` filtrando `routine_type = 'PROCEDURE'` (`1`). **`Data Output`** muestra las **3 rutinas** (`hola_base`, `sp_cuenta_consultas`, `sp_inserta_consulta`) (`2`) y el árbol confirma **`Procedures (3)`** (`3`).

![Paso 24 — Verificación final de Procedures](./assets/raw/paso_24.png)

## 6. Cómo Comprobar que Está Bien (Verificación Real en pgAdmin)

**1. Fila insertada en `consulta` (`paso_15.png`):**

| `id_paciente` | `id_empleado` | `id_consultorio` | `fecha` | `resultado` |
| :---: | :---: | :---: | :---: | :--- |
| `503` | `6` | `2` | `2026-12-28` | `paciente: PONCE DE LEON PINHEIRO, empleado: MONTAÑEZ IBAÑEZ, fecha: 2026-12-28` |

**2. Los 3 errores controlados (`paso_16`–`paso_18`, `SQL state: P0001`):**
- Paciente inválido: `ERROR: No existe paciente con DNI 00000000`
- Empleado inválido: `ERROR: No existe empleado con DNI 00000000`
- Consultorio inválido: `ERROR: No existe consultorio INEXISTENTE`

**3. Retorno `OUT` (`paso_23.png`):** `p_total = 6`.

**4. Catálogo (`paso_24.png` — `information_schema.routines`):**

| `routine_name` | `routine_type` | `external_language` |
| :--- | :--- | :--- |
| `hola_base` | `PROCEDURE` | `PLPGSQL` |
| `sp_cuenta_consultas` | `PROCEDURE` | `PLPGSQL` |
| `sp_inserta_consulta` | `PROCEDURE` | `PLPGSQL` |

## 7. Ficha de Producción para `MOTION GRAPHY`

| Parámetro | Valor |
| :--- | :--- |
| **Slug sugerido** | `bd2-p2-u6-stored-procedures` |
| **Resolución y FPS** | `1280×720` @ `24 fps` (capturas limpias `assets/raw/` en `1024×640` reales de pgAdmin 4 (resaltado discreto `2px` + `seek-safe-camera-rig` en HyperFrames; PROHIBIDO flechas gruesas)) |
| **Voz recomendada** | `Charon` (estilo didáctico claro, español neutro latinoamericano) |
| **Duración objetivo** | `6:00 – 7:00 min` |
| **Total de capturas reales** | `24` PNGs (`./assets/raw/paso_01.png`–`paso_24.png` y `./assets/raw/paso_01.png`–`paso_24.png`) |

### Mapa de escenas sugerido para HyperFrames

1. **Escena 1 — Fundamentos (`0:00–0:45`):** Tabla `PROCEDURE` vs `FUNCTION`, `SELECT INTO` + `FOUND` y prefijos `p_`/`v_`.
2. **Escena 2 — Plantilla de 5 pasos y Trampas (`0:45–1:30`):** Validaciones previas, `UPPER`, `format()`, prohibición de `RETURNS void` y `Code` sin cabecera.
3. **Escena 3 — Quiz 2 (`1:30–2:00`):** P1/P12, P3/P13, P4/P8, P5, P6/P7 y P10.
4. **Escena 4 — Creación paso a paso de `sp_inserta_consulta` (`2:00–4:00`):** `paso_01` a `paso_13` (un paso por cada argumento `1`, `2`, `3`, `Code`, `SQL` y árbol).
5. **Escena 5 — Pruebas completas (`4:00–5:15`):** `paso_14` a `paso_18` (`CALL` válido, fila real insertada y las **3 excepciones `P0001`**).
6. **Escena 6 — Variante `OUT` y Verificación final (`5:15–6:45`):** `paso_19` a `paso_24` (`p_total = 6` y `information_schema.routines`).

### Glosario fonético para el archivo `.tts`

| Término en pantalla | Lectura fonética recomendada |
| :--- | :--- |
| `Stored Procedure` | `estord prosidiur` |
| `PL/pgSQL` | `pe ele pe ge ese cu ele` |
| `CALL` | `col` |
| `RAISE EXCEPTION` | `reis ecsepshon` |
| `RAISE NOTICE` | `reis noutis` |
| `IN` / `OUT` | `in` / `aut` |
| `format()` | `format` |
| `SECURITY INVOKER` | `securi-ti invouker` |
| `SQL state: P0001` | `ese cu ele esteit pe cero cero cero uno` |
