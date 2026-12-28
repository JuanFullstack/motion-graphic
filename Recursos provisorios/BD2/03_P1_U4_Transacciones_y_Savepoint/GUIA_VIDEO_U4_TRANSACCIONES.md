# Parcial 1 · Unidad 4 — Transacciones y `SAVEPOINT`

## 1. Fundamentos y Teoría Completa (Nivel Examen Libre · Sin Resúmenes)

**Puente de origen:** Después de diseñar tablas eficientes con índices y Blindar quién accede mediante roles y privilegios, falta garantizar que un conjunto de operaciones dependientes entre sí **jamás deje la base a mitad de camino** ni se corrompa cuando muchos usuarios trabajan al mismo tiempo.

**El problema central:** Sin transacciones (con **Auto-Commit** activado), cada sentencia SQL se graba de inmediato. Si en una transferencia bancaria se debita \$50.000 de la cuenta A y se corta la luz antes de acreditar la cuenta B, el dinero desaparece. Lo mismo ocurre al dar de alta un empleado en 3 tablas (`persona` → `empleado` → `trabajan`): un error en el paso 2 dejaría datos huérfanos e inconsistentes.

### 1.1. Propiedades `ACID`, Ciclo de Vida y Modos de Acceso

**Las 4 garantías `ACID` (con ejemplo de cumplimiento y de falla):**
1. **Atomicidad (`A`):** Unidad indivisible "todo o nada". Si falla el paso 3 de 5, el subsistema de recuperación revierte los pasos 1 y 2 automáticamente.
2. **Consistencia (`C`):** La BD solo transita entre estados que respetan `PK`, `FK`, `CHECK` y reglas de negocio. Si una sentencia viola `CHECK (sueldo > 0)`, la transacción no puede confirmar ese estado inválido.
3. **Aislamiento (`I`):** Los cambios intermedios de una transacción en curso son invisibles para otras sesiones hasta el `COMMIT`.
4. **Durabilidad (`D`):** Una vez confirmado el `COMMIT` (registrado en el WAL / disco), los cambios sobreviven incluso a un apagón un milisegundo después.

**Ciclo de vida de una transacción (5 estados):** Toda transacción comienza **Activa** (ejecutando lecturas/escrituras); al terminar su última sentencia pasa a **Parcialmente confirmada** (grabando en disco/WAL) y luego a **Confirmada (`COMMIT`)** → **Finalizada**. Si ocurre un error o se cancela desde Activa o Parcialmente confirmada, pasa a **Fallida** → **Abortada/Anulada (`ROLLBACK`)** → **Finalizada**.

**Modos de acceso (`READ WRITE` vs `READ ONLY`):** Por defecto una transacción abre en `READ WRITE`. Si se declara `BEGIN TRANSACTION READ ONLY;` (ideal para reportes críticos), cualquier intento accidental de `INSERT`/`UPDATE`/`DELETE` falla inmediatamente con **`ERROR: cannot execute UPDATE in a read-only transaction`**.

### 1.2. Control de Concurrencia: Bloqueos, Deadlocks, Marcas de Tiempo y `MVCC`

**Enfoque pesimista (Bloqueos / Locks) y Deadlocks:**
- **Bloqueo Compartido (`Read-lock` / `S`):** Múltiples sesiones leen la misma fila en simultáneo, pero nadie puede escribirla.
- **Bloqueo de Actualización (`U`):** Reserva la intención de modificar para evitar que dos lectores choquen al intentar escalar a escritura.
- **Bloqueo Exclusivo (`Write-lock` / `X`):** Impide lecturas y escrituras ajenas hasta finalizar la transacción.
- **Deadlock (Abrazo Mortal):** `T1` bloquea la fila `10` y pide la `20`; `T2` bloquea la fila `20` y pide la `10`. Ninguna puede avanzar hasta que el detector de PostgreSQL aborta a una con **`ERROR: deadlock detected`**.
- **Marcas de Tiempo (`Timestamps`):** Ordena transacciones por su sello temporal de inicio para decidir cuál prevalece.

