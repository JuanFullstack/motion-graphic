# Parcial 1 · Unidad 3 — Usuarios, Grupos y Permisos Mínimos

## 1. Fundamentos y Teoría Completa (Nivel Examen Libre · Sin Resúmenes)

**Puente de origen:** Una vez creadas las tablas y optimizadas sus consultas con índices, el siguiente pilar de un DBA es controlar **quién puede conectarse, qué objetos puede ver y qué acciones exactas puede ejecutar** sin exponer datos sensibles ni frenar la operación.

**El problema central:** Entregar una cuenta compartida de superusuario (`postgres`) o regalar `GRANT ALL` viola el principio de menor privilegio: un solo error humano o cuenta filtrada puede destruir tablas enteras, alterar precios o filtrar historias clínicas protegidas por ley.

### 1.1. Seguridad en BD: Clasificación de Datos, Tríada CIA, 9 Amenazas y Modelos (`MAC`, `DAC`, `RBAC`)

**Clasificación de la información y Ley 25.326:** En una institución como el hospital conviven tres clases de datos: **Críticos** (si se pierden se detiene la operación diaria, ej. agenda de quirófanos), **Valiosos** (estrategia de costos y acuerdos con proveedores) y **Sensibles** (historia clínica, patologías, DNI, sueldos — protegidos legalmente por la **Ley 25.326 de Protección de Datos Personales**).

**La Tríada CIA (con una falla real concreta por cada pilar):**
1. **Confidencialidad:** Garantiza que solo personas autorizadas lean el dato. **Falla real:** un recepcionista logra hacer `SELECT sueldo FROM empleado` y filtra la nómina.
2. **Integridad:** Garantiza que los datos no sean alterados ni corrompidos sin autorización. **Falla real:** un ex-integrante de compras modifica `UPDATE compra SET precio_unitario = 1`.
3. **Disponibilidad:** Garantiza que el usuario autorizado acceda cuando lo necesita. **Falla real:** un ataque o usuario sin `CONNECTION LIMIT` abre 500 conexiones simultáneas o ejecuta `DROP TABLE`, dejando sin servicio a liquidación.

**Niveles de seguridad y las 9 Amenazas Oficiales (Clase 2):** La defensa trabaja en 3 capas (**Física**, **Sistema Operativo** y **SGBD**). Entre las 9 amenazas oficiales evaluadas en Examen Libre y Quiz 1, hay un contraste indispensable que nunca debés confundir:
- **Privilegios excesivos:** Un usuario tiene permisos que **no corresponden a su puesto** (ej. `cmedina` pasó a depósito pero siguió perteneciendo al grupo `gcompras` y modificó `compras`).
- **Abuso de privilegios legítimos:** Un usuario tiene permisos **correctos** para su tarea (ej. un administrativo autorizado a leer pacientes) pero los usa con fin malicioso (exporta el padrón para venderlo) — aquí el control que falla no es `GRANT`, sino la **auditoría**.
- Resto de las 9 amenazas: **Inyección SQL** (`' OR '1'='1`), **Auditorías débiles** (no hay logs para identificar al responsable), **Exposición de backups sin cifrar**, **Denegación de servicio (DoS)**, **Vulnerabilidades de plataforma sin parchear**, **Abuso de cuentas de administración** y **Comunicaciones sin cifrar (TLS)**.

**Los 3 Modelos de Control de Acceso (con ejemplo y limitación de cada uno):**
1. **`DAC` (Discrecional):** El propietario (`OWNER`) de cada objeto decide a discreción a quién darle permisos (`WITH GRANT OPTION`). **Limitación:** facilita propagación descontrolada de permisos a terceros.
2. **`MAC` (Mandatorio / Obligatorio):** El sistema impone etiquetas rígidas de clasificación (`Público`, `Confidencial`, `Secreto`) a sujetos y objetos; ni el creador puede bajar la clasificación de un registro. **Limitación:** muy rígido para empresas comerciales.
3. **`RBAC` (Basado en Roles):** Agrupa permisos en **roles funcionales** acordes al organigrama (`gmantenimiento`, `gfacturacion`), imponiendo **menor privilegio** y **división de responsabilidades** (quien carga facturas no es el mismo que audita pagos).

### 1.2. Arquitectura de Roles en PostgreSQL, Atributos `WITH`, Herencia y Roles Predefinidos

**Todo es un `ROLE`:** En PostgreSQL no existen entidades separadas para "usuario" y "grupo". `CREATE USER` equivale a `CREATE ROLE ... WITH LOGIN` y `CREATE GROUP` equivale a `CREATE ROLE ... WITH NOLOGIN`. Intentar conectarse con un rol `NOLOGIN` falla inmediatamente con **`ERROR: role "gmantenimiento" is not permitted to log in`**.

**Todos los atributos de `WITH` (con caso válido y caso límite/error):**
1. **`SUPERUSER` / `NOSUPERUSER`:** Un `SUPERUSER` saltea **todas** las verificaciones de permisos y `REVOKE` (jamás probar seguridad como `postgres`).
2. **`CREATEDB` / `CREATEROLE`:** Permiten crear bases de datos o administrar roles sin ser superusuario completo.
3. **`PASSWORD`, `VALID UNTIL '2026-12-31'`, `CONNECTION LIMIT 3`:** El primero autentica; el segundo caduca el acceso automáticamente el `2027-01-01`; el tercero rechaza la 4.ª conexión simultánea con **`too many connections for role`**.
4. **`INHERIT` (defecto) vs `NOINHERIT` (ejemplo contrastado):**
   - Con **`INHERIT`**: si `lionelm` es miembro de `gmantenimiento` (`GRANT gmantenimiento TO lionelm;`), hereda automáticamente los permisos del grupo.
   - Con **`NOINHERIT`**: aunque `lionelm` sea miembro de `gmantenimiento`, un `SELECT` sobre una tabla del grupo devuelve **`permission denied`** hasta que ejecute explícitamente **`SET ROLE gmantenimiento;`**.
