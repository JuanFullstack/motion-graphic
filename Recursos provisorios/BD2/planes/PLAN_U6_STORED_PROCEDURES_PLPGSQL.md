# Plan Detallado — Unidad 6: Programación en el Servidor (`PL/pgSQL`) y Stored Procedures (Nivel Examen Libre)

> **Separación v3.0:** El **Video 6A** construye desde cero todo el lenguaje `PL/pgSQL` y los `CREATE PROCEDURE` (arquitectura, `PROCEDURE` vs `FUNCTION`, bloques, variables, `SELECT INTO`/`FOUND`, condicionales, bucles y cursores, parámetros `IN`/`OUT`/`INOUT`, `RAISE`/`EXCEPTION`, SQL dinámico `EXECUTE`+`format()`, seguridad y transacciones internas) con ejemplos múltiples por cada construcción. El **Video 6B** aplica todo a las variantes 2025/2026 (incluidos Recuperatorios 1 y 2) y recorre las **`24` capturas reales de pgAdmin 4** (`assets/raw/paso_01.png`–`paso_24.png`).

---

## PARTE A — VIDEO 6A: TEORÍA COMPLETA (Nivel Examen Libre · Sin Saltar Nada)

**Slug sugerido:** `bd2_u6_a_teoria_plpgsql_stored_procedures`  
**Duración estimada:** `24–30 min` (modular en `12` escenas independientes)  
**Motor visual:** HyperFrames (`SVG`/`GSAP` para arquitectura Cliente vs Servidor, flujo de ejecución de bloque `DECLARE/BEGIN/EXCEPTION`, trace paso a paso de variables y bucles + `shiki` con resaltado línea por línea).

### Bloque 1 — Programación en el Servidor y `PROCEDURE` vs `FUNCTION`
- **Escena 6.1 — Por qué Programar Dentro del Motor (Arquitectura Cliente vs Servidor):**
  - Comparación visual: aplicación enviando 6 viajes de red (`SELECT` → valida en app → `SELECT` → `INSERT` → `UPDATE`) frente a **1 sola llamada `CALL sp_...()`** ejecutada al lado de los datos en disco.
  - Ventajas (menos latencia de red, lógica única compartida por web/móvil/escritorio, planes de consulta cacheados, encapsulación de seguridad) y **contraejemplo / cuándo NO conviene** (cálculos pesados de renderizado o procesamiento de imágenes que saturan la CPU del servidor de BD).
  - Lenguajes procedimentales de PostgreSQL: **`PL/pgSQL`** (nativo, el de la materia) y lenguajes externos (`PL/Python`, `PL/Perl`, `PL/Tcl`, `C`).
- **Escena 6.2 — Tabla Definitiva `CREATE PROCEDURE` vs `CREATE FUNCTION` (con Casos que Compilan y Casos que Dan Error):**
  1. Invocación: `CALL sp_x(...);` vs `SELECT fn_x(...);` / `SELECT * FROM fn_x(...);` (mostrar error si hacés `SELECT sp_x()` o `CALL fn_x()`).
  2. Retorno: `PROCEDURE` **NO lleva cláusula `RETURNS`** (ni siquiera `RETURNS void` — mostrar el error de sintaxis si ponés `RETURNS` en un `CREATE PROCEDURE`); solo devuelve valores mediante parámetros **`OUT` / `INOUT`**.
  3. Uso dentro de SQL: una `FUNCTION` puede usarse en `SELECT`, `WHERE`, `FROM` y `CREATE TRIGGER`; un `PROCEDURE` **no** puede usarse en ninguno de esos lugares.
  4. Control transaccional interno: un `PROCEDURE` **SÍ** puede ejecutar `COMMIT;` y `ROLLBACK;` dentro de su cuerpo (si no fue llamado dentro de un bloque `BEGIN` externo); una `FUNCTION` **NO** puede hacer `COMMIT`/`ROLLBACK` internos.