**Enfoque de PostgreSQL — `MVCC` (Control de Concurrencia Multiversión):** En lugar de sobrescribir filas en el lugar bloqueando a todos los lectores, cada `UPDATE` genera una **nueva versión de la tupla** (`xmin`/`xmax`) y cada sesión trabaja sobre su **instantánea (`Snapshot`)**.
- **Regla de oro:** **"Los lectores nunca bloquean a los escritores, y los escritores nunca bloquean a los lectores."**
- **Ejemplo positivo:** `T1` actualiza `persona id = 5` sin hacer `COMMIT`; `T2` hace `SELECT` de `id = 5` y lee al instante la versión anterior confirmada sin esperar.
- **Contraejemplo real (dos escritores sí se esperan):** Si `T1` hace `UPDATE persona ... WHERE id = 5;` sin `COMMIT` y `T2` intenta hacer `UPDATE` sobre el **mismo `id = 5`**, `T2` sí queda esperando hasta que `T1` confirme o aborte.

### 1.3. Las 3 Anomalías + El Caso Trampa + Los 4 Niveles de Aislamiento

**Las 3 Anomalías clásicas y el caso trampa (carriles `T1` vs `T2`):**
1. **Lectura Sucia (`Dirty Read`):** `T1` cambia un sueldo de `100` a `999` (sin `COMMIT`), `T2` lee `999` y emite un recibo, y luego `T1` hace `ROLLBACK` → `T2` usó un dato fantasma que nunca se confirmó.
2. **Lectura No Repetible (`Non-Repeatable Read`):** `T1` lee `SELECT sueldo FROM emp WHERE id = 5;` (`100`). En el medio `T2` ejecuta `UPDATE emp SET sueldo = 150 WHERE id = 5; COMMIT;`. Cuando `T1` repite exactamente la misma lectura, ahora obtiene `150` dentro de la misma transacción.
3. **Lectura Fantasma (`Phantom Read`):** `T1` cuenta filas con `WHERE id_cargo = 2` (`10` filas). En el medio `T2` inserta un empleado nuevo con `id_cargo = 2` y hace `COMMIT`. Al repetir la consulta de rango, `T1` obtiene `11` filas.
4. **Caso Trampa "Ninguna Anomalía" (Quiz 1 P10 y P11):** Si `T1` lee `id = 1` y `T2` modifica `id = 10` (IDs distintos), o si `T1` consulta `id < 154` y `T2` borra `id > 154` (rangos disjuntos), **NO ocurre ninguna anomalía**.

**Los 4 Niveles de Aislamiento (Estándar SQL vs Comportamiento Real en PostgreSQL):**

| Nivel de aislamiento | Lectura Sucia | Lectura No Repetible | Lectura Fantasma | Comportamiento real en PostgreSQL |
| :--- | :---: | :---: | :---: | :--- |
| **`READ UNCOMMITTED`** | Posible (SQL) / **No** (PG) | Posible | Posible | PostgreSQL lo trata idéntico a `READ COMMITTED` (**jamás permite Dirty Read**). |
| **`READ COMMITTED`** **(defecto en PG)** | **No** | Posible | Posible | Cada sentencia ve un snapshot actualizado con los `COMMIT` previos. |
| **`REPEATABLE READ`** | **No** | **No** | Posible (SQL) / **No** (PG) | Congela un único snapshot al inicio; si 2 sesiones modifican la misma fila, aborta la segunda con **`SQL state 40001`** (`could not serialize access due to concurrent update`). |
| **`SERIALIZABLE`** | **No** | **No** | **No** | Evita incluso **Write Skew** (dos médicos de guardia que consultan al mismo tiempo y se dan de baja dejando 0 médicos). |

### 1.4. `SAVEPOINT`, Copiar vs Mover Esquemas y Carga/Borrado por Claves Foráneas

**Cómo rescata `SAVEPOINT` una transacción abortada:** En PostgreSQL, si en medio de un `BEGIN` de 10 pasos falla el paso 6 (por ej. una violación de `UNIQUE` o `FK`), el motor bloquea el bloque entero con **`ERROR: current transaction is aborted, commands ignored until end of transaction block`**. Si habías creado `SAVEPOINT sp_paso5;`, ejecutás **`ROLLBACK TO SAVEPOINT sp_paso5;`** y recuperás la transacción intacta desde el paso 5 sin perder los pasos 1–5. **`RELEASE SAVEPOINT`** descarta la marca liberando recursos pero conservando los cambios. **Regla absoluta:** jamás escribir `COMMIT;` y `ROLLBACK;` juntos al final, ni usar `ROLLBACK TO SAVEPOINT` después de un `COMMIT;`.