5. **`WITH ADMIN OPTION` vs `WITH GRANT OPTION`:** `ADMIN OPTION` se usa en membresía de roles (permite agregar/quitar otros miembros del grupo); `GRANT OPTION` se usa en privilegios de tabla (permite re-otorgar ese permiso a otros usuarios).

**Roles predefinidos modernos de PostgreSQL:** `pg_read_all_data` (lectura global sin superusuario, útil para BI/auditoría), `pg_write_all_data`, `pg_monitor` (ver métricas sin leer datos privados), `pg_maintain`, `pg_signal_backend` y el **rol crítico `pg_execute_server_program`** (permite ejecutar binarios del sistema operativo en el servidor; otorgarlo equivale casi a regalar `SUPERUSER`).

### 1.3. Esquemas, Cadena de Confianza, Mapa Completo ACL, Vistas/Columnas y Offboarding

**Esquemas y `search_path`:** Un esquema (`public`, `rrhh`, `mantenimiento`) actúa como frontera lógica dentro de la base de datos: permite que coexistan `public.empleado` y `rrhh.empleado` sin colisión. Cuando escribís `SELECT * FROM empleado;` sin prefijo, PostgreSQL busca en el orden de `SHOW search_path;` (`"$user", public`).

**La Cadena de Confianza de 4 eslabones (y el error exacto si falta cada uno):**
1. **`CONNECT ON DATABASE`** (sin esto no entra a la BD).
2. **`USAGE ON SCHEMA`** (sin esto, aunque tenga `GRANT SELECT ON rrhh.empleado`, recibe **`ERROR: permission denied for schema rrhh`**).
3. **Privilegio `ACL` sobre el objeto** (`SELECT`, `INSERT`, `UPDATE`, `DELETE`, `REFERENCES`, `CREATE` — sin esto recibe **`ERROR: permission denied for table ...`**).
4. **Política `RLS` (Row-Level Security)** cuando además se filtran filas por usuario.

**Mapa completo de privilegios `ACL` (con trampas ocultas):**

| Privilegio SQL | Símbolo ACL | Nivel | Cuándo es obligatorio y trampa oculta |
| :--- | :---: | :--- | :--- |
| **`CREATE`** | `C` | BD / Esquema | `ON DATABASE` crea esquemas nuevos; `ON SCHEMA` crea tablas en un esquema ajeno. |
| **`USAGE`** | `U` | Esquema / Secuencia | Entrar a un esquema **y** usar secuencias `SERIAL` (sin `USAGE ON SEQUENCE`, falla el `INSERT` con `SERIAL` aunque tenga `INSERT` en la tabla!). |
| **`SELECT`** | `r` | Tabla / Columna / Vista | Toda tabla en `FROM`, `JOIN`, subconsulta **y también** en `UPDATE`/`DELETE` que lleven `WHERE`! |
| **`INSERT`** | `a` | Tabla | Solo si inserta en tabla de la que **no es `OWNER`**. |
| **`UPDATE`** | `w` | Tabla / Columna | Modificar filas; si filtra con `WHERE`, exige además `SELECT`. |
| **`DELETE`** | `d` | Tabla | Borrar filas; si filtra con `WHERE` exige `SELECT`, y en `ON DELETE CASCADE` analizar tablas hijas. |
| **`REFERENCES`** | `x` | Tabla padre | Obligatorio para declarar una `FOREIGN KEY` apuntando a una tabla de otro dueño. |
| **`TRUNCATE` / `TRIGGER`** | `D` / `t` | Tabla | Privilegios separados: tener `DELETE` **NO** habilita `TRUNCATE`. |

**4 escenarios avanzados obligatorios para Examen Libre:**
1. **Dueño (`OWNER`) y `ALTER DEFAULT PRIVILEGES`:** Quien crea una tabla en su esquema es su `OWNER` y no necesita `GRANT INSERT`. Por otro lado, `GRANT SELECT ON ALL TABLES IN SCHEMA rrhh TO g_lectura;` solo alcanza a las tablas que **existen hoy**; para que las tablas creadas **mañana** hereden ese permiso se requiere **`ALTER DEFAULT PRIVILEGES IN SCHEMA rrhh GRANT SELECT ON TABLES TO g_lectura;`**.
2. **Privacidad fina por Columnas vs Vistas (`VIEW`):**
   - Por columna: `GRANT SELECT (id_persona, apellido, nombre) ON persona TO recepcion;` → `SELECT apellido FROM persona;` funciona, pero **`SELECT * FROM persona;` falla con `permission denied`** porque intenta leer `dni` o columnas restringidas.
   - Por vista: crear `CREATE VIEW v_pub AS SELECT apellido, nombre FROM empleado;` y dar `GRANT SELECT ON v_pub TO recepcion;` sin dar acceso a `empleado` (la vista corre con derechos de su creador y oculta `sueldo`).
