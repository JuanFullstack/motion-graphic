# Plan Detallado — Unidad 3: Seguridad, Roles, Grupos, Esquemas y Permisos Mínimos (Nivel Examen Libre)

> **Separación v3.0:** El **Video 3A** enseña toda la teoría de seguridad de bases de datos, modelos de control de acceso, arquitectura interna de roles/herencia/esquemas en PostgreSQL, permisos ACL, vistas/columnas, offboarding y auditoría — con casos válidos, errores exactos y contraejemplos en cada tema. El **Video 3B** baja todo a las variantes de examen y recorre las **`22` capturas reales de pgAdmin 4** (`assets/raw/paso_01.png`–`paso_22.png`).

---

## PARTE A — VIDEO 3A: TEORÍA COMPLETA (Nivel Examen Libre · Sin Saltar Nada)

**Slug sugerido:** `bd2_u3_a_teoria_seguridad_roles_permisos`  
**Duración estimada:** `22–28 min` (modular en `11` escenas independientes)  
**Motor visual:** HyperFrames (`SVG`/`GSAP` para tríada CIA, árboles de herencia `ROLE`/`INHERIT`, Cadena de Confianza de 4 eslabones, matriz ACL + código `shiki`).

### Bloque 1 — Seguridad en Bases de Datos: Activos, Tríada CIA, Amenazas y Modelos de Acceso
- **Escena 3.1 — Clasificación de Datos y Tríada CIA + Niveles de Protección + Ley 25.326:**
  - Diferencia exacta entre datos **Críticos** (si se pierden se frena el negocio), **Valiosos** (secretos comerciales/financieros) y **Sensibles** (historia clínica, DNI, sueldo — protegidos por **Ley 25.326 de Protección de Datos Personales**).
  - **Tríada CIA** con 1 falla real concreta para cada pilar:
    1. **Confidencialidad:** un recepcionista logra hacer `SELECT sueldo FROM empleado` (filtración).
    2. **Integridad:** un usuario no autorizado altera `UPDATE internacion SET costo = 1` (dato corrupto sin autorización).
    3. **Disponibilidad:** un usuario sin `CONNECTION LIMIT` abre 500 conexiones o corre un `DROP TABLE` dejando el sistema caído.
  - Niveles de seguridad: **Físico** (servidores/acceso al rack), **Sistema Operativo** (usuarios Linux/Windows, firewall, cifrado de disco) y **SGBD** (roles, ACL, vistas, auditoría).
- **Escena 3.2 — Las 9 Amenazas Oficiales de la Cátedra (Clase 2) con Ejemplos Concretos:**
  - Contraste indispensable que toman en Quiz/Libre:
    1. **Privilegios excesivos** (ej. un pasante tiene `SUPERUSER` o `DELETE` sobre facturación cuando solo debe leer) vs **Abuso de privilegios legítimos** (ej. un administrativo que SÍ tiene permiso de lectura sobre pacientes exporta el padrón para venderlo — los privilegios estaban bien, falló la auditoría).
    2. **Inyección SQL (`SQL Injection`):** ejemplo concreto `' OR '1'='1` en un login sin parámetros sanitizados.
    3. **Exposición de backups sin cifrar**, **Auditorías débiles**, **Denegación de servicio (DoS)**, **Vulnerabilidades de plataforma sin parchear**, **Abuso de privilegios de administración**, **Comunicación sin cifrar (TLS)**.
- **Escena 3.3 — Los 3 Modelos de Control de Acceso (`MAC`, `DAC`, `RBAC`):**
  - Comparativa con 1 ejemplo real y 1 limitación por modelo:
    1. **`DAC` (Discrecional):** el dueño (`OWNER`) de un archivo o tabla decide libremente a quién darle permiso (`GRANT ... WITH GRANT OPTION`). **Riesgo:** un usuario puede re-compartir datos confidenciales sin control central.
    2. **`MAC` (Mandatorio / Obligatorio):** etiquetas rígidas fijadas por el sistema (ej. `Confidencial`, `Secreto`, `Alto Secreto` en entornos militares/inteligencia); ni siquiera el creador puede bajar la clasificación de un dato.
    3. **`RBAC` (Basado en Roles):** permisos asignados a **roles funcionales** (`g_enfermeria`, `g_facturacion`, `g_mantenimiento`), no a personas sueltas; aplica **Menor Privilegio** y **División de Responsabilidades** (quien carga pagos no es el mismo que audita pagos).

