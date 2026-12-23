---
name: pgadmin-video-capturas
description: Automatiza el uso de pgAdmin 4 REAL en navegador (http://127.0.0.1:5050) sobre una copia segura de PostgreSQL (hospital_guia) para capturar TODOS los clics/pasos reales sin tope de 3, verificar el esquema real, anotar con marcadores numerados exactos y producir videos explicativos MP4 paso a paso en HyperFrames o FFmpeg con voz Charon/Kore.
---

# PGAdmin 4 Real → Capturas Sin Saltos → Video Explicativo (`MOTION GRAPHY`)

Usa esta habilidad **siempre** que necesites explicar un ejercicio de **Bases de Datos (PostgreSQL / pgAdmin 4)** con capturas reales y/o video explicativo paso a paso.

Complementa a `db-explainer` (diagramas/teoría), `creacion-conectores`, `narracion_tts` y `hyperframes`.

---

## 1. Reglas de Oro (Lecciones Reales Obligatorias)

1. **PROHIBIDO usar Google Flow / IA para simular pantallas de pgAdmin 4:**
   - Los generadores de imágenes inventan nodos inexistentes en el árbol (`Condows`, `Permiteutions`), nombres de BD falsos (`db_empresa`, `tutorial_db`) y mensajes falsos de éxito (`Query returned successfully`) sobre tablas/columnas que **ni siquiera existen**.
   - **Toda captura de pgAdmin 4 debe ser 100 % real**, tomada del servidor web local en `http://127.0.0.1:5050`.
2. **SIEMPRE trabajar sobre una copia aislada (`hospital_guia`):**
   - Nunca ejecutes `CREATE`, `ALTER`, `INSERT`, `UPDATE`, `DELETE`, `DROP` ni `GRANT` sobre la base real `hospital`.
   - Clona antes en `postgres`:
     ```sql
     CREATE DATABASE hospital_guia WITH TEMPLATE hospital;
     ```
   - Si `hospital` tiene conexiones abiertas y bloquea `TEMPLATE`, crea una BD vacía y restaura el dump oficial (`D:\FACU\5 AÑO\1 CUATRIMESTRE\BASES DATOS 2\BD2\ANALIZADO\hospital.sql`) sin cerrar ni matar las pestañas del usuario.
3. **Verificar el esquema REAL antes de grabar o escribir el guion:**
   - Ejecuta siempre:
     ```sql
     SELECT table_name, column_name, data_type
     FROM information_schema.columns
     WHERE table_schema = 'public'
     ORDER BY table_name, ordinal_position;
     ```
   - Precedente real en `hospital` (PostgreSQL 18): las tablas reales son **`obrasocial`** (no `obra_social`), **`compras`** (no `compra`), **`proveedores`** (no `proveedor`), y **`factura`** tiene `id_factura`, `fecha`, `hora`, `monto`, `id_paciente` (**no** tiene columna `pagada`).
   - Si el enunciado menciona nombres distintos a la BD real, **documéntalo** claramente en pantalla/guion y en la guía `.md` con `> [!warning]`.
4. **CERO límite artificial de 3 pasos por captura:**
   - **Una captura real por cada pantalla o clic atómico**, en orden cronológico real (`paso_01.png`, `paso_02.png`, ..., `paso_NN.png`), aunque sean 12, 18 o 25 capturas.
   - En cada captura, **marca todos los elementos reales que se usan en esa pantalla** (`1`, `2`, `3`, `4`, `5`…), nunca omitas pasos intermedios (como `+`, ícono de lápiz, `Add`, `Save`, `Refresh` o la pestaña `SQL`).
5. **No modificar credenciales ni saltarse logins:**
   - Si pgAdmin pide Master Password o contraseña de `postgres`, detente y pide al usuario que la ingrese directamente en el navegador.

---

## 2. Arranque de pgAdmin 4 Real en Local (Sin Descargar Nada)

En esta PC ya está instalado **PostgreSQL 17 y 18** (`Running`) y **pgAdmin 4 v9.11** con su propio Python embebido:

- **Python embebido:** `C:\Program Files\PostgreSQL\18\pgAdmin 4\python\python.exe`
- **Servidor web:** `C:\Program Files\PostgreSQL\18\pgAdmin 4\web\pgAdmin4.py`

Lánzalo como proceso demonio en PowerShell (modo escritorio local, sin pantalla de login de pgAdmin):

```powershell
$env:PGADMIN_SERVER_MODE = 'OFF'
$env:PGADMIN_LISTEN_PORT = '5050'
& "C:\Program Files\PostgreSQL\18\pgAdmin 4\python\python.exe" "C:\Program Files\PostgreSQL\18\pgAdmin 4\web\pgAdmin4.py"
```

Luego abre `http://127.0.0.1:5050/browser/` con el subagente **`browser`**:
1. Cierra el aviso naranja de actualización de versión (`×`) si aparece.
2. Expande `Servers → PostgreSQL 18 → Databases`.
3. Verifica que exista `hospital_guia`; si no existe, abre **Query Tool** sobre `postgres` y ejecuta `CREATE DATABASE hospital_guia WITH TEMPLATE hospital;`.
4. Trabaja **únicamente** dentro de `hospital_guia`.

---

## 3. Mapa de Pasos Atómicos en pgAdmin 4 (Qué Capturar Sin Saltos)

### A. Crear Tabla + Clave Primaria + Claves Foráneas (ej. `familiar_empleado`)
1. `paso_01`: Expandir `hospital_guia → Schemas → public → Tables`.
2. `paso_02`: Clic derecho en `Tables → Create → Table...` (menú abierto).
3. `paso_03`: Pestaña `General` → escribir `Name` (y `Owner` / `Schema`).
4. `paso_04`: Pestaña `Columns` → clic en **`+`** por cada columna; mostrar tipos, `Length/Precision`, `Not NULL?` y `Primary key?` reales.
5. `paso_05`: Pestaña `Constraints → Foreign Key` → clic en **`+`** → clic en el ícono de **lápiz (Edit)**.
6. `paso_06`: Subpestaña `General` de la FK → escribir el `Name` (ej. `fk_familiar_empleado`).
7. `paso_07`: Subpestaña `Columns` de la FK → elegir `Local column`, `References` (`public.empleado`), `Referencing` (`id_empleado`) → clic en **`Add`**.
8. `paso_08`: *(Si aplica `UNIQUE` o `CHECK`)* capturar su subpestaña y `Add`.
9. `paso_09`: Pestaña **`SQL`** del modal → verificar el `CREATE TABLE` autogenerado antes de guardar.
10. `paso_10`: Clic en **`Save`** → confirmar que `Tables (N)` aumentó y aparece la nueva tabla.

### B. Modificar Tabla Existente (`ALTER TABLE`, ej. `paciente.id_ciudad`)
1. Clic derecho sobre la tabla → `Properties...`
2. Pestaña `Columns` → **`+`** → nombre, tipo (`integer`), `Not NULL?`.
3. Pestaña `Constraints → Foreign Key` → vincular con la tabla padre (ej. `public.ciudad(id_ciudad)`).
4. Pestaña **`SQL`** (confirmar `ALTER TABLE`) → **`Save`**.

### C. Crear Índices (Simple / Compuesto / Parcial) + `EXPLAIN ANALYZE`
- **Cuándo usar Query Tool:** siempre para índices parciales (`WHERE ...`), compuestos y verificación de plan de ejecución.
1. Abrir **Query Tool** sobre `hospital_guia` (verificar selector superior: `hospital_guia/postgres@PostgreSQL 18`).
2. Pegar los `CREATE INDEX` reales y capturar el editor antes de ejecutar.
3. Clic en **Execute (Play / F5)** → cambiar panel inferior a **`Messages`** y capturar `CREATE INDEX / Query returned successfully`.
4. Expandir `tabla → Indexes` en el árbol izquierdo y capturar el índice real listado.
5. Ejecutar `EXPLAIN ANALYZE ...` y capturar **`Explain` / `Data Output`** real.

### D. Crear Roles, Grupos y Permisos Mínimos
1. `PostgreSQL 18 → Login/Group Roles` → clic derecho → `Create → Login/Group Role...`
2. Pestaña `General`: nombre del grupo (ej. `gmantenimiento`).
3. Pestaña `Privileges`: **`Can login? = No`** (grupo) vs **`Yes`** (usuario).
4. Pestaña `Membership` (al crear el usuario): agregar el grupo en `Member of`.
5. Pestaña **`SQL`** → copiar sentencia exacta → **`Save`**.
6. Para privilegios mínimos: clic derecho en la tabla/esquema → `Properties... → Security` → asignar **solo** al usuario o al grupo según pida el enunciado → **`Save`**.
7. Prueba real en Query Tool con `SET ROLE ...; ... RESET ROLE;`.

### E. Crear Stored Procedure / Function / Trigger
1. **Procedure (`Procedures → Create → Procedure...`):**
   - `General`: `Name`, `Owner`, `Schema`.
   - `Definition`: `Language = plpgsql` + **`Arguments`** con `+` (`Data type`, `Mode` `IN`/`OUT`/`INOUT`, `Argument name`).
   - `Code`: pegar **solo el cuerpo** (`DECLARE ... BEGIN ... END;`, **nunca** repetir `CREATE OR REPLACE PROCEDURE`).
   - `SQL`: revisar sentencia completa → **`Save`**.
   - **Query Tool**: `CALL sp_...(...);` → capturar **`Data Output`** (si tiene `OUT`) y/o **`Messages`** (`NOTICE`).
2. **Function (`Functions → Create → Function...`):**
   - Igual que Procedure, destacando `Return type` (`table` / escalar) y prueba con `SELECT * FROM fn_...(...);`.
3. **Trigger:**
   - Capturar creación en `Query Tool` (función `RETURNS TRIGGER` + `CREATE TRIGGER`), luego `tabla → Triggers` en Object Explorer y finalmente la prueba DML + `SELECT * FROM audita_...` en **`Data Output`**.

### F. Transacciones con `SAVEPOINT`
- Siempre en `Query Tool` (`BEGIN; ... SAVEPOINT ...; ... COMMIT;`), capturando `Messages` (`COMMIT`) y el `SELECT` de verificación de ambos esquemas (`information_schema.tables` y registros insertados).

---

## 4. Anotación Exacta de Capturas (`scripts/annotate_step.py`)

Usa el script incluido en esta habilidad (`scripts/annotate_step.py`) para dibujar **flechas vectoriales nítidas con borde blanco y círculos rojos numerados** (sin límite de cantidad: `1, 2, 3, ..., N`) usando coordenadas normalizadas `(0..1, 0..1)` sobre el PNG real:

```python
# Ejemplo de uso desde cualquier script en D:\1\MOTION GRAPHY:
from annotate_step import annotate_image

annotate_image(
    src="projects/mi_video/assets/raw/paso_04.png",
    dst="projects/mi_video/assets/paso_04.png",
    arrows=[
        ((0.06, 0.16), (0.20, 0.16), "1"),
        ((0.91, 0.24), (0.82, 0.24), "2"),
        ((0.91, 0.30), (0.72, 0.30), "3"),
        ((0.91, 0.38), (0.72, 0.38), "4"),
    ]
)
```

Inspecciona **siempre** cada PNG anotado con `read_file` para confirmar que ninguna flecha o círculo tape texto importante.

---

## 5. Producción del Video Paso a Paso en `D:\1\MOTION GRAPHY`

Estructura estándar en `projects/<slug>/`:

```text
projects/<slug>/
├── project.json       # 1280x720 @ 24 fps, voice: "Charon" (o "Kore"), mode: "tts"
├── script.tts         # Un bloque por paso real, en fonética española estricta (narracion_tts)
├── index.html         # Composición HyperFrames determinista usando ./assets/paso_XX.png
├── timeline.json      # Generado tras sintetizar audio
└── assets/
    ├── raw/           # Capturas limpias sin marcas (útiles para zoom/animación en vivo)
    └── paso_01.png .. paso_NN.png
```

### Reglas clave del video (`hyperframes` + `db-explainer` + `narracion_tts`)
- **Mostrar el paso real en la esquina superior:** `Paso X / N · <Acción exacta>`.
- **Subtítulo claro abajo** con el clic o código exacto a ejecutar (sin salir de la zona segura del 80–90 %).
- **Usar `assets/raw/paso_XX.png` + callouts SVG animados** sincronizados con `/* @SYNC: "palabra" */` en `script.tts` (o `assets/paso_XX.png` si ya va anotada estática).
- **Zoom/pan sutil** (`gsap` sobre `transform`, nunca `left`/`top`/`width`/`height`) hacia la zona exacta donde se hace clic.
- **Voz:** `Charon` o `Kore`, estilo didáctico en español neutro latinoamericano, sin abreviaturas en inglés ni símbolos crudos (`SQL` → `ese cu ele`, `FK` → `clave foránea`, `PK` → `clave primaria`, `NULL` → `nulo`).
- **Salida rápida sin HyperFrames:** si el usuario pide un MP4 directo en segundos, `ffmpeg` concatena las capturas anotadas con `xfade` y subtítulos (`drawtext` / `.srt`) en `renders/<slug>.mp4`.

---

## 6. Checklist Antes de Entregar

- [ ] Todas las capturas provienen de **pgAdmin 4 real** (`127.0.0.1:5050`), **cero** imágenes inventadas por Flow.
- [ ] Todo se ejecutó sobre **`hospital_guia`**, nunca sobre la base real `hospital`.
- [ ] Se validaron nombres reales de tablas y columnas (`information_schema.columns`) y se documentaron diferencias.
- [ ] **No se omitieron clics intermedios** ni se limitó a 3 pasos.
- [ ] Cada flecha/círculo numerado apunta al elemento exacto sin tapar texto crítico.
- [ ] Si se enlaza desde `D:\1\CONSULTOR`, las rutas usan **`/static/...`** y los archivos viven en `Unidad X/extras/`.
- [ ] Si se generó video, se verificó en `renders/<slug>.mp4` con audio/subtítulos sincronizados.