**Diferencia oculta entre los 3 comandos de Esquemas:**
1. **`CREATE TABLE rrhh.cargo AS SELECT * FROM public.cargo;`** → copia columnas y datos, dejando `public.cargo` intacta, **pero NO copia `PK`, `FK`, `DEFAULT` ni índices** (si otra tabla necesita referenciarla por FK, debés agregar `ALTER TABLE rrhh.cargo ADD PRIMARY KEY (id_cargo);`).
2. **`CREATE TABLE rrhh.cargo (LIKE public.cargo INCLUDING ALL);`** → copia la estructura completa con `PK`, `DEFAULT`, `CHECK` e índices (vacía, lista para poblar con `INSERT INTO ... SELECT *`).
3. **`ALTER TABLE public.persona SET SCHEMA rrhh;`** → **mueve físicamente** la tabla (desaparece de `public`), conservando todos sus datos, índices y constraints.

**Orden obligatorio por Claves Foráneas y trampa de tabla vacía (`COALESCE`):**
- **Inserción:** siempre **Padre → Hijo → Nieto** (`persona → empleado → trabajan`), aunque el enunciado los enumere al revés.
- **Eliminación:** siempre **Nieto → Hijo → Padre** (`trabajan → empleado → persona`).
- **Subconsultas sin IDs hardcodeados:** usar `(SELECT COALESCE(MAX(id_persona), 0) + 1 FROM ...)` porque si una tabla está vacía, `MAX(...)` devuelve `NULL` y **`NULL + 1` devuelve `NULL`** (fallaría la `PK NOT NULL`).

## 2. Criterio Reutilizable de Examen (Cómo Resolver Cualquier Variante)

### 2.1. Tabla de decodificación del enunciado

**Objetivo de la comparativa:** Traducir cada verbo del Ejercicio 3 de parcial al comando SQL exacto dentro del bloque `BEGIN ... COMMIT;`. **Cómo leerla:** Prestá máxima atención a la diferencia entre **copiar** y **mover** (filas 2 y 3) y al **orden invertido** en que la cátedra presenta las tablas del inciso `d)`.

| Frase disparadora del enunciado | Qué significa / Regla oculta | Qué tenés que escribir |
| :--- | :--- | :--- |
| **"Genere una única transacción con SAVEPOINT"** | Todo el ejercicio vive entre un solo `BEGIN;` y un solo `COMMIT;`. | `BEGIN; ... SAVEPOINT sp1; ... COMMIT;` |
| **"Copie las tablas X y Y al esquema Z"** | La tabla original **sigue en `public`** y se crea una copia en `Z`. | `CREATE TABLE Z.X AS SELECT * FROM public.X;` |
| **"Mueva las tablas A, B, C al esquema Z"** | La tabla **desaparece de `public`** y pasa a `Z` conservando datos y FKs. | `ALTER TABLE public.A SET SCHEMA Z;` |
| **"Inserte en: trabajan → empleado → persona"** | La cátedra suele listar las tablas **al revés** (nieto → hijo → padre). | **Invertir siempre:** primero `persona` (padre), luego `empleado` (hijo), último `trabajan` (nieto). |
| **"max(id_persona)+1" / "Id de Franco Colapinto"** | Prohibido hardcodear números mágicos (`114087`, `2`, `325`). | Usar **subconsultas escalares**: `(SELECT MAX(id_persona)+1 FROM ...)` y `(SELECT id_... WHERE ...)`. |
| **"Debe usar un punto de resguardo por cada tarea"** | Se coloca `SAVEPOINT` inmediatamente después de cada bloque lógico. | `SAVEPOINT sp_esquema;`, `sp_copias;`, `sp_movidas;`, `sp_persona;`, `sp_empleado;`. |

### 2.2. Árbol de decisión reutilizable (`Si te piden X → hacés Y`)

**Paso 0 — Verificá el esquema real y el orden de dependencias:** Antes de escribir `INSERT`, dibujá en un renglón la flecha de las claves foráneas (`persona` → `empleado` → `trabajan`). Siempre se inserta desde la tabla que **no depende de ninguna otra nueva** hasta la que referencia a las anteriores.

**Si copiás una tabla maestra que además tiene una `FK` entrante:** Recordá que `CREATE TABLE Z.cargo AS SELECT * FROM public.cargo;` copia **estructura básica y filas**, pero **no** copia la `PRIMARY KEY` ni las restricciones. Si luego necesitás apuntar una `FK` hacia `Z.cargo`, debés agregar `ALTER TABLE Z.cargo ADD PRIMARY KEY (id_cargo);` (como en `Rec PP 2025`).