### Bloque 2 — Arquitectura de Roles, Atributos `WITH`, Herencia y Esquemas en PostgreSQL
- **Escena 3.4 — En PostgreSQL "Todo es un `ROLE`": Usuarios (`LOGIN`) vs Grupos (`NOLOGIN`) y Cláusula `WITH`:**
  - Por qué `CREATE USER` y `CREATE GROUP` son solo sinónimos históricos de `CREATE ROLE` (`USER` agrega `LOGIN` por defecto; `GROUP` agrega `NOLOGIN`).
  - Desglose de **todos** los atributos `WITH` con ejemplo válido y caso límite/peligroso:
    1. `LOGIN` vs `NOLOGIN` (intentar conectarse con un grupo `NOLOGIN` falla inmediatamente con `role is not permitted to log in`).
    2. `SUPERUSER` vs `NOSUPERUSER` (el `SUPERUSER` **ignora todos los `REVOKE`** — nunca probar permisos como `postgres`).
    3. `CREATEDB` y `CREATEROLE` (delegación controlada vs riesgo de escalamiento).
    4. `PASSWORD '...'`, `VALID UNTIL '2026-12-31'` (qué pasa el `2027-01-01`: acceso bloqueado automáticamente) y `CONNECTION LIMIT 3` (qué pasa al abrir la 4.ª conexión: error `too many connections for role`).
    5. `INHERIT` (por defecto) vs **`NOINHERIT`**:
       - **Con `INHERIT`:** `lionelm` es miembro de `gmantenimiento` → usa los permisos de `gmantenimiento` de inmediato sin hacer nada extra.
       - **Con `NOINHERIT`:** `lionelm` es miembro de `gmantenimiento`, pero al hacer `SELECT` recibe **`permission denied`** hasta que ejecute explícitamente `SET ROLE gmantenimiento;`.
    6. **`WITH ADMIN OPTION`** (en membresía de roles: permite agregar/quitar otros miembros del grupo) vs **`WITH GRANT OPTION`** (en privilegios de tabla: permite re-otorgar ese permiso a terceros).
- **Escena 3.5 — Roles Predefinidos de PostgreSQL y Riesgos de Seguridad:**
  - Ejemplo concreto de cada rol integrado moderno: `pg_read_all_data` (solo lectura global, ideal para auditor/BI), `pg_write_all_data`, `pg_monitor` (métricas sin ver datos sensibles), `pg_maintain`, `pg_signal_backend` y la **alerta crítica de `pg_execute_server_program`** (ejecutar comandos del SO en el servidor equivale casi a `SUPERUSER`).
- **Escena 3.6 — Esquemas (`SCHEMA`) como Fronteras de Seguridad y `search_path`:**
  - Estructura `Base de Datos → Esquema → Objetos (Tablas/Vistas/Funciones)`.
  - Ejemplo concreto de dos tablas con el mismo nombre conviviendo sin chocar: `public.empleado` vs `rrhh.empleado`.
  - Cómo resuelve PostgreSQL un nombre sin prefijo usando `SHOW search_path;` (`"$user", public`).

### Bloque 3 — La Cadena de Confianza, Mapa Completo de Permisos `ACL` y Escenarios Finos
- **Escena 3.7 — La Cadena de Confianza de 4 Eslabones (y el Error Exacto Cuando Falta Cada Uno):**
  - Eslabón 1: **`CONNECT ON DATABASE`** (sin esto no puede entrar a `hospital`).
  - Eslabón 2: **`USAGE ON SCHEMA`** (sin esto, aunque tenga `GRANT SELECT ON rrhh.empleado`, PostgreSQL responde **`ERROR: permission denied for schema rrhh`**).
  - Eslabón 3: **Permiso `ACL` en el objeto** (`SELECT`, `INSERT`, `UPDATE`, `DELETE`, `REFERENCES`, `CREATE` — sin esto responde **`ERROR: permission denied for table ...`**).
  - Eslabón 4: **Políticas `RLS` (Row-Level Security)** (cuando además se filtran filas por usuario).
- **Escena 3.8 — Mapa Completo de Permisos `ACL` (1 Ejemplo SQL por Cada Privilegio + Errores):**
  1. `SELECT`: leer filas (`SELECT ... FROM`). **Caso oculto:** un `UPDATE persona SET ... WHERE dni = '...'` o `DELETE ... WHERE ...` **también exige `SELECT`** sobre la columna del `WHERE` (si solo das `UPDATE` sin `SELECT`, falla en cuanto hay `WHERE`!).
  2. `INSERT` + **trampa de secuencias (`SERIAL`)**: si una tabla tiene `SERIAL` y das `GRANT INSERT ON tabla`, fallará al insertar sin ID manual si falta **`USAGE, SELECT ON SEQUENCE`**.
  3. `UPDATE`: modificar filas existentes (con o sin restricción de columnas).
  4. `DELETE` + **trampa de `DELETE ... CASCADE`** (Quiz 1 P6): si `A` tiene hija `B` con `ON DELETE CASCADE`, qué permisos necesita el usuario y cómo influye la integridad referencial.
  5. **`REFERENCES`**: necesario para crear una **`FOREIGN KEY`** hacia una tabla ajena (sin `REFERENCES` falla el `CREATE TABLE` con `permission denied for table`).
  6. **`CREATE ON SCHEMA`** vs **`CREATE ON DATABASE`**: crear tablas dentro de `mantenimiento` exige `CREATE ON SCHEMA mantenimiento`, mientras que crear un esquema nuevo exige `CREATE ON DATABASE`.
  7. `TRUNCATE` y `TRIGGER`: separados de `DELETE` y `UPDATE` (tener `DELETE` NO te da permiso para `TRUNCATE`).
