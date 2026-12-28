# Parcial 2 · Unidad 7 — Functions (`RETURNS TABLE`)

## 1. Fundamentos y Teoría Completa (Nivel Examen Libre · Sin Resúmenes)

**Puente de origen:** En la Unidad 6 creaste **Stored Procedures** que ejecutan acciones mediante `CALL`, pero no pueden colocarse dentro de un `SELECT`, un `WHERE`, un `FROM` ni un `TRIGGER`. Cuando necesitás encapsular un cálculo reutilizable o devolver un listado tabular filtrable directamente en SQL, el objeto obligatorio en PostgreSQL es la **`FUNCTION` (`CREATE FUNCTION`)**.

### 1.1. Los 3 Modos de Retorno y Cómo Invocar Cada Uno

1. **Retorno Escalar (`RETURNS NUMERIC` / `INTEGER` / `VARCHAR` / `BOOLEAN`):** Devuelve un único valor y termina inmediatamente al ejecutar `RETURN valor;`. Se invoca con `SELECT fn_iva(1000);` o dentro de `WHERE sueldo > fn_sueldo_promedio()`.
   - **Caso límite / error:** Si el flujo llega al `END;` sin ejecutar ningún `RETURN`, PostgreSQL lanza **`ERROR: control reached end of function without RETURN`**.
   - **Caso `RETURNS VOID`:** Válido en `FUNCTION` (a diferencia de `PROCEDURE`), indica que no devuelve ningún valor.
2. **Conjunto de Filas de Tabla Existente (`RETURNS SETOF empleado`):** Devuelve 0, 1 o muchas filas con la estructura exacta de una tabla o tipo compuesto ya existente. Se invoca en el `FROM`: `SELECT * FROM fn_activos();`. **Limitación:** si necesitás sumar columnas de otra tabla (`persona.apellido`, `cargo.cargo`), `SETOF empleado` no alcanza.
3. **Tabla Virtual a Medida (`RETURNS TABLE (col1 tipo1, col2 tipo2, ...)`):** Define exactamente las columnas de salida personalizadas para reportes, `JOIN`s y devolución de registros actualizados.
   - **Invocación correcta vs trampa:** Siempre se llama con **`SELECT * FROM fn_modifica_sueldo('empleado', 12, 2500000);`** (incluso permite agregar `WHERE`, `ORDER BY` o `JOIN` encima). Si escribís `SELECT fn_modifica_sueldo(...);` sin `FROM`, PostgreSQL empaqueta cada fila como un texto `record` `(12,"PEREZ",...)` en una sola columna.

### 1.2. `RETURN` frente a `RETURN NEXT` frente a `RETURN QUERY` (Por Dentro del Motor)

| Sentencia | Cómo trabaja en memoria | Uso típico | Comportamiento especial |
| :--- | :--- | :--- | :--- |
| **`RETURN expr;`** | Devuelve 1 valor escalar y **corta** la función al instante. | Funciones escalares (`RETURNS numeric`). | No sirve para múltiples filas. |
| **`RETURN NEXT;`** | Agrega **1 fila** al buffer de salida y **NO corta** la función; continúa la siguiente iteración. | Dentro de bucles (`FOR ... LOOP`) con cálculos condicionales complejos fila por fila. | Puede invocarse muchas veces antes de un `RETURN;` final vacío. |
| **`RETURN QUERY SELECT ...;`** | Inyecta el resultado de una **consulta entera** de una sola vez en el buffer de salida. | `SELECT ... JOIN` o `UPDATE ... RETURNING`. Más eficiente en conjuntos grandes. | Pueden encadenarse varios `RETURN QUERY` seguidos. Si devuelve 0 filas, retorna tabla vacía (no error). |
| **`RETURN QUERY EXECUTE format(...);`** | Igual que `RETURN QUERY` pero sobre SQL dinámico. | Cuando la tabla o columna varía según un parámetro. | Proteger siempre con `%I` / `%L` o `USING`. |