3. **Offboarding / Bajas de Empleados (diferencia exacta de los 3 comandos):**
   - Bloqueo inmediato: `ALTER ROLE ex_user NOLOGIN;`.
   - **`REVOKE ...`**: quita privilegios otorgados, pero `DROP ROLE` fallará si el rol todavía es dueño de tablas.
   - **`REASSIGN OWNED BY ex_user TO nuevo_owner;`**: transfiere todas sus tablas/esquemas a otro responsable **sin perder un solo dato** (paso obligatorio antes de `DROP ROLE`).
   - **`DROP OWNED BY ex_user;`**: revoca sus permisos y **destruye definitivamente todos los objetos de los que era dueño** (catastrófico si poseía tablas productivas).
4. **La trampa del rol `PUBLIC`:** Todo rol nuevo hereda automáticamente de `PUBLIC` (por defecto `CONNECT` en la BD y, en versiones viejas < PG 15, `CREATE` en el esquema `public`). Si das un permiso a `PUBLIC`, incluso un rol al que le hiciste `REVOKE` individual lo sigue heredando hasta que hagas `REVOKE ... FROM PUBLIC;`.

### 1.4. Auditoría y Pruebas Reales de Permisos (`SET ROLE` y Catálogos)

Probar como `postgres` oculta cualquier error porque es `SUPERUSER`. La verificación profesional siempre usa **`SET ROLE lionelm;`** → ejecuta la operación permitida (**debe pasar**) y una operación prohibida (**debe fallar con `permission denied`**) → **`RESET ROLE;`**, complementado con `pg_roles`, `pg_auth_members`, `information_schema.role_table_grants` y **`has_table_privilege('lionelm', 'public.equipo', 'REFERENCES')`**.

## 2. Criterio Reutilizable de Examen (Cómo Resolver Cualquier Variante)

### 2.1. Tabla de decodificación del enunciado

**Objetivo de la comparativa:** Traducir las frases literales de la cátedra a la decisión exacta de creación de roles y asignación de `GRANT`. **Cómo leerla:** La **regla de oro del alcance** (filas 3 y 4) define si aprobás o desaprobás el punto entero.

| Frase disparadora del enunciado | Qué significa / Regla oculta | Qué tenés que hacer o escribir |
| :--- | :--- | :--- |
| **"Cree el grupo llamado g..."** | Contenedor de permisos sin inicio de sesión. | `CREATE ROLE g... WITH NOLOGIN ...;` |
| **"nomenclatura nombre_inicial / inicial_apellido"** | Convención estricta del usuario de login. | Leer el ejemplo literal (`lionelm` vs `lmessi` vs `messil`). No mezclar. |
| **"ninguno de los 20 usuarios del grupo debe poder"** | **Permiso INDIVIDUAL** (no al grupo). | `GRANT ... TO usuario;` (**jamás** `TO grupo`). |
| **"hay por lo menos 15/20 usuarios más que deben poder"** | **Permiso GRUPAL** (por herencia). | `GRANT ... TO grupo;` (**no** repetir uno por uno). |
| **"Crear un esquema llamado X"** | Acción DDL a nivel **base de datos**. | `GRANT CREATE ON DATABASE hospital TO destino;` + `CREATE SCHEMA X AUTHORIZATION destino;`. |
| **"En el esquema X, crear la tabla Y con FK a Z"** | DDL dentro de `X` + enlace referencial a `Z`. | `USAGE` en `public`, `REFERENCES` en `Z` (y `CREATE` en `X` si el esquema es de `postgres`). |
| **"Insertar en Y los datos filtrados de A, B y C"** | Subconsulta `SELECT` sobre 3 tablas externas. | `GRANT SELECT ON A, B, C TO destino;` (`INSERT` en `Y` solo si no es owner de `Y`). |
| **"Actualizar/Eliminar en T filtrando por tabla E"** | DML con lectura previa en `T` y lectura en `E`. | `GRANT SELECT, UPDATE` (o `DELETE`) `ON T` + `GRANT SELECT ON E`. |

### 2.2. Árbol de decisión reutilizable (`Si te piden X → hacés Y`)

**Paso 1 — Identificá el destinatario ANTES de escribir un solo `GRANT`:** Releé el párrafo del inciso `b)`. Si dice **"ninguno de los otros usuarios del grupo debe poder"**, el destinatario único es el **usuario** (`lionelm`). Si dice **"hay 15/20 más que deben poder"**, el destinatario único es el **grupo** (`gfacturacion`, `glogistica`).

**Paso 2 — Recorré cada tarea SQL como una lista de compras de permisos:** Por cada tabla que aparezca en un `FROM`, `JOIN` o subconsulta, anotá `SELECT`. Por la tabla que se modifica con `UPDATE` o `DELETE`, agregá `UPDATE` o `DELETE` (manteniendo `SELECT` para el filtro `WHERE`). Por cada esquema externo tocado, agregá `USAGE`. Por cada `CREATE SCHEMA`, agregá `CREATE ON DATABASE`. Por cada `FOREIGN KEY` hacia otro dueño, agregá `REFERENCES`.

**Paso 3 — Revisá los permisos que NO debés dar:** Está prohibido usar `GRANT ALL` o `SUPERUSER`. Si el usuario solo lee `equipo`, jamás lleva `INSERT`, `UPDATE` ni `DELETE` sobre `equipo`.