**Si el `INSERT` falla en medio de la transacción:** En PostgreSQL, tras un error de sintaxis o constraint, la transacción queda en estado **abortado** (`current transaction is aborted`). Para poder seguir dentro de la misma transacción sin perder los pasos anteriores, se ejecuta **`ROLLBACK TO SAVEPOINT nombre;`** y luego se reintenta el bloque corregido.

### 2.3. Matriz de variantes 2025–2026

**Objetivo de la comparativa:** Comprobar que todos los parciales piden exactamente las mismas 4 etapas dentro de un único `BEGIN ... COMMIT;`. **Cómo leerla:** Verificá en la última columna cómo en **todos los exámenes** el enunciado invierte el orden de inserción.

| Examen | Esquema nuevo | Tablas copiadas | Tablas movidas | Orden real de `INSERT` (corregido) |
| :--- | :--- | :--- | :--- | :--- |
| **PP 2026 (2T — Modelo)** | `recursos_humanos` | `cargo`, `especialidad` | `persona`, `empleado`, `trabajan` | `persona` → `empleado` → `trabajan` (Franco Colapinto) |
| **PP 2026 (1T)** | `historia_clinica` | `consultorio`, `diagnostico` | `paciente`, `consulta`, `persona` | `persona` → `paciente` → `consulta` (Lionel Messi) |
| **Rec PP 2026** | `gestion_pacientes` | `obra_social`, `patologia` | `internacion`, `tratamiento` | `persona` → `paciente` → `internacion` (Angel Di Maria) |
| **PP 2025** | `facturación` | `paciente` | `internación`, `pago`, `factura`, `tratamiento` | `persona` → `paciente` → `factura` → `pago` (Juan Perez) |
| **Rec PP 2025** | `rrhh` | `cargo`, `especialidad` | `empleado`, `trabajan`, `turno` | `cargo` → `especialidad` → `empleado` → `trabajan` (Fabián Arias) |

### 2.4. Trampas eliminatorias de la cátedra

**Trampa 1 — Insertar en el orden en que aparece en el PDF:** Si ejecutás `INSERT INTO trabajan` antes que `empleado` o `persona`, PostgreSQL lanza error de **violación de clave foránea** y aborta toda la transacción.

**Trampa 2 — Confundir copiar con mover:** Usar `CREATE TABLE ... AS SELECT *` cuando pedían **mover** deja la tabla duplicada en `public`; usar `ALTER TABLE ... SET SCHEMA` cuando pedían **copiar** la hace desaparecer de `public`.

**Trampa 3 — Escribir `COMMIT;` y `ROLLBACK;` al final:** El cierre de la clase oficial lo remarca expresamente: **es un error** poner ambos al final de una misma transacción.

**Trampa 4 — Hardcodear IDs en lugar de subconsultas:** Aunque sepas que `CLINICA` es `2` o `MEDICO` es `325`, la cátedra descuenta puntaje si no usás `(SELECT id_... FROM ... WHERE ...)`.

## 3. Conexión con los Quizzes Oficiales 2026

**Fuente oficial:** `Quiz 1 (Índice y tipos de datos - usuarios y permisos - transacciones) - 1er turno` (`Quiz 1Parcial.pdf`). Las **Preguntas 7, 8, 9, 10, 11 y 12** evalúan concurrencia, niveles de aislamiento y escenarios `T1`/`T2`.

| Pregunta | Qué evalúa el Quiz 2026 | Respuesta correcta oficial | Regla clave para el parcial |
| :--- | :--- | :--- | :--- |
| **P7** | Emparejar las 4 técnicas de control de concurrencia. | Bloqueo de registros (evitar acceso simultáneo a la misma fila), Serialización (orden consistente), Control de versiones (múltiples versiones / MVCC), Aislamiento (no ver cambios sin confirmar). | No confundir **"Bloqueo de tablas"** con **"Bloqueo de registros"**. |
| **P8** | Tabla completa de Niveles de Aislamiento vs Anomalías. | `Serializable`: No/No/No; `Repeatable Read`: No/Posible/No; `Read Committed`: Posible/Posible/No; `Read Uncommitted`: Posible/Posible/Posible. | Memorizar la diagonal (`No → Posible`). |
| **P9** | Definir las 3 anomalías clásicas. | **Lectura no repetible** (una misma fila cambia sus valores), **Lectura fantasma** (cambia la cantidad de filas del conjunto), **Lectura sucia** (lee datos aún sin `COMMIT`). | Clave para resolver cualquier tabla `T1`/`T2`. |
| **P10** | `T1` lee `id=1`; `T2` actualiza **`id=10`** y hace `COMMIT`; `T1` vuelve a leer `id=1`. | **Ninguna** | ¡Trampa clásica! Tocan **distintos IDs** (`1` vs `10`). |
| **P11** | `T1` lee `id < 154`; `T2` borra **`id > 154`** y hace `COMMIT`; `T1` relee `id < 154`. | **Ninguna** | ¡Trampa de rangos disjuntos! `id < 154` e `id > 154` no se cruzan. |
| **P12** | `T1` actualiza `id=20` **sin `COMMIT`**; `T2` lee `id=20`; `T1` hace `ROLLBACK`. | **Lectura sucia** | `T2` leyó un cambio no confirmado que luego se revirtió. |