### Bloque 2 — Anatomía de un Bloque `PL/pgSQL`, Variables y Captura de Datos
- **Escena 6.3 — Estructura de Bloque (`DECLARE`, `BEGIN ... END`, Subbloques, `$$`, `SECURITY`):**
  - Por qué se usan delimitadores **`$$ ... $$`** (evita escapar comillas simples `'CARDIOLOGIA'` dentro del código; también permite etiquetas `$cuerpo$ ... $cuerpo$`).
  - Ámbito de variables y **subbloques anidados** (una variable declarada dentro de un subbloque oculta temporalmente a la externa y muere al salir de su `END;`).
  - **`SECURITY INVOKER` (por defecto)** vs **`SECURITY DEFINER`**:
    - *Ejemplo `INVOKER`:* si `recepcion` llama al SP, el SP corre con los permisos de `recepcion` (falla si `recepcion` no tiene `INSERT`).
    - *Ejemplo `DEFINER`:* si el DBA crea un SP controlado `SECURITY DEFINER`, `recepcion` puede ejecutar ese SP puntual aunque no tenga acceso directo a la tabla (encapsulación segura, recordando fijar `SET search_path`).
- **Escena 6.4 — Universo Completo de Variables (`Escalar`, `%TYPE`, `%ROWTYPE`, `RECORD`, `ALIAS`):**
  1. **Escalar con valor inicial y sin valor inicial:** `v_contador INTEGER := 0;` vs `v_id INTEGER;` (**trampa:** toda variable sin inicializar arranca en **`NULL`**, y `NULL + 1` devuelve **`NULL`**!).
  2. **`%TYPE` (copia dinámica del tipo de una columna):** `v_dni persona.dni%TYPE;` — si mañana `persona.dni` cambia de `VARCHAR(8)` a `VARCHAR(12)`, el SP sigue funcionando sin reescribir tipos.
  3. **`%ROWTYPE` (fila completa fija de una tabla):** `v_emp empleado%ROWTYPE;` → accedés a `v_emp.sueldo`, `v_emp.id_cargo`.
  4. **`RECORD` (contenedor dinámico polimórfico):** `v_fila RECORD;` — útil cuando hacés un `SELECT` con **`JOIN` de varias tablas** (no existe una sola tabla para `%ROWTYPE`). **Error típico:** leer `v_fila.campo` antes de haberle asignado una fila lanza `record "v_fila" is not assigned yet`.
  5. **`ALIAS FOR` y `$1`:** `p_dni ALIAS FOR $1;` (útil cuando la firma tiene parámetros sin nombre).
  6. **Prefijos obligatorios `p_` y `v_` (trampa de ambigüedad):** mostrar qué pasa si el parámetro se llama `dni` igual que la columna `persona.dni` (`WHERE dni = dni` se vuelve siempre `TRUE` o lanza **`column reference "dni" is ambiguous`**!).
- **Escena 6.5 — Asignación (`:=`), `SELECT ... INTO` y la Variable Sensor `FOUND` (5 Escenarios Contrastados):**
  - Diferencia entre `:=` (asignación de variable) y `=` (comparación booleana).
  - **Los 5 comportamientos reales de `SELECT ... INTO v_id`:**
    1. **Devuelve exactamente 1 fila:** carga `v_id` y pone **`FOUND = TRUE`**.
    2. **Devuelve 0 filas (sin `STRICT`):** deja `v_id = NULL` y pone **`FOUND = FALSE`** (NO lanza error automáticamente — tenés que validar `IF NOT FOUND THEN RAISE EXCEPTION ...`).
    3. **Devuelve 0 filas con `SELECT ... INTO STRICT`:** lanza inmediatamente excepción `NO_DATA_FOUND`.
    4. **Devuelve 2 o más filas (sin `STRICT`):** toma silenciosamente la **primera fila** y descarta las demás (peligro oculto si hay nombres repetidos — por eso usar **`ORDER BY ... LIMIT 1`** o `STRICT` que lanza `TOO_MANY_ROWS`).
    5. **Trampa con funciones agregadas (`COUNT`, `MAX`, `SUM`):** `SELECT COUNT(*) INTO v_cant FROM ...` **siempre devuelve 1 fila** (aunque sea `0`), por lo tanto **`FOUND` es `TRUE` incluso cuando `v_cant = 0`!** (Error clásico de Examen Libre: validar `IF v_cant = 0`, NO `IF NOT FOUND`).