### 2.3. Matriz de variantes 2025–2026

**Objetivo de la comparativa:** Contrastar qué cambia entre los 5 parciales evaluados para aplicar el mismo método sin memorizar casos sueltos. **Cómo leerla:** Mirá la columna **¿A quién van los GRANT?** para ver cómo la cátedra invierte la regla entre turnos.

| Examen | Grupo | Nomenclatura de usuario | ¿A quién van los `GRANT`? | Operación final |
| :--- | :--- | :--- | :--- | :--- |
| **PP 2026 (2T — Modelo)** | `gmantenimiento` | `nombre_inicial` (`lionelm`) | **SOLO al usuario** (**"ninguno de los 20..."**) | `CREATE SCHEMA mantenimiento` + `INSERT historico_equipos` + `UPDATE mantenimiento_equipo` |
| **PP 2026 (1T)** | `glogistica` | `inicial_apellido` (`lmessi`)* | **AL GRUPO** (**"hay 20 más..."**) | `CREATE SCHEMA auditoria` + `INSERT compra_observadas` + `UPDATE mantenimiento_cama` |
| **Rec PP 2026** | `gfacturacion` | `inicial_apellido` (`lmessi`) | **AL GRUPO** (**"hay 15 más..."**) | `CREATE SCHEMA finanzas` + `INSERT facturas_pendientes` + `UPDATE factura` |
| **PP 2025** | `SegParcial` | `apellido_inicial` (`messil`) | **AL GRUPO** (**"hay 20 más..."**) | `CREATE SCHEMA jubilaciones` + `INSERT empleado_jubilado` + `DELETE compras` |
| **Rec PP 2025** | Sin grupo (solo usuario) | `rec_parcial` | **SOLO al usuario** | `CREATE TABLE historia_clinica.estudios_alta_complejidad` (esquema ya creado por `postgres`) + `INSERT` + `DELETE compra` |

*(En PP 2026 1T el PDF dice textualmente `inicial_nombre` pero pone de ejemplo `lmessi`, que corresponde a `inicial_apellido`.)*

### 2.4. Trampas eliminatorias de la cátedra

**Trampa 1 — Dar los permisos al grupo cuando el enunciado prohíbe que los demás lo hagan:** Es el error más grave de la unidad. Si `gmantenimiento` recibe `CREATE` o `UPDATE`, los otros 20 miembros heredan el permiso automáticamente por `INHERIT`.

**Trampa 2 — Olvidar `USAGE ON SCHEMA public` o `CREATE ON DATABASE`:** Sin `CREATE ON DATABASE`, falla `CREATE SCHEMA`. Sin `USAGE ON SCHEMA public`, falla cualquier `SELECT` o `JOIN` contra tablas de `public`.

**Trampa 3 — Usar `GRANT ALL` o marcar `Superuser`:** Aunque las consultas "funcionen", la cátedra anula el punto completo porque el objetivo del ejercicio es el **principio de menor privilegio**.

**Trampa 4 — Olvidar `REFERENCES` al crear una `FK` hacia una tabla ajena:** Si `lionelm` crea `mantenimiento.historico_equipos` con `FOREIGN KEY (id_equipo) REFERENCES public.equipo(id_equipo)`, PostgreSQL exige **`REFERENCES`** sobre `public.equipo` además de `SELECT`.

**Trampa 5 — No ejecutar el `SELECT`/`UPDATE` bajo el rol real:** Si dejás la sesión como `postgres`, tus consultas funcionan aunque te falte todo `GRANT`. Siempre probá con **`SET ROLE usuario; ... RESET ROLE;`**.

## 3. Conexión con los Quizzes Oficiales 2026

**Fuente oficial:** `Quiz 1 (Índice y tipos de datos - usuarios y permisos - transacciones) - 1er turno` (`Quiz 1Parcial.pdf`). Las **Preguntas 2, 3, 4, 5 y 6** evalúan directamente la lógica de esquemas, amenazas, modelos de acceso y deducción de privilegios mínimos ACL.

| Pregunta | Qué evalúa el Quiz 2026 | Respuesta correcta oficial | Conexión directa con el parcial práctico |
| :--- | :--- | :--- | :--- |
| **P2** | `SELECT * FROM persona p INNER JOIN rrhh.empleado e ON p.id_persona = e.id_empleado` (`persona` en `public`, `empleado` en `rrhh`) | **Sí es posible** porque antepone `rrhh.`. Permisos mínimos: **`r` en `persona`, `r` en `empleado`, `u` en `rrhh`**. | Confirma exactamente la regla de esquemas: cada vez que cruzás a otro esquema necesitás `USAGE` sobre ese esquema + `SELECT` sobre sus tablas. |
| **P3** | `cmedina` (de `gdeposito`) alteró la tabla `compras` porque aún seguía en `gcompras` aunque ya no trabaja allí. | **Pérdida de integridad**, **Privilegios excesivos**, **Pérdida de confidencialidad**. | No es "Abuso de privilegios" (ese es cuando alguien usa mal permisos que **sí** le corresponden); aquí tenía permisos de más por no revocar membresía de grupo. |
| **P4** | Cuadro comparativo de modelos de control de acceso (`MAC`, `DAC`, `RBAC`). | `MAC`: políticas rígidas, clasifica sujetos y objetos, alto grado de protección. `DAC`: flexible, cesión a discreción. `RBAC`: combina ambos, orientada a la organización, menor privilegio y división de responsabilidades. | Base teórica del diseño en PostgreSQL con grupos (`NOLOGIN`), usuarios (`LOGIN`) y herencia. |
| **P5** | `jperez` no puede acceder a datos de liquidación y no hay registros suficientes para hallar al responsable. | **Pérdida de disponibilidad** y **Auditorías débiles**. | Dos de las 9 amenazas oficiales de la Clase 2 (disponibilidad = no poder acceder cuando se necesita). |
| **P6** | Deducción de permisos mínimos ACL para: (1) modificar `precio_unitario` en `compras` filtrando por `clasificación`, `laboratorio` y `proveedor`; (2) registrar compra; (3) eliminar laboratorio en `CASCADE`. | `compras` → **`rwad`**, `proveedores` → **`r`**, `medicamentos` → **`rd`**, `clasificación` → **`--`**, `laboratorios` → **`rd`**, `tratamientos` → **`--`**. | **Ojo con el `CASCADE`:** al borrar un laboratorio, si el borrado propaga en cascada hacia `medicamentos` y `compras`, esos permisos (`d`) también deben contemplarse en el análisis. |