## 4. Resolución del Ejercicio Modelo de Parcial

### [Primer Parcial 2026 — 2do Turno] — Ejercicio N° 3: Transacciones

> [!example] **Enunciado**
> **EJERCICIO N° 3: Transacciones**
>
> Genere una única transacción que incluya puntos de resguardo (`SAVEPOINT`) para realizar las siguientes tareas:
> - **a)** Crear el esquema `recursos_humanos`
> - **b)** Copie las tablas `cargo` y `especialidad` al esquema `recursos_humanos`
> - **c)** Mueva las tablas `persona`, `empleado`, `trabajan` al esquema `recursos_humanos`
> - **d)** Inserte los siguientes registros en las tablas del esquema `recursos_humanos`
>
> **Tabla: `trabajan`**
>
> | `id_turno` | `id_empleado` | `inicio` | `fin` |
> | :--- | :--- | :--- | :--- |
> | id de `Tarde` | Id de `Franco Colapinto` | hoy | `null` |
>
> **Tabla: `empleado`**
>
> | `id_empleado` | `id_especialidad` | `id_cargo` | `fecha_ingreso` | `sueldo` | `fecha_baja` |
> | :--- | :--- | :--- | :--- | :--- | :--- |
> | Id de `Franco Colapinto` | Id de `CLINICA` | Id de `MEDICO` | hoy | `3500000.25` | `null` |
>
> **Tabla: `persona`**
>
> | `id_persona` | `nombre` | `apellido` | `dni` | `fecha_nac` | `sexo` | `domicilio` | `telefono` |
> | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
> | `max(id_persona)+1` | `Franco` | `Colapinto` | `9999850` | `27-05-2003` | `Masculino` | `Pilar, Bs. As` | `100000` |

#### Resumen de pasos y dependencias