- **Escena 3.9 — Los 5 Escenarios Clave de Asignación, Restricción y Bajas:**
  1. **Escenario Individual vs Grupal (la trampa de los 20 integrantes):**
     - Frase *"pertenece a `gmantenimiento` pero NINGUNO de los otros 20 integrantes debe poder"* → `GRANT` **exclusivamente a `lionelm`**, `0` grants al grupo.
     - Frase **"hay 15 usuarios más del área que también deben hacer esto"** → `GRANT` al **grupo** (heredado vía `INHERIT`).
  2. **Escenario Dueño (`OWNER`) y `ALTER DEFAULT PRIVILEGES`:**
     - Quien crea una tabla es su `OWNER` y tiene todos los permisos sobre ella aunque no tenga `GRANT` explícito.
     - **Trampa de tablas futuras:** `GRANT SELECT ON ALL TABLES IN SCHEMA rrhh TO g_lectura;` solo afecta a las tablas que **existen hoy**; para las tablas que se creen mañana hace falta `ALTER DEFAULT PRIVILEGES IN SCHEMA rrhh GRANT SELECT ON TABLES TO g_lectura;`.
  3. **Escenario Seguridad a Nivel de Columna vs Vistas (`VIEW`):**
     - Columna: `GRANT SELECT (id_persona, apellido, nombre) ON persona TO recepcion;` → `SELECT * FROM persona;` **FALLA** (`permission denied`) mientras que `SELECT apellido, nombre FROM persona;` **FUNCIONA**.
     - Vista: crear `CREATE VIEW v_empleados_publico AS SELECT apellido, nombre, cargo FROM empleado;` y dar `GRANT SELECT ON v_empleados_publico TO recepcion;` **sin dar acceso a `empleado`** (se ejecuta con permisos del dueño de la vista).
  4. **Escenario Offboarding / Bajas de Empleados (Clase 2):**
     - Paso 1 (bloqueo inmediato): `ALTER ROLE ex_empleado NOLOGIN;`.
     - Diferencia crítica entre 3 comandos que se confunden siempre:
       - **`REVOKE ...`**: quita privilegios otorgados, pero **no** puede borrar un rol que es dueño de tablas.
       - **`REASSIGN OWNED BY viejo TO nuevo;`**: transfiere todas sus tablas/esquemas a otro dueño sin perder datos (indispensable antes de `DROP ROLE`).
       - **`DROP OWNED BY viejo;`**: revoca sus permisos y **destruye** los objetos que posee (peligroso si poseía tablas de producción!).
  5. **Escenario Trampa del Rol `PUBLIC`:**
     - Todo rol nuevo hereda automáticamente de `PUBLIC` (ej. `CONNECT` en la BD y, en versiones viejas de PostgreSQL < 15, `CREATE` en `public`). Explicar `REVOKE ALL ON SCHEMA public FROM PUBLIC;` y qué pasa si olvidás revocar permisos otorgados a `PUBLIC`.

### Bloque 4 — Auditoría y Pruebas Reales de Permisos del DBA
- **Escena 3.10 — Cómo Comprobar Permisos de Verdad (`SET ROLE` + Catálogos):**
  - Por qué probar conectado como `postgres` **miente** (un superusuario jamás recibe `permission denied`).
  - Flujo real: `SET ROLE lionelm;` → ejecutar operación permitida (**debe pasar**) + operación prohibida (**debe fallar con `permission denied`**) → `RESET ROLE;`.
  - Consultas de inspección del DBA: `pg_roles`, `pg_auth_members` (quién pertenece a qué grupo), `information_schema.role_table_grants` y **`has_table_privilege('lionelm', 'public.equipo', 'REFERENCES')`** (ejemplos devolviendo `true` y `false`).

---

## PARTE B — VIDEO 3B: PRÁCTICA, CRITERIOS DE EXAMEN Y pgAdmin 4 REAL

**Slug sugerido:** `bd2_u3_b_practica_examen_pgadmin`  
**Capturas reales disponibles:** `22` PNGs limpios en `02_P1_U3_Usuarios_Roles_y_Permisos\assets\raw\paso_01.png`–`paso_22.png` (NO se re-graban).  
**Duración estimada:** `12–16 min`
- **Acto 1:** Algoritmo de 4 pasos (Acción → Privacidad/Objeto → Conexiones/FKs → Alcance Individual vs Grupal) aplicado a **las 5 variantes 2025/2026** y **Quiz 1 (P2–P6)**.
- **Acto 2:** Recorrido real en **pgAdmin 4** (`paso_01` a `paso_22`) con `seek-safe-camera-rig` + recuadros discretos `2px`: creación de `gmantenimiento` (`NOLOGIN`), `lionelm` (`LOGIN`, miembro del grupo), permisos mínimos exactos solo sobre `lionelm`, prueba en vivo con `SET ROLE lionelm;` creando `mantenimiento.historico_equipos`, verificación de `0` privilegios para `gmantenimiento` y matriz booleana `has_table_privilege` (`true | true | false | false`).