## 4. Resolución del Ejercicio Modelo de Parcial

### [Primer Parcial 2026 — 2do Turno] — Ejercicio N° 2: Usuarios y Permisos

> [!example] **Enunciado**
> **EJERCICIO N° 2: Usuarios y Permisos**
>
> **a) Gestión de Grupos y Usuarios:**
> 1. Cree el grupo llamado `gmantenimiento`
> 2. Cree un usuario siguiendo la nomenclatura `nombre_inicial` (ejemplo: si el alumno es "Lionel Messi", el usuario es `lionelm`).
> 3. Asigne el usuario al grupo `gmantenimiento`.
>
> **b) Tareas con Permisos Mínimos:** otorgue los permisos mínimos necesarios para que el usuario creado en el punto anterior pueda realizar las siguientes tareas (tenga en cuenta que ninguno de los 20 usuarios integrantes del grupo debe poder realizar las mismas tareas). Además, realice las consultas SQL que resuelvan dichas tareas.
> 1. Crear un esquema llamado `mantenimiento`.
> 2. En el esquema `mantenimiento`, crear la tabla `historico_equipos` con los campos: `id_equipo`, `nombre_equipo`, `fecha_mantenimiento`, `nombre_empleado` y `estado`.
> 3. Insertar en la tabla `historico_equipos` el mantenimiento de los equipos que fueron realizados hasta el `31-12-2019` inclusive.
> 4. Actualizar el estado a `'OBSOLETO'` en la tabla `mantenimiento_equipo` para todos los equipos cuya marca sea `'ABBOTT'`, el estado sea `'En reparacion'` y tengan una demora en reparación mayor a `20`.

#### Resumen de pasos y dependencias