**Pedido** : `recursos_humanos` , copias (`cargo`, `especialidad`) , movidas (`persona`, `empleado`, `trabajan`) , alta encadenada con `SAVEPOINT` y `COMMIT`

 1 - **Datos Explícitos** : $\textcolor{#2563eb}{\text{DNI 9999850}}$ , $\textcolor{#2563eb}{\text{sueldo 3500000.25}}$ , $\textcolor{#2563eb}{\text{CLINICA / MEDICO / Tarde}}$

 2 - **Datos Implícitos** : $\textcolor{#0ea5e9}{\text{orden padre → hijo → nieto}}$ , $\textcolor{#0ea5e9}{\text{tabla real turnos}}$ , $\textcolor{#0ea5e9}{\text{sin DEFAULT serial}}$

 3 - $\textcolor{#dc2626}{\text{CREATE SCHEMA}} + \text{copias} + \text{ALTER SET SCHEMA}$ **( x 1 )**

 4 - $\textcolor{#dc2626}{\text{INSERT persona}} \to \textcolor{#dc2626}{\text{INSERT empleado}} \to \textcolor{#dc2626}{\text{INSERT trabajan}}$ **( x 1 , 2 , 3 )**

 5 - $\textcolor{#16a34a}{\text{COMMIT;}}$ **( x 3 , 4 )**

> [!warning] **Diferencias verificadas con el esquema real de `hospital_guia` (PostgreSQL 18)**
> - La tabla referenciada por `trabajan.id_turno` se llama **`public.turnos`** (no `turno`).
> - **`persona`** tiene `id_persona`, `nombre`, `apellido`, `dni`, `fechanac`, `domicilio`, `telefono` (sin columna `sexo`, y usa `fechanac` en vez de `fecha_nacimiento`).
> - **`empleado`** tiene `id_empleado`, `fechaingreso`, `sueldo`, `id_especialidad`, `id_cargo` (sin columna `fecha_baja`, y usa `fechaingreso` en vez de `fecha_ingreso`).
> - Ninguna de las dos tablas posee secuencia `DEFAULT`: los IDs se calculan explícitamente con `(SELECT MAX(id_persona)+1 FROM recursos_humanos.persona)`.

#### Resolución SQL ejecutada en `hospital_guia`

```sql
BEGIN;

-- a) Crear esquema
CREATE SCHEMA recursos_humanos;
SAVEPOINT sp_esquema;

-- b) COPIAR tablas maestras (siguen existiendo en public)
CREATE TABLE recursos_humanos.cargo AS
  SELECT * FROM public.cargo;
CREATE TABLE recursos_humanos.especialidad AS
  SELECT * FROM public.especialidad;
SAVEPOINT sp_copias;

-- c) MOVER tablas operativas (desaparecen de public)
ALTER TABLE public.persona SET SCHEMA recursos_humanos;
ALTER TABLE public.empleado SET SCHEMA recursos_humanos;
ALTER TABLE public.trabajan SET SCHEMA recursos_humanos;
SAVEPOINT sp_movidas;

-- d.1) PADRE: persona
INSERT INTO recursos_humanos.persona
  (id_persona, nombre, apellido, dni, fechanac, domicilio, telefono)
VALUES (
  (SELECT MAX(id_persona)+1 FROM recursos_humanos.persona),
  'Franco', 'Colapinto', '9999850',
  '2003-05-27', 'Pilar, Bs. As', '100000'
);
SAVEPOINT sp_persona;

-- d.2) HIJO: empleado (subconsultas sin IDs hardcodeados)
INSERT INTO recursos_humanos.empleado
  (id_empleado, fechaingreso, sueldo, id_especialidad, id_cargo)
VALUES (
  (SELECT id_persona FROM recursos_humanos.persona WHERE dni='9999850'),
  CURRENT_DATE, 3500000.25,
  (SELECT id_especialidad FROM recursos_humanos.especialidad WHERE especialidad='CLINICA'),
  (SELECT id_cargo FROM recursos_humanos.cargo WHERE cargo='MEDICO')
);
SAVEPOINT sp_empleado;

-- d.3) NIETO: trabajan (tabla real public.turnos)
INSERT INTO recursos_humanos.trabajan (id_turno, id_empleado, inicio, fin)
VALUES (
  (SELECT id_turno FROM public.turnos WHERE turno='Tarde'),
  (SELECT id_persona FROM recursos_humanos.persona WHERE dni='9999850'),
  CURRENT_DATE, NULL
);

COMMIT;
```

## 5. Paso a Paso Real en pgAdmin 4 (Capturas Atómicas)

Las transacciones y `SAVEPOINT` se ejecutan **siempre en Query Tool** sobre una misma pestaña abierta (cada pestaña mantiene su propia sesión transaccional).

#### Paso 01 — Confirmar esquemas iniciales (`Schemas (2)`)

En el Object Explorer de `hospital_guia`, confirmar que solo existen `mantenimiento` y `public` (**no** existe `recursos_humanos`) (`1`) y revisar que las columnas no tienen valor `DEFAULT` (`2`).

![Paso 01 — Esquemas iniciales](./assets/raw/paso_01.png)

#### Paso 02 — Ubicación inicial de las 5 tablas (`public`)

Consultar `information_schema.tables` (`1`). **`Data Output`** confirma que `cargo`, `empleado`, `especialidad`, `persona` y `trabajan` viven todas únicamente en **`public`** (`2`).

![Paso 02 — Ubicación inicial](./assets/raw/paso_02.png)

#### Paso 03 — Verificar que `Franco Colapinto` no existe aún

Ejecutar `SELECT ... FROM public.persona WHERE dni = '9999850';` (`1`). **`Data Output`** devuelve **`Total rows: 0`** (`2`).

![Paso 03 — DNI inexistente](./assets/raw/paso_03.png)

#### Paso 04 — Fase 1: `BEGIN`, esquema y copias con `SAVEPOINT`

Ejecutar `BEGIN;`, `CREATE SCHEMA recursos_humanos;`, `SAVEPOINT sp_esquema;` (`1`), las dos copias `CREATE TABLE ... AS SELECT *` (`2`) y `SAVEPOINT sp_copias;`. **`Messages`** confirma **`SAVEPOINT / Query returned successfully in 67 msec.`** (`3`).

![Paso 04 — BEGIN, esquema y copias](./assets/raw/paso_04.png)

#### Paso 05 — Fase 2: mover tablas (`ALTER TABLE ... SET SCHEMA`)

Ejecutar los tres `ALTER TABLE ... SET SCHEMA recursos_humanos;` y `SAVEPOINT sp_movidas;` (`1`). **`Messages`** confirma **`SAVEPOINT`** (`2`).

![Paso 05 — Tablas movidas](./assets/raw/paso_05.png)

#### Paso 06 — Fase 3: insertar padre (`persona`)

Ejecutar el `INSERT INTO recursos_humanos.persona` con `(SELECT MAX(id_persona)+1 ...)` y `SAVEPOINT sp_persona;` (`1`). **`Messages`** confirma **`SAVEPOINT`** (`2`).

![Paso 06 — Insert persona](./assets/raw/paso_06.png)

#### Paso 07 — Demo viva de `ROLLBACK TO SAVEPOINT sp_persona`

Insertar intencionalmente un `empleado` con sueldo erróneo `100.00` (`1`) e inmediatamente revertir con **`ROLLBACK TO SAVEPOINT sp_persona;`** (`2`). **`Messages`** confirma **`ROLLBACK / Query returned successfully in 46 msec.`** (`3`).

![Paso 07 — Demo ROLLBACK TO SAVEPOINT](./assets/raw/paso_07.png)

#### Paso 08 — Comprobar qué sobrevivió al `ROLLBACK TO SAVEPOINT`

Consultar los conteos (`1`). **`Data Output`** muestra **`persona = 1`** y **`empleado = 0`** (`2`): se deshizo únicamente el error, sin perder el esquema, las copias, los movimientos ni `Franco Colapinto`.

![Paso 08 — Estado tras ROLLBACK TO SAVEPOINT](./assets/raw/paso_08.png)

#### Paso 09 — Insertar hijo (`empleado`) y nieto (`trabajan`) correctos

Ejecutar el `INSERT` correcto de `empleado` con subconsultas `CLINICA`/`MEDICO` (`1`), `SAVEPOINT sp_empleado;` y el `INSERT` de `trabajan` usando `public.turnos` (`2`). **`Messages`** confirma **`INSERT 0 1`** (`3`).

![Paso 09 — Insert empleado y trabajan](./assets/raw/paso_09.png)

#### Paso 10 — Confirmar la transacción completa (`COMMIT;`)

Ejecutar **`COMMIT;`** (`1`) para volver permanentes todos los cambios. **`Messages`** confirma **`COMMIT / Query returned successfully in 44 msec.`** (`2`).

![Paso 10 — COMMIT final](./assets/raw/paso_10.png)

#### Paso 11 — Confirmar el esquema `recursos_humanos` en el árbol

Refrescar `hospital_guia` y comprobar **`Schemas (3) → recursos_humanos`** (`1`) → **`Tables (5)`** (`2`): `cargo`, `empleado`, `especialidad` (`3`), `persona` y `trabajan`.

![Paso 11 — Árbol recursos_humanos](./assets/raw/paso_11.png)

#### Paso 12 — Verificación 1: copiadas vs movidas (`information_schema.tables`)

Ejecutar la consulta de ubicación (`1`). **`Data Output`** devuelve **`7 filas`** (`2`): `cargo` y `especialidad` aparecen en **ambos esquemas** (copiadas), mientras que `empleado`, `persona` y `trabajan` están **solo en `recursos_humanos`** (movidas).

![Paso 12 — Verificación copiadas vs movidas](./assets/raw/paso_12.png)

#### Paso 13 — Verificación 2: `JOIN` completo de 6 tablas

Ejecutar el `JOIN` uniendo `persona`, `empleado`, `especialidad`, `cargo`, `trabajan` y `public.turnos` (`1`). **`Data Output`** devuelve la fila exacta de **`114087 | Franco | Colapinto | 9999850 | 3500000.25 | CLINICA | MEDICO`** (`2`, más `turno = Tarde` a la derecha).

![Paso 13 — JOIN completo de Franco Colapinto](./assets/raw/paso_13.png)

#### Paso 14 — Verificación 3: conteos idénticos en las copias (`420 / 50`)

Ejecutar el `UNION ALL` de conteos (`1`). **`Data Output`** confirma **`public.cargo = 420`**, **`rrhh.cargo = 420`**, **`public.especialidad = 50`** y **`rrhh.especialidad = 50`** (`2`).

![Paso 14 — Conteos de tablas copiadas](./assets/raw/paso_14.png)

## 6. Cómo Comprobar que Está Bien (Verificación Real en pgAdmin)

**1. Copiadas vs movidas (`paso_12.png` — `7 filas`):**

| table_name | table_schema | Tipo de operación |
| :--- | :--- | :--- |
| `cargo` | `public` y `recursos_humanos` | **Copiada** (`420` filas en cada una) |
| `especialidad` | `public` y `recursos_humanos` | **Copiada** (`50` filas en cada una) |
| `persona` | solo `recursos_humanos` | **Movida** |
| `empleado` | solo `recursos_humanos` | **Movida** |
| `trabajan` | solo `recursos_humanos` | **Movida** |

**2. Registro conectado en las 6 tablas (`paso_13.png` — `1 fila`):**

| `id_persona` | `nombre` | `apellido` | `dni` | `sueldo` | `especialidad` | `cargo` | `turno` |
| :---: | :--- | :--- | :---: | :---: | :--- | :--- | :--- |
| `114087` | `Franco` | `Colapinto` | `9999850` | `3500000.25` | `CLINICA` | `MEDICO` | `Tarde` |

**Reset antes del Parcial 2 (Unidades 6, 7 y 8):** Para que `persona`, `empleado` y `trabajan` vuelvan a `public` antes de ejecutar la Parte 4, se puede devolverlas con `ALTER TABLE recursos_humanos.<t> SET SCHEMA public;` o recrear `hospital_guia` desde `hospital`.

## 7. Ficha de Producción para `MOTION GRAPHY`

| Parámetro | Valor |
| :--- | :--- |
| **Slug sugerido** | `bd2-p1-u4-transacciones-y-savepoint` |
| **Resolución y FPS** | `1280×720` @ `24 fps` (capturas limpias `assets/raw/` en `1024×640` reales de pgAdmin 4 (resaltado discreto `2px` + `seek-safe-camera-rig` en HyperFrames; PROHIBIDO flechas gruesas)) |
| **Voz recomendada** | `Charon` (estilo didáctico claro, español neutro latinoamericano) |
| **Duración objetivo** | `5:00 – 6:00 min` |
| **Total de capturas reales** | `14` PNGs (`./assets/raw/paso_01.png`–`paso_14.png` y `./assets/raw/paso_01.png`–`paso_14.png`) |

### Mapa de escenas sugerido para HyperFrames

1. **Escena 1 — Fundamentos (`0:00–0:45`):** `ACID`, `BEGIN / COMMIT / ROLLBACK`, `SAVEPOINT` y `MVCC`.
2. **Escena 2 — Criterio y Trampas (`0:45–1:30`):** Copiar (`CREATE TABLE AS`) vs mover (`ALTER TABLE SET SCHEMA`), orden padre → hijo → nieto y por qué no mezclar `COMMIT` con `ROLLBACK`.
3. **Escena 3 — Quiz 1 2026 (`1:30–2:10`):** P7–P12 (técnicas de concurrencia, tabla de niveles de aislamiento y las trampas `T1`/`T2` de rangos disjuntos).
4. **Escena 4 — Transacción en vivo (`2:10–4:30`):** `paso_01` a `paso_10`, destacando el **`ROLLBACK TO SAVEPOINT sp_persona`** real en `paso_07`–`paso_08`.
5. **Escena 5 — Triple verificación (`4:30–5:40`):** `paso_11` a `paso_14` (`Schemas (3)`, `7 filas` copiadas/movidas, `JOIN` de Franco Colapinto y conteos `420/420`, `50/50`).

### Glosario fonético para el archivo `.tts`

| Término en pantalla | Lectura fonética recomendada |
| :--- | :--- |
| `ACID` | `a ce i de` |
| `MVCC` | `eme ve ce ce` |
| `BEGIN` | `biguin` |
| `COMMIT` | `comit` |
| `ROLLBACK` | `rolbac` |
| `SAVEPOINT` | `seivpoint` |
| `ROLLBACK TO SAVEPOINT` | `rolbac tu seivpoint` |
| `READ COMMITTED` | `rid comited` |
| `REPEATABLE READ` | `ripitabol rid` |
| `SERIALIZABLE` | `serialaizabol` |
| `UNION ALL` | `iunion ol` |