### 1.3. Sobrecarga, Límites de `CREATE OR REPLACE`, Volatilidad, `STRICT` y UDTs/UDFs

**Sobrecarga (Polimorfismo por firma):** PostgreSQL permite múltiples funciones con el **mismo nombre** siempre que difieran en la **cantidad o tipos de parámetros de entrada (`IN`)**: por ejemplo, `fn_buscar(INTEGER)` (por ID) y `fn_buscar(VARCHAR)` (por DNI) conviven sin conflicto.
- **Contraejemplo que FALLA:** Dos funciones con el mismo nombre y mismos tipos de entrada pero distinto tipo de retorno (`fn_x(INT) RETURNS INT` vs `fn_x(INT) RETURNS TEXT`) son rechazadas porque al llamar `fn_x(5)` habría ambigüedad.
- **Trampa de `DEFAULT`:** `fn_x(INT)` y `fn_x(INT, INT DEFAULT 0)` colisionan al llamar `fn_x(5)` (`function fn_x(integer) is not unique`).
- **Borrado con sobrecarga:** `DROP FUNCTION fn_buscar(VARCHAR);` exige indicar los tipos exactos.

**Cuándo `CREATE OR REPLACE FUNCTION` FALLA y exige `DROP FUNCTION`:** `CREATE OR REPLACE` solo puede modificar el **cuerpo interno**, comentarios o `SECURITY`. Si intentás cambiar el **tipo de retorno**, las columnas de `RETURNS TABLE(...)` o el **nombre de un parámetro**, PostgreSQL lanza error y exige `DROP FUNCTION IF EXISTS ...;` primero. Y ojo: si cambiás el **tipo de un parámetro de entrada**, PostgreSQL **NO reemplaza** la vieja sino que crea una **segunda función sobrecargada** dejando código viejo oculto!

**Volatilidad y `STRICT` (Examen Libre):**
- **`VOLATILE` (por defecto):** Puede modificar tablas (`INSERT`/`UPDATE`/`DELETE`) o devolver distintos valores (ej. `fn_modifica_sueldo`, `random()`).
- **`STABLE`:** Solo lectura; dentro de una misma consulta devuelve siempre el mismo resultado para las mismas entradas (ej. `CURRENT_DATE`, `fn_medicamento_paciente` → optimizable con índices).
- **`IMMUTABLE`:** Depende solo de sus parámetros, jamás cambia (ej. `fn_iva(monto)` → permite crear índices funcionales). **Error grave:** marcar como `IMMUTABLE` una función que lee tablas devuelve resultados obsoletos.
- **`STRICT` (`RETURNS NULL ON NULL INPUT`):** Si algún argumento es `NULL`, devuelve `NULL` sin ejecutar el cuerpo (**contraejemplo:** si querés lanzar `RAISE EXCEPTION` ante un `NULL`, NO marques `STRICT`).

**UDTs y UDFs (Quiz 2 P9 y P11):** Las funciones definidas por el usuario (`UDF`) complementan los tipos definidos por el usuario (`UDT`: `Composite`, `Enumerated`, `Range`, `Shell`, `External`), aportando modularidad, reutilización y mayor rendimiento al ejecutarse dentro del servidor.

### 1.4. Las 2 Trampas Técnicas Mortales de `RETURNS TABLE`

1. **`ERROR: structure of query does not match function result type`:** Ocurre cuando declarás `apellido VARCHAR(50)` en `RETURNS TABLE(...)` pero la columna real `public.persona.apellido` es **`VARCHAR(100)`** (o ponés `INTEGER` cuando un `COUNT(*)` devuelve `BIGINT`). **Solución:** consultar `information_schema.columns` antes de escribir la firma, o aplicar `CAST(p.apellido AS VARCHAR(50))` explícito.
2. **`ERROR: column reference "id_empleado" is ambiguous`:** Las columnas declaradas dentro de `RETURNS TABLE(id_empleado INT, ...)` actúan internamente como variables **`OUT`** visibles en todo el cuerpo. Si escribís `WHERE id_empleado = p_id` sin alias de tabla, choca la variable `OUT` con la columna `empleado.id_empleado`. **Solución obligatoria:** calificar siempre con alias (**`WHERE e.id_empleado = p_id`**).