**Pedido** : `gmantenimiento` , `lionelm` , `GRANT` mínimos individuales , `mantenimiento.historico_equipos` , `INSERT` , `UPDATE`

 1 - **Datos Explícitos** : $\textcolor{#2563eb}{\text{gmantenimiento}}$ , $\textcolor{#2563eb}{\text{lionelm}}$ , $\textcolor{#2563eb}{\text{ningún otro miembro puede}}$

 2 - **Datos Implícitos** : $\textcolor{#0ea5e9}{\text{NOLOGIN en grupo}}$ , $\textcolor{#0ea5e9}{\text{LOGIN en usuario}}$ , $\textcolor{#0ea5e9}{\text{GRANT solo a lionelm}}$

 3 - $\textcolor{#dc2626}{\text{CREATE ROLE}} \leftarrow \text{grupo + usuario + membresía}$ **( x 1 , 2 )**

 4 - $\textcolor{#dc2626}{\text{GRANT mínimos}} \leftarrow \text{CREATE BD + USAGE public + SELECT/REFERENCES/UPDATE}$ **( x 2 )**

 5 - $\textcolor{#dc2626}{\text{SET ROLE lionelm}} \leftarrow \text{ejecución real y verificación } \textcolor{#16a34a}{\text{has\_table\_privilege}}$ **( x 3 , 4 )**

> [!warning] **Diferencia verificada con el esquema real de `hospital_guia` (PostgreSQL 18)**
> Al inspeccionar `hospital_guia` antes de ejecutar, se comprobó que **no existían roles personalizados** ni el esquema `mantenimiento`, y que la tabla **`mantenimiento_equipo` NO existe en el dump clásico `hospital_guia`**.
> - En la **Resolución SQL del parcial** (abajo) se deja el código **100 % fiel al examen** incluyendo `mantenimiento_equipo`.
> - En las **capturas reales en pgAdmin 4** (Sección 5), toda la cadena de privilegios, la creación del esquema `mantenimiento`, la tabla `historico_equipos` (con FK real a `public.equipo`), el `SET ROLE lionelm;` y las pruebas `has_table_privilege` se ejecutan **100 % en vivo sobre `hospital_guia`**, otorgando `UPDATE` sobre `public.equipo` como demostración real del privilegio ACL `w`.

#### Resolución SQL completa fiel al parcial

```sql
-- a) Grupo (NOLOGIN), Usuario (LOGIN) y Membresía
CREATE ROLE gmantenimiento WITH
    NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE INHERIT NOREPLICATION NOBYPASSRLS;

CREATE ROLE lionelm WITH
    LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE INHERIT NOREPLICATION NOBYPASSRLS
    PASSWORD '1234';

GRANT gmantenimiento TO lionelm;

-- b) Permisos mínimos SOLO al usuario (ninguno de los otros 20 miembros debe poder)
GRANT CREATE ON DATABASE hospital TO lionelm;
GRANT USAGE ON SCHEMA public TO lionelm;
GRANT SELECT, REFERENCES ON public.equipo TO lionelm;
GRANT SELECT ON public.persona, public.empleado, public.mantenimiento_equipo TO lionelm;
GRANT UPDATE ON public.mantenimiento_equipo TO lionelm;

-- Ejecución real bajo la identidad del usuario
SET ROLE lionelm;

-- b.1) Crear esquema
CREATE SCHEMA mantenimiento AUTHORIZATION lionelm;

-- b.2) Crear tabla historico_equipos (owner = lionelm, no necesita GRANT INSERT)
CREATE TABLE mantenimiento.historico_equipos (
    id_equipo smallint NOT NULL,
    nombre_equipo varchar(100) NOT NULL,
    fecha_mantenimiento date,
    nombre_empleado varchar(100),
    estado varchar(25) NOT NULL,
    CONSTRAINT fk_hist_eq FOREIGN KEY (id_equipo) REFERENCES public.equipo (id_equipo)
);

-- b.3) Insertar mantenimientos hasta el 31-12-2019 inclusive
INSERT INTO mantenimiento.historico_equipos (id_equipo, nombre_equipo, fecha_mantenimiento, nombre_empleado, estado)
SELECT me.id_equipo, eq.nombre, me.fecha_ingreso, p.nombre || ' ' || p.apellido, me.estado
FROM public.mantenimiento_equipo me
INNER JOIN public.equipo eq USING (id_equipo)
INNER JOIN public.empleado em USING (id_empleado)
INNER JOIN public.persona p ON p.id_persona = em.id_empleado
WHERE me.fecha_egreso <= '2019-12-31';

-- b.4) Actualizar estado a 'OBSOLETO'
UPDATE public.mantenimiento_equipo me
SET estado = 'OBSOLETO'
FROM public.equipo eq
WHERE me.id_equipo = eq.id_equipo
  AND eq.marca = 'ABBOTT'
  AND me.estado = 'En reparacion'
  AND me.demora > 20;

RESET ROLE;
```

## 5. Paso a Paso Real en pgAdmin 4 (Capturas Atómicas)

Conviene usar la **interfaz gráfica de pgAdmin 4** para crear el grupo, el usuario y asignar los permisos `Security` (muestra claramente `Can login?`, `Membership` y los checkboxes ACL `CREATE`, `USAGE`, `SELECT`, `UPDATE`, `REFERENCES`), y pasar al **Query Tool** para ejecutar `SET ROLE lionelm;` y las auditorías de permisos (`pg_auth_members`, `role_table_grants`, `has_table_privilege`).

#### Paso 01 — Verificar roles iniciales (`pg_roles`)

En **Query Tool** sobre `hospital_guia`, ejecutar la consulta a `pg_roles` excluyendo los roles internos `pg_%` y `postgres` (`1`). En **`Data Output`** aparecen **`Total rows: 0`** (`2`), confirmando que partimos de cero roles personalizados.

![Paso 01 — Sin roles personalizados](./assets/raw/paso_01.png)

#### Paso 02 — Abrir el asistente `Login/Group Role...`

En el Object Explorer, hacer clic derecho sobre **`Login/Group Roles`**, posicionar el cursor en **`Create`** (`1`) y hacer clic en **`Login/Group Role...`** (`2`).

![Paso 02 — Menú Create Login/Group Role](./assets/raw/paso_02.png)

#### Paso 03 — Pestaña `General` del grupo `gmantenimiento`

En la pestaña **`General`** (`1`), escribir **`gmantenimiento`** en `Name` (`2`).

![Paso 03 — General de gmantenimiento](./assets/raw/paso_03.png)

#### Paso 04 — Pestaña `Privileges` del grupo (`Can login? = No`)

En la pestaña **`Privileges`** (`1`), confirmar que **`Can login?`** esté **apagado (`No`)** (`2`) —eso lo convierte en un **grupo**— y **`Inherit rights from the parent roles?`** en **`Yes`** (`3`), con `Superuser`, `Create roles` y `Create databases` apagados.

![Paso 04 — Privileges de gmantenimiento](./assets/raw/paso_04.png)

#### Paso 05 — Pestaña `SQL` y guardado del grupo

Abrir **`SQL`** (`1`), verificar **`CREATE ROLE gmantenimiento WITH NOLOGIN ...`** (`2`) y hacer clic en **`Save`** (`3`).

![Paso 05 — SQL de gmantenimiento](./assets/raw/paso_05.png)

#### Paso 06 — Pestaña `General` del usuario `lionelm`

Abrir nuevamente `Login/Group Roles → Create → Login/Group Role...`. En **`General`** (`1`), escribir **`lionelm`** (`2`). (A la izquierda ya se ve `gmantenimiento` creado junto a los roles predefinidos de PostgreSQL).

![Paso 06 — General de lionelm](./assets/raw/paso_06.png)

#### Paso 07 — Pestaña `Definition` (contraseña de acceso)

Cambiar a **`Definition`** (`1`) y cargar la **`Password`** del usuario (`2`).

![Paso 07 — Password de lionelm](./assets/raw/paso_07.png)

#### Paso 08 — Pestaña `Privileges` del usuario (`Can login? = Yes`)

En **`Privileges`** (`1`), activar **`Can login? = Yes`** (`2`) —eso habilita el inicio de sesión y lo convierte en un **usuario**— dejando `Superuser`, `Create roles` y `Create databases` desactivados.

![Paso 08 — Can login en lionelm](./assets/raw/paso_08.png)

#### Paso 09 — Pestaña `Membership` (asignar al grupo `gmantenimiento`)

En **`Membership`** (`1`), pulsar **`+`** en `Member of` (`2`) y seleccionar **`gmantenimiento`** (`3`) sin marcar `WITH ADMIN`.

![Paso 09 — Membresía en gmantenimiento](./assets/raw/paso_09.png)

#### Paso 10 — Pestaña `SQL` y guardado de `lionelm`

En **`SQL`** (`1`), confirmar `CREATE ROLE lionelm WITH LOGIN ...;` junto con **`GRANT gmantenimiento TO lionelm;`** (`2`) y presionar **`Save`** (`3`).

![Paso 10 — SQL de lionelm y GRANT de membresía](./assets/raw/paso_10.png)

#### Paso 11 — Verificar ambos roles en el Object Explorer

Expandir `Login/Group Roles (19)` para confirmar que tanto **`gmantenimiento`** (`1`) como **`lionelm`** (`2`) quedaron registrados.

![Paso 11 — Roles en Object Explorer](./assets/raw/paso_11.png)

#### Paso 12 — Comprobar membresía real (`pg_auth_members`)

En **Query Tool**, ejecutar el cruce entre `pg_auth_members` y `pg_roles` (`1`). **`Data Output`** confirma: `lionelm | gmantenimiento | true` (`2`).

![Paso 12 — Verificación en pg_auth_members](./assets/raw/paso_12.png)

#### Paso 13 — `CREATE ON DATABASE` solo para `lionelm` (`Security`)

Clic derecho en **`hospital_guia → Properties...`**, abrir **`Security`** (`1`), agregar a **`lionelm`** y marcar **únicamente `CREATE`** (`2`) (sin `ALL`, sin `WITH GRANT OPTION`). El campo `Grantor` queda como `postgres` (`3`).

![Paso 13 — CREATE en base de datos](./assets/raw/paso_13.png)

#### Paso 14 — Revisar `SQL` y guardar privilegio de BD

En **`SQL`** (`1`), confirmar **`GRANT CREATE ON DATABASE hospital_guia TO lionelm;`** (`2`) y hacer clic en **`Save`** (`3`).

![Paso 14 — SQL de GRANT CREATE en BD](./assets/raw/paso_14.png)

#### Paso 15 — `USAGE ON SCHEMA public` solo para `lionelm`

Clic derecho en **`Schemas → public → Properties...`**, abrir **`Security`** (`1`), agregar fila para **`lionelm`** marcando **únicamente `USAGE`** (`2`) y pulsar **`Save`** (`3`).

![Paso 15 — USAGE en esquema public](./assets/raw/paso_15.png)

#### Paso 16 — `SELECT`, `UPDATE` y `REFERENCES` en `public.equipo`

Clic derecho en **`Tables → equipo → Properties...`**, abrir **`Security`** (`1`), agregar **`lionelm`** y marcar solo **`SELECT`** (`2`), **`UPDATE`** y **`REFERENCES`** (`3`), generando la firma ACL **`rxw`** sin dar `INSERT`, `DELETE` ni `ALL`.

![Paso 16 — ACL rxw en equipo](./assets/raw/paso_16.png)

#### Paso 17 — Revisar `SQL` y guardar privilegios de `equipo`

En **`SQL`** (`1`), validar **`GRANT SELECT, REFERENCES, UPDATE ON TABLE public.equipo TO lionelm;`** (`2`) y hacer clic en **`Save`** (`3`).

![Paso 17 — SQL de GRANT sobre equipo](./assets/raw/paso_17.png)

#### Paso 18 — Completar `SELECT` mínimos en `persona` y `empleado`

En **Query Tool**, ejecutar `GRANT SELECT ON public.persona TO lionelm;` y `GRANT SELECT ON public.empleado TO lionelm;` (`1`) con **`Execute / F5`** (`2`). **`Messages`** confirma **`Query returned successfully in 57 msec.`** (`3`).

![Paso 18 — GRANT SELECT en persona y empleado](./assets/raw/paso_18.png)

#### Paso 19 — Ejecutar como `lionelm` (`SET ROLE lionelm;`)

Ejecutar el bloque completo (`SET ROLE lionelm;`, `CREATE SCHEMA mantenimiento AUTHORIZATION lionelm;`, `CREATE TABLE mantenimiento.historico_equipos (...)` con FK hacia `public.equipo(id_equipo)` y `RESET ROLE;`) (`1`) con **`F5`** (`2`). **`Messages`** confirma **`RESET / Query returned successfully in 55 msec.`** (`3`).

![Paso 19 — Ejecución real con SET ROLE](./assets/raw/paso_19.png)

#### Paso 20 — Confirmar el nuevo esquema y tabla en el árbol

Refrescar `hospital_guia` en el Object Explorer y comprobar **`Schemas (2) → mantenimiento`** (`1`) → **`Tables (1) → historico_equipos`** (`2`).

![Paso 20 — Esquema mantenimiento creado](./assets/raw/paso_20.png)

#### Paso 21 — Matriz completa de permisos (`role_table_grants`)

Consultar `information_schema.role_table_grants` filtrando por `('lionelm', 'gmantenimiento')` (`1`). **`Data Output`** devuelve **exactamente 5 filas** (`2`), todas para **`lionelm`** y **0 para `gmantenimiento`**.

![Paso 21 — Matriz de permisos reales](./assets/raw/paso_21.png)

#### Paso 22 — Prueba viva: `gmantenimiento` NO puede (`has_table_privilege`)

Ejecutar `has_table_privilege` comparando `lionelm` y `gmantenimiento` sobre `public.equipo` (`1`). **`Data Output`** muestra **`true | true | false | false`** (`2`), demostrando en vivo que `lionelm` puede leer y actualizar, **no** puede borrar (`false`), y el grupo **`gmantenimiento` no puede actualizar (`false`)**.

![Paso 22 — Prueba has_table_privilege](./assets/raw/paso_22.png)

## 6. Cómo Comprobar que Está Bien (Verificación Real en pgAdmin)

### 6.1. Resultados literales verificados en `hospital_guia`

**1. Membresía (`paso_12.png` — `pg_auth_members`):**

| usuario | grupo | login |
| :--- | :--- | :---: |
| `lionelm` | `gmantenimiento` | `true` |

**2. Privilegios de tabla (`paso_21.png` — `information_schema.role_table_grants`):**

| grantee | table_name | privilege_type |
| :--- | :--- | :--- |
| `lionelm` | `empleado` | `SELECT` |
| `lionelm` | `equipo` | `REFERENCES` |
| `lionelm` | `equipo` | `SELECT` |
| `lionelm` | `equipo` | `UPDATE` |
| `lionelm` | `persona` | `SELECT` |

*(Cero filas devueltas para `gmantenimiento`.)*

**3. Comprobación booleana de privilegio mínimo (`paso_22.png` — `has_table_privilege`):**

| `lionelm_select` | `lionelm_update` | `lionelm_delete` | `grupo_update` |
| :---: | :---: | :---: | :---: |
| **`true`** | **`true`** | **`false`** | **`false`** |

## 7. Ficha de Producción para `MOTION GRAPHY`

| Parámetro | Valor |
| :--- | :--- |
| **Slug sugerido** | `bd2-p1-u3-usuarios-roles-y-permisos` |
| **Resolución y FPS** | `1280×720` @ `24 fps` (capturas limpias `assets/raw/` en `1024×640` reales de pgAdmin 4 (resaltado discreto `2px` + `seek-safe-camera-rig` en HyperFrames; PROHIBIDO flechas gruesas)) |
| **Voz recomendada** | `Charon` (estilo didáctico claro, español neutro latinoamericano) |
| **Duración objetivo** | `5:30 – 6:30 min` |
| **Total de capturas reales** | `22` PNGs (`./assets/raw/paso_01.png`–`paso_22.png` y `./assets/raw/paso_01.png`–`paso_22.png`) |

### Mapa de escenas sugerido para HyperFrames

1. **Escena 1 — Fundamentos (`0:00–0:45`):** Diferencia `NOLOGIN` (grupo) vs `LOGIN` (usuario), herencia `INHERIT` y la cadena de confianza `CONNECT → USAGE → ACL`.
2. **Escena 2 — Regla de Oro y Variantes (`0:45–1:30`):** **"Ninguno de los 20 debe poder"** (`GRANT` solo al usuario) vs **"hay 15/20 más"** (`GRANT` al grupo), más las 5 trampas eliminatorias.
3. **Escena 3 — Quiz 1 2026 (`1:30–2:00`):** P2 (`rrhh.empleado`), P3/P5 (amenazas), P4 (`MAC`/`DAC`/`RBAC`) y P6 (`rwad` + `CASCADE`).
4. **Escena 4 — pgAdmin: Grupo y Usuario (`2:00–3:20`):** Secuencia `paso_01` a `paso_12` (`gmantenimiento`, `lionelm`, `Membership`, verificación en `pg_auth_members`).
5. **Escena 5 — pgAdmin: Permisos mínimos (`3:20–4:45`):** Secuencia `paso_13` a `paso_18` (`CREATE` en BD, `USAGE` en `public`, `rxw` en `equipo`, `SELECT` en `persona`/`empleado`).
6. **Escena 6 — Ejecución `SET ROLE` y prueba viva (`4:45–6:10`):** Secuencia `paso_19` a `paso_22` destacando **`true | true | false | false`** en `has_table_privilege`.

### Glosario fonético para el archivo `.tts`

| Término en pantalla | Lectura fonética recomendada |
| :--- | :--- |
| `NOLOGIN` | `no login` |
| `LOGIN` | `login` |
| `INHERIT` | `injerit` |
| `GRANT` | `grant` |
| `REVOKE` | `rivouk` |
| `USAGE` | `iusech` |
| `REFERENCES` | `referensis` |
| `ACL` | `a ce ele` |
| `RBAC` | `erre be a ce` |
| `DAC` | `de a ce` |
| `MAC` | `eme a ce` |
| `SET ROLE` | `set roul` |
| `RESET ROLE` | `riset roul` |
| `rxw` | `erre equis doble ve` |