### Bloque 3 — Control de Flujo: Condicionales, Bucles y Cursores
- **Escena 6.6 — Condicionales (`IF / ELSIF / ELSE` y `CASE` Simple vs Buscado):**
  - **`IF ... THEN ... ELSIF ... ELSE ... END IF;`** (notar que en `PL/pgSQL` es **`ELSIF`**, también acepta `ELSEIF`, **NUNCA** `ELSE IF` sin otro `END IF`).
  - **Trampa del `NULL` en `IF`:** si `v_sueldo` es `NULL`, tanto `IF v_sueldo > 0` como `IF v_sueldo <= 0` evalúan a `NULL` (falso) y caen en el `ELSE`!
  - **`CASE` Simple** (`CASE LOWER(TRIM(p_tipo)) WHEN 'medico' THEN ...`) vs **`CASE` Buscado** (`CASE WHEN v_monto < 1000 THEN ... WHEN v_monto < 5000 THEN ... ELSE ... END CASE;`).
  - **Trampa del `CASE` sin `ELSE`:** si ningún `WHEN` coincide y no pusiste `ELSE`, PostgreSQL lanza **`ERROR: case not found`**!
- **Escena 6.7 — Estructuras Repetitivas (`LOOP`, `WHILE`, `FOR` Numérico, `FOR` sobre `SELECT`) y Cursores:**
  1. **`LOOP ... EXIT WHEN ... END LOOP;`:** bucle incondicional (mostrar ejemplo válido + riesgo de bucle infinito si olvidás `EXIT WHEN` y uso de `CONTINUE WHEN` para saltear iteraciones).
  2. **`WHILE condicion LOOP ... END LOOP;`:** evalúa antes de entrar (ejemplo que corre 5 veces vs ejemplo donde la condición es falsa al inicio y corre **0 veces**).
  3. **`FOR i IN 1..10 BY 2 LOOP`** y **`FOR i IN REVERSE 10..1 LOOP`**: recorrer rangos numéricos (mostrar qué pasa si escribís `FOR i IN 10..1` sin `REVERSE`: ejecuta **0 veces**!).
  4. **`FOR v_rec IN SELECT ... LOOP`:** la forma más limpia y eficiente de recorrer resultados de consultas fila por fila.
  5. **Cursores explícitos (`DECLARE cur CURSOR FOR SELECT ...; OPEN; FETCH; CLOSE;`):** qué son, cuándo sirven (procesamiento controlado por lotes o pasaje de cursor abierto) y cierre obligatorio.

### Bloque 4 — Parámetros `OUT`/`INOUT`, `RAISE`, `EXCEPTION`, SQL Dinámico y Transacciones Internas
- **Escena 6.8 — Parámetros `IN`, `OUT` e `INOUT` en Stored Procedures:**
  - `IN` (por defecto, solo lectura dentro del SP — intentar asignarle `p_x := 5;` da error!).
  - `OUT p_total INTEGER`: el SP asigna `p_total := v_cant;` y al llamarlo desde SQL debés pasar **`CALL sp_cuenta_consultas('68858698', NULL);`** (mostrar el error si olvidás pasar ese `NULL` posicional!).
  - `INOUT p_valor NUMERIC`: recibe un número (ej. `1000`), lo modifica adentro (`p_valor := p_valor * 1.15`) y devuelve `1150`.