## 2. Criterio Reutilizable de Examen (Cómo Resolver Cualquier Variante)

### 2.1. Tabla de decodificación del enunciado

| Frase disparadora del enunciado | Qué significa / Regla oculta | Qué tenés que escribir |
| :--- | :--- | :--- |
| **"Escriba la funcion fn_... debe devolver un listado"** | Objeto `FUNCTION` con salida tabular. | `CREATE OR REPLACE FUNCTION fn_...(...) RETURNS TABLE (...)` |
| **"Si p_tabla es X ... si es Y ... si es Z"** | Despacho dinámico por nombre de tabla. | `CASE LOWER(TRIM(p_tabla)) WHEN 'x' THEN ... WHEN 'y' THEN ...` |
| **"para cualquier otro valor enviar error y terminar"** | Rama por defecto obligatoria. | `ELSE RAISE EXCEPTION 'Tabla "%" inválida...', p_tabla; END CASE;` |
| **"recuerde hacer todos los controles de existencia"** | Validar que el `p_id` exista **antes** de modificar/retornar. | `IF NOT FOUND THEN RAISE EXCEPTION ...; END IF;` (o `IF NOT EXISTS (...)`). |
| **"Prueba: select * from fn_...(...)"** | Una función tabular se invoca en el `FROM`. | **`SELECT * FROM`** `fn_modifica_sueldo('empleado', 12, 2500000);` |

### 2.2. Matriz de variantes 2025–2026

| Examen | Función | Parámetros | Ramas del `CASE` | Columnas de `RETURNS TABLE` |
| :--- | :--- | :--- | :--- | :--- |
| **SP 2026 (1T — Modelo)** | `fn_modifica_sueldo` | `(p_tabla, p_id, p_sueldo)` | `'empleado'`, `'especialidad'`, `'cargo'` | `id_empleado`, `apellido`, `nombre`, `sueldo`, `nombre_cargo`, `nombre_especialidad` |
| **SP 2026 (2T)** | `fn_modifica_precio` | `(p_tabla, p_id, p_precio)` | `'medicamento'`, `'clasificacion'`, `'laboratorio'` | `id_medicamento`, `nombre`, `presentacion`, `precio`, `laboratorio`, `clasificacion` |
| **Rec SP 2026 (1ra Rec)** | `fn_pago_factura` | `(p_dni, p_nro_factura, p_monto)` | 3 caminos: alta factura nueva / pago + saldo cero + `pagada='S'` / error si DNI no coincide | Factura actualizada (`RETURN QUERY`) |
| **2da Rec SP 2026** | `fn_medicamento_paciente` | `(p_dni, p_fecha)` | Solo lectura: valida `p_fecha <= CURRENT_DATE`, existencia del paciente y `LIMIT 1` | Listado filtrado de medicamentos del paciente (`RETURN QUERY`) |

### 2.3. Trampas eliminatorias de la cátedra

**Trampa 1 — Cambiar la firma o columnas de `RETURNS TABLE` con `CREATE OR REPLACE`:** PostgreSQL **prohíbe** cambiar los parámetros de entrada o la estructura del `RETURNS TABLE` mediante `CREATE OR REPLACE FUNCTION`. Primero hay que ejecutar **`DROP FUNCTION IF EXISTS public.fn_...(...);`** y recién volver a crearla.

**Trampa 2 — Olvidar el prefijo de tabla en `WHERE` cuando una columna coincide con `RETURNS TABLE`:** Al declarar `id_empleado INT` en `RETURNS TABLE`, `id_empleado` se vuelve una variable visible dentro del cuerpo. Si escribís `WHERE id_empleado = p_id`, PostgreSQL lanza **`column reference "id_empleado" is ambiguous`**. Calificá siempre con alias (**`WHERE e.id_empleado = p_id`**).

**Trampa 3 — No validar `ELSE` ni `id` inexistente:** Sin `IF NOT EXISTS` / `IF NOT FOUND`, un ID inexistente devuelve simplemente 0 filas sin advertir que no existía.

**Trampa 4 — Usar `CALL` en lugar de `SELECT * FROM`:** `CALL` funciona únicamente para `PROCEDURE`; las `FUNCTION` siempre se invocan con `SELECT`.

## 3. Conexión con los Quizzes Oficiales 2026

**Fuente oficial:** `Quiz 2 (Stored Procedure & Function) - 2026 - 1er turno`.

| Pregunta | Qué evalúa el Quiz 2 2026 | Respuesta correcta oficial | Impacto en el parcial |
| :--- | :--- | :--- | :--- |
| **P1 y P12** | Comparativa `Procedure` vs `Function`. | `Function`: se llama con `SELECT`, `RETURNS` obligatorio, admite `RETURNS TABLE`, se puede usar dentro de consultas y en `TRIGGERS`, **no** admite transacciones internas. | Define la elección exacta de `FUNCTION` para `fn_modifica_sueldo`. |
| **P2** | Comparativa `RETURN QUERY` vs `RETURN NEXT`. | `RETURN QUERY`: resultado de consulta entera, más eficiente para conjuntos grandes; `RETURN NEXT`: fila por fila dentro de bucles. | Explica por qué cada rama usa `RETURN QUERY SELECT ...`. |
| **P3** | Reglas de `CREATE OR REPLACE FUNCTION` y sobrecarga. | La **sobrecarga** permite varias funciones con igual nombre y distintos parámetros; `SECURITY INVOKER` por defecto; se borra con **`DROP FUNCTION`** (no `DELETE FUNCTION`). | Regla exacta al modificar o recrear la función. |
| **P9 y P11** | UDTs (`External`, `Shell`, `Composite`, `Range`, `Enumerated`) y UDFs. | Permiten nuevas funcionalidades, mejor performance ejecutando dentro del motor y reutilización. | Base conceptual de la Unidad 7. |

## 4. Resolución del Ejercicio Modelo de Parcial

### [Segundo Parcial 2026 — 1er Turno] — Ejercicio N° 2: Function

> [!example] **Enunciado**
> **Ejercicio N° 2: Function**
>
> Escriba la funcion `fn_modifica_sueldo` para modificar el sueldo de los empleados, la misma recibirá 3 parámetros, `p_tabla`, `p_id` y `p_sueldo`. Si `p_tabla` es `"empleado"` el parámetro `p_id` es del id de un empleado y debe modificar el sueldo del empleado pasado como parámetro por el valor `p_sueldo`, si `p_tabla` es `"especialdad"`, `p_id` es el id de una especialidad y debe modificar el sueldo de todos los empleados que tengan dicha especialidad por el valor de `p_sueldo`, si `p_tabla` es `"cargo"`, `p_id` es el id de un cargo y debe modificar el sueldo de todos los empleados que tenga dicho cargo con el valor de `p_sueldo`, para cualquier otro valor de `p_tabla` la funcion debe enviar un mensaje de error y terminar la ejecución.
>
> La funcion debe devolver en todos los casos un listado de todos los registros modificados con los siguientes campos, Id del empleado, apellido, nombre, sueldo del empleado, nombre del cargo y el nombre de la especialidad.
>
> Se recomienda usar la siguiente firma `fn_modifica_sueldo (p_tabla varchar, p_id integer, p_sueldo numeric (9,2))`
>
> Nota: recuerde hacer todos los controles de existencia
>
> Prueba:
> `select * from fn_modifica_sueldo ('empleado', 12, 2500000);`
> `select * from fn_modifica_sueldo ('especialidad', 3, 3200000);`
> `select * from fn_modifica_sueldo ('cargo', 5, 1800000);`