- **Escena 6.9 — `RAISE` (Todos los Niveles) y Bloques `EXCEPTION`:**
  - Niveles de `RAISE`: `DEBUG`, `LOG`, `INFO`, `NOTICE` (mensaje informativo no destructivo, ej. `RAISE NOTICE 'Consulta % registrada', v_id;`), `WARNING`, y **`EXCEPTION`** (aborta el SP, revierte los cambios hechos hasta ese punto y devuelve `SQL state: P0001`).
  - **Bloque `EXCEPTION WHEN ... THEN`:**
    - Ejemplo específico: `WHEN unique_violation THEN ...` / `WHEN foreign_key_violation THEN ...` / `WHEN division_by_zero THEN ...`.
    - Ejemplo genérico: `WHEN OTHERS THEN RAISE NOTICE 'Error %: %', SQLSTATE, SQLERRM;`.
    - **Advertencia crítica:** todo bloque `BEGIN ... EXCEPTION ... END` abre internamente un sub-savepoint (tiene pequeño costo si se mete dentro de un bucle de 100.000 iteraciones).
- **Escena 6.10 — SQL Dinámico (`EXECUTE` + `format()`) y Prevención de SQL Injection:**
  - Cuándo hace falta `EXECUTE`: cuando el **nombre de la tabla o columna** viene en un parámetro (en SQL estático no podés hacer `UPDATE p_tabla SET ...`).
  - **Los 3 especificadores de `format()` (evaluados en U6 y U7):**
    - **`%I`** (Identificador — tablas/columnas: coloca comillas dobles seguras si hace falta).
    - **`%L`** (Literal — valores de texto/número: escapa comillas simples y maneja `NULL` devolviendo la palabra `NULL` sin comillas).
    - **`%s`** (Texto crudo sin escapar — **peligroso** si viene de entrada del usuario).
  - **Ejemplo de ataque frenado:** si el usuario pasa `p_valor = "'; DROP TABLE persona; --"`, concatenar con `||` destruye la BD, mientras que `format('... WHERE dni = %L', p_valor)` o `EXECUTE '... WHERE dni = $1' USING p_valor;` lo neutraliza 100 %.
- **Escena 6.11 — Los 4 Patrones Universales de Stored Procedures en Examen + Mantenimiento (`ALTER`/`DROP`):**
  1. **Patrón 1 — Alta validada encadenada** (`sp_inserta_consulta` / `sp_inserta_tratamiento`).
  2. **Patrón 2 — Upsert condicional** (`IF FOUND THEN UPDATE ... ELSE INSERT ...`, ej. `sp_estudio` de Rec SP 2026).
  3. **Patrón 3 — Despacho multi-tabla con parámetro `OUT`** (ej. `sp_calcula` de 2da Rec SP 2026 que distingue paciente vs empleado y devuelve un conteo).
  4. **Patrón 4 — Transacciones por lote con `COMMIT`/`ROLLBACK` dentro de `PROCEDURE`**.
  - Reglas de mantenimiento: `CREATE OR REPLACE PROCEDURE` (no permite cambiar tipos de parámetros `IN`/`OUT`), `DROP PROCEDURE nombre(tipos)` (solo el **dueño** o superusuario; con sobrecarga exige indicar los tipos de argumentos).

---

## PARTE B — VIDEO 6B: PRÁCTICA, CRITERIOS DE EXAMEN Y pgAdmin 4 REAL

**Slug sugerido:** `bd2_u6_b_practica_examen_pgadmin`  
**Capturas reales disponibles:** `24` PNGs limpios en `04_P2_U6_Stored_Procedures\assets\raw\paso_01.png`–`paso_24.png` (NO se re-graban).  
**Duración estimada:** `14–18 min`
- **Acto 1:** Criterio universal aplicado a **todas las variantes 2026 (1T, 2T, Rec 1, Rec 2)** y **Quiz 2 (P1, P3–P8, P10, P12–P13)**.
- **Acto 2:** Recorrido real en **pgAdmin 4** (`paso_01` a `paso_24`) con `seek-safe-camera-rig` + recuadros discretos `2px`: creación GUI de `sp_inserta_consulta` (pestañas General, Definition, Arguments, Code, SQL), prueba válida + los 3 errores `P0001` (paciente/empleado/consultorio inexistentes), verificación en tabla `consulta` y demostración completa del procedimiento con `OUT` (`sp_cuenta_consultas` retornando `p_total = 6`).