#### Resumen de pasos y dependencias

**Pedido** : `fn_modifica_sueldo` con `RETURNS TABLE` (6 columnas) + 3 ramas (`empleado`, `especialidad`, `cargo`) + 4 controles de error

 1 - **Datos Explícitos** : $\textcolor{#2563eb}{\text{p\_tabla}}$ , $\textcolor{#2563eb}{\text{p\_id}}$ , $\textcolor{#2563eb}{\text{p\_sueldo}}$

 2 - **Datos Implícitos** : $\textcolor{#0ea5e9}{\text{textos reales VARCHAR(100)}}$ , $\textcolor{#0ea5e9}{\text{alias e.id\_empleado}}$ , $\textcolor{#0ea5e9}{\text{LOWER(TRIM(p\_tabla))}}$

 3 - $\textcolor{#dc2626}{\text{CASE}} \to \text{validar existencia} \to \text{UPDATE empleado}$ **( x 1 , 2 )**

 4 - $\textcolor{#dc2626}{\text{RETURN QUERY}} \to \textcolor{#16a34a}{\text{SELECT * FROM fn\_modifica\_sueldo(...)}}$ **( x 3 )**

#### Resolución SQL completa ejecutada en `hospital_guia`

```sql
CREATE FUNCTION public.fn_modifica_sueldo(
    IN p_tabla character varying,
    IN p_id integer,
    IN p_sueldo numeric
)
RETURNS TABLE (
    id_empleado integer,
    apellido character varying,
    nombre character varying,
    sueldo numeric,
    nombre_cargo character varying,
    nombre_especialidad character varying
)
LANGUAGE plpgsql
AS $BODY$
BEGIN
    CASE LOWER(TRIM(p_tabla))
        WHEN 'empleado' THEN
            UPDATE empleado e SET sueldo = p_sueldo WHERE e.id_empleado = p_id;
            IF NOT FOUND THEN
                RAISE EXCEPTION 'No existe empleado con id %', p_id;
            END IF;
            RETURN QUERY
            SELECT e.id_empleado, p.apellido, p.nombre, e.sueldo, c.cargo, esp.especialidad
            FROM empleado e
            JOIN persona p ON p.id_persona = e.id_empleado
            JOIN cargo c USING (id_cargo)
            JOIN especialidad esp USING (id_especialidad)
            WHERE e.id_empleado = p_id
            ORDER BY e.id_empleado;

        WHEN 'especialidad' THEN
            IF NOT EXISTS (SELECT 1 FROM especialidad WHERE id_especialidad = p_id) THEN
                RAISE EXCEPTION 'No existe especialidad con id %', p_id;
            END IF;
            UPDATE empleado e SET sueldo = p_sueldo WHERE e.id_especialidad = p_id;
            RETURN QUERY
            SELECT e.id_empleado, p.apellido, p.nombre, e.sueldo, c.cargo, esp.especialidad
            FROM empleado e
            JOIN persona p ON p.id_persona = e.id_empleado
            JOIN cargo c USING (id_cargo)
            JOIN especialidad esp USING (id_especialidad)
            WHERE e.id_especialidad = p_id
            ORDER BY e.id_empleado;

        WHEN 'cargo' THEN
            IF NOT EXISTS (SELECT 1 FROM cargo WHERE id_cargo = p_id) THEN
                RAISE EXCEPTION 'No existe cargo con id %', p_id;
            END IF;
            UPDATE empleado e SET sueldo = p_sueldo WHERE e.id_cargo = p_id;
            RETURN QUERY
            SELECT e.id_empleado, p.apellido, p.nombre, e.sueldo, c.cargo, esp.especialidad
            FROM empleado e
            JOIN persona p ON p.id_persona = e.id_empleado
            JOIN cargo c USING (id_cargo)
            JOIN especialidad esp USING (id_especialidad)
            WHERE e.id_cargo = p_id
            ORDER BY e.id_empleado;

        ELSE
            RAISE EXCEPTION 'Tabla "%" inválida. Use: empleado, especialidad o cargo.', p_tabla;
    END CASE;
END;
$BODY$;
```

## 5. Paso a Paso Real en pgAdmin 4 (22 Capturas Atómicas)

#### Paso 01 — Estado inicial de `Functions` y empleados de `especialidad = 3`

Ubicar el nodo **`Functions`** (`1`) en `hospital_guia → public` y observar en `Data Output` los **13 empleados** reales de `ODONTOLOGIA` (`id_especialidad = 3`) (`2`).

![Paso 01 — Nodo Functions y 13 filas previas](./assets/raw/paso_01.png)

#### Paso 02 — Verificar largos reales (`character varying(100)`)

Ejecutar `information_schema.columns` (`1`). Confirmar que `cargo`, `especialidad`, `nombre` y `apellido` son **`character varying(100)`** y `sueldo` es **`numeric(9,2)`** (`2`).

![Paso 02 — Tipos reales de las columnas](./assets/raw/paso_02.png)

#### Paso 03 — Sueldos **ANTES** de llamar a `fn_modifica_sueldo`

Consultar los IDs `2`, `12` y `44` (`1`). **`Data Output`** registra: `2 = 88400.00`, `12 = 70200.00`, `44 = 83200.00` (`2`).

![Paso 03 — Sueldos originales antes](./assets/raw/paso_03.png)

#### Paso 04 — Abrir `Functions → Create → Function...`

Clic derecho sobre **`Functions`**, hover en **`Create`** (`1`) y clic en **`Function...`** (`2`).

![Paso 04 — Menú Create Function](./assets/raw/paso_04.png)

#### Paso 05 — Pestaña `General` de `fn_modifica_sueldo`

En **`General`** (`1`), escribir **`fn_modifica_sueldo`** en `Name` (`2`).

![Paso 05 — General de fn_modifica_sueldo](./assets/raw/paso_05.png)

#### Paso 06 — Pestaña `Definition` (`Language: plpgsql`)

Cambiar a **`Definition`** (`1`) y seleccionar **`plpgsql`** (`2`).

![Paso 06 — Language plpgsql](./assets/raw/paso_06.png)

#### Paso 07 — Agregar **Argumento 1** (`IN p_tabla`)

Pulsar **`+`** (`1`) y cargar `character varying | IN | p_tabla` (`2`).

![Paso 07 — Argumento 1 p_tabla](./assets/raw/paso_07.png)

#### Paso 08 — Agregar **Argumento 2** (`IN p_id`)

Pulsar **`+`** (`1`) y cargar `integer | IN | p_id` (`2`).

![Paso 08 — Argumento 2 p_id](./assets/raw/paso_08.png)

#### Paso 09 — Agregar **Argumento 3** (`IN p_sueldo`)

Pulsar **`+`** (`1`) y cargar `numeric | IN | p_sueldo` (`2`). Ya figuran los 3 parámetros de entrada.

![Paso 09 — Los 3 parámetros de entrada](./assets/raw/paso_09.png)

#### Paso 10 — Habilitar `Custom return type?` con `TABLE(...)`

Activar el switch **`Custom return type?`** (`1`) y escribir `TABLE(id_empleado integer, apellido character varying, nombre character varying, sueldo numeric, nombre_cargo character varying, nombre_especialidad character varying)` en `Return type` (`2`).

![Paso 10 — Custom return type TABLE](./assets/raw/paso_10.png)

#### Paso 11 — Pestaña `Code` (cuerpo `CASE` + `RETURN QUERY`)

Abrir **`Code`** (`1`) y pegar **únicamente** el bloque `BEGIN ... CASE ... RETURN QUERY ... END;` (`2`).

![Paso 11 — Cuerpo PL/pgSQL en Code](./assets/raw/paso_11.png)

#### Paso 12 — Pestaña `SQL` autogenerada y guardado

Revisar en **`SQL`** (`1`) la firma completa **`RETURNS TABLE(...)`** (`2`) y hacer clic en **`Save`** (`3`).

![Paso 12 — SQL de fn_modifica_sueldo](./assets/raw/paso_12.png)

#### Paso 13 — Confirmar `fn_modifica_sueldo` en el Object Explorer

Expandir **`Functions (1)`** (`1`) y verificar **`fn_modifica_sueldo(...)`** (`2`).

![Paso 13 — Function visible en árbol](./assets/raw/paso_13.png)

#### Paso 14 — Prueba válida 1: rama **`'empleado'`** (`id = 12`)

Ejecutar **`SELECT * FROM public.fn_modifica_sueldo('empleado', 12, 2500000);`** (`1`). **`Data Output`** devuelve **`1 fila`**: `12 | ORTIZ | HUGO HUMBERTO | 2500000.00 | AUXILIAR LACTARIO | SIN ESPECIADAD MEDICA` (`2`).

![Paso 14 — Rama empleado](./assets/raw/paso_14.png)

#### Paso 15 — Prueba válida 2: rama **`'especialidad'`** (`id = 3`)

Ejecutar **`SELECT * FROM public.fn_modifica_sueldo('especialidad', 3, 3200000);`** (`1`). **`Data Output`** devuelve las **13 filas** de `ODONTOLOGIA` actualizadas a **`3200000.00`** (`2`).

![Paso 15 — Rama especialidad (13 filas)](./assets/raw/paso_15.png)

#### Paso 16 — Prueba válida 3: rama **`'cargo'`** (`id = 5`)

Ejecutar **`SELECT * FROM public.fn_modifica_sueldo('cargo', 5, 1800000);`** (`1`). **`Data Output`** devuelve **`1 fila`**: `2 | LLARAVE ROJAS | YEISON CAMILO | 1800000.00 | JEFE DE PERSONAL` (`2`).

![Paso 16 — Rama cargo](./assets/raw/paso_16.png)

#### Paso 17 — Error controlado 1: tabla inválida (`'paciente'`)

Ejecutar `SELECT * FROM public.fn_modifica_sueldo('paciente', 1, 1000);` (`1`). **`Messages`** corta con **`ERROR: Tabla "paciente" inválida. Use: empleado, especialidad o cargo.`** (`2`).

![Paso 17 — Error tabla inválida](./assets/raw/paso_17.png)

#### Paso 18 — Error controlado 2: `id_empleado` inexistente (`999999`)

Ejecutar `...('empleado', 999999, 1000);` (`1`). **`Messages`**: **`ERROR: No existe empleado con id 999999`** (`2`).

![Paso 18 — Error empleado inexistente](./assets/raw/paso_18.png)

#### Paso 19 — Error controlado 3: `id_especialidad` inexistente (`999999`)

Ejecutar `...('especialidad', 999999, 1000);` (`1`). **`Messages`**: **`ERROR: No existe especialidad con id 999999`** (`2`).

![Paso 19 — Error especialidad inexistente](./assets/raw/paso_19.png)

#### Paso 20 — Error controlado 4: `id_cargo` inexistente (`999999`)

Ejecutar `...('cargo', 999999, 1000);` (`1`). **`Messages`**: **`ERROR: No existe cargo con id 999999`** (`2`).

![Paso 20 — Error cargo inexistente](./assets/raw/paso_20.png)

#### Paso 21 — Verificación de catálogo (`information_schema.routines`)

Ejecutar la consulta sobre `information_schema.routines` (`1`). **`Data Output`** confirma: **`fn_modifica_sueldo | FUNCTION | PLPGSQL | record`** (`2`).

![Paso 21 — Catálogo routines](./assets/raw/paso_21.png)

#### Paso 22 — Verificación final de sueldos persistidos en `public.empleado`

Consultar nuevamente los IDs `2`, `12` y `44` (`1`). **`Data Output`** confirma el cambio real en disco: **`2 = 1800000.00`**, **`12 = 2500000.00`**, **`44 = 3200000.00`** (`2`).

![Paso 22 — Sueldos finales persistidos](./assets/raw/paso_22.png)

## 6. Cómo Comprobar que Está Bien (Verificación Real en pgAdmin)

**Comparativa ANTES (`paso_03.png`) vs DESPUÉS (`paso_22.png`):**

| `id_empleado` | `apellido` | Rama probada | Sueldo ANTES | Sueldo DESPUÉS |
| :---: | :--- | :--- | :---: | :---: |
| `2` | `LLARAVE ROJAS` | `'cargo', 5` | `88400.00` | **`1800000.00`** |
| `12` | `ORTIZ` | `'empleado', 12` | `70200.00` | **`2500000.00`** |
| `44` (+ 12 más) | `PARDO` (`ODONTOLOGIA`) | `'especialidad', 3` | `83200.00` | **`3200000.00`** |

**Los 4 errores controlados (`SQL state: P0001`, `paso_17`–`paso_20`):**
- `Tabla "paciente" inválida. Use: empleado, especialidad o cargo.`
- `No existe empleado con id 999999`
- `No existe especialidad con id 999999`
- `No existe cargo con id 999999`

## 7. Ficha de Producción para `MOTION GRAPHY`

| Parámetro | Valor |
| :--- | :--- |
| **Slug sugerido** | `bd2-p2-u7-functions-returns-table` |
| **Resolución y FPS** | `1280×720` @ `24 fps` (capturas limpias `assets/raw/` en `1024×640` reales de pgAdmin 4 (resaltado discreto `2px` + `seek-safe-camera-rig` en HyperFrames; PROHIBIDO flechas gruesas)) |
| **Voz recomendada** | `Charon` (estilo didáctico claro, español neutro latinoamericano) |
| **Duración objetivo** | `5:45 – 6:45 min` |
| **Total de capturas reales** | `22` PNGs (`./assets/raw/paso_01.png`–`paso_22.png` y `./assets/raw/paso_01.png`–`paso_22.png`) |

### Mapa de escenas sugerido para HyperFrames

1. **Escena 1 — Fundamentos (`0:00–0:45`):** `RETURN QUERY` vs `RETURN NEXT` y la trampa de coincidencia exacta de tipos (`VARCHAR(100)` vs `VARCHAR(50)`).
2. **Escena 2 — Criterio y Trampas (`0:45–1:30`):** `CASE LOWER(TRIM(p_tabla))`, alias `e.id_empleado` y por qué `DROP FUNCTION` es obligatorio al cambiar firma.
3. **Escena 3 — Creación paso a paso (`1:30–3:30`):** `paso_01` a `paso_13` (destacando `Custom return type?` con `TABLE(...)` en `paso_10`).
4. **Escena 4 — Las 3 ramas válidas (`3:30–4:45`):** `paso_14` (`1` fila), `paso_15` (`13` filas) y `paso_16` (`1` fila).
5. **Escena 5 — Los 4 errores y verificación final (`4:45–6:15`):** `paso_17` a `paso_22` (errores `P0001`, `information_schema.routines` y sueldos persistidos).

### Glosario fonético para el archivo `.tts`

| Término en pantalla | Lectura fonética recomendada |
| :--- | :--- |
| `RETURNS TABLE` | `riterns teibol` |
| `RETURN QUERY` | `ritern cueri` |
| `RETURN NEXT` | `ritern necst` |
| `CASE` | `keis` |
| `Custom return type` | `castom ritern taip` |
| `DROP FUNCTION` | `drop fanshon` |
| `SELECT * FROM` | `select asterisco from` |
