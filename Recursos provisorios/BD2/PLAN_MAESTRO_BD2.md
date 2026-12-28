# Plan Maestro v3.0 — Bases de Datos 2 (Nivel Examen Libre · Modular)

> **Objetivo:** Preparar la materia **Bases de Datos 2 (UNT — FACET)** de punta a punta para **rendir en condición de EXAMEN LIBRE** (las **8 unidades completas**, sin saltear ni un solo concepto, detalle teórico, caso límite o variante práctica).
> **Arquitectura Modular v3.0:** El plan ya no vive comprimido en un solo archivo. Cada unidad tiene su **propio archivo `.md` independiente** en `planes/`, y se divide obligatoriamente en **dos videos separados**:
> - **Video A — TEORÍA COMPLETA (Nivel Examen Libre):** explicación pausada, profunda y desde cero de **todos** los conceptos, mecanismos internos del motor y casos borde, con múltiples ejemplos variados por tema.
> - **Video B — PRÁCTICA, CRITERIOS DE EXAMEN Y pgAdmin 4 REAL:** aplicación del criterio general a todas las variantes de parciales, recuperatorios y quizzes + ejecución real en pgAdmin 4 (usando nuestras `125` capturas limpias `assets/raw/` en las unidades con práctica capturada).

---

## 1. Reglas Pedagógicas Innegociables (Estándar Examen Libre)

1. **Separación Estricta Teoría vs Práctica:**
   - **Nunca** mezclar en el mismo video una teoría apurada de 3 minutos con la resolución de un ejercicio de parcial.
   - Cada unidad tiene su **Video A de Teoría Pura y Exhaustiva** por aparte, donde ningún tema se pasa de largo ni se menciona de pasada.
2. **Ley de Variedad de Ejemplos (Cero Conceptos sin Ejemplos Múltiples):**
   - **Prohibido** mencionar o definir un concepto, regla, operador o restricción sin demostrarlo inmediatamente con ejemplos concretos.
   - **Prohibido dar solo casos "felices" o repetitivos:** así como para explicar `x^2 >= 0` no alcanza con mostrar `1^2 = 1` y `2^2 = 4` sino que hay que incluir negativos (`(-3)^2 = 9`), cero (`0^2 = 0`) y fracciones (`(0.5)^2 = 0.25`), en cada tema de BD2 **cada explicación debe cubrir la variedad real de escenarios**:
     - **Caso típico válido** (cuando funciona como esperás).
     - **Caso límite o de borde** (valores extremos, rangos máximos, longitudes exactas, `0`, filas vacías).
     - **Caso negativo / falla / error exacto del motor** (qué error lanza PostgreSQL y por qué).
     - **Caso `NULL` o silencioso** (cuando no da error pero produce un resultado engañoso, ej. `NULL <> 200`, `CHAR` padding, `DELETE` sin `WHERE`, `RETURN NULL` en `BEFORE`).
     - **Contraejemplo / Cuándo NO usar la herramienta** (para que el tribunal de Examen Libre no te agarre con preguntas conceptuales de criterio).
   - **A mayor complejidad del tema, mayor cantidad de ejemplos:** temas nucleares (como `B-Tree`, índices compuestos, `EXPLAIN ANALYZE`, herencia de roles, `MVCC`/anomalías, `INHERITS`/`ONLY`, `FOUND`/`OUT`, `RETURNS TABLE`, `BEFORE`/`AFTER` y `IS DISTINCT FROM`) exigen **entre 4 y 6 ejemplos distintos** cubriendo todas sus aristas.
3. **Ritmo Visual Progresivo (Cero Muros de Texto):**
   - Prohibido volcar toda una tabla o bloque en una lámina estática. Todo se construye en **HyperFrames (`1280×720` @ `24 fps`) + GSAP determinista + Whisper (`/* @SYNC */`)**: **un solo foco visual activo a la vez**, revelando cada ejemplo, nodo o línea SQL exactamente cuando la voz lo explica.
4. **Arsenal Visual Completo de `MOTION GRAPHY`:**
   - **Teoría (Video A):** diagramas SVG animados (`animated-diagrams`, `db-explainer`, `B-Tree`, páginas Heap, carriles `T1`/`T2` de `MVCC`, estados de transacción, flujo `BEFORE`/`AFTER`), código con resaltado progresivo (`shiki`), gráficos comparativos (`echarts`), y opcionalmente infografías editoriales Google Flow recorridas con `seek-safe-camera-rig` (exclusivamente para teoría, **jamás** para simular pgAdmin 4).
   - **Práctica en pgAdmin 4 (Video B):** reutilización de las **`125` capturas reales `assets/raw/paso_XX.png`** ya tomadas (NO se re-graban), enfocadas con **`seek-safe-camera-rig`** + **recuadro fino translúcido (`2px`) + spotlight suave + etiqueta chica en borde libre** (**prohibidas las flechas rojas gruesas tapando contenido**).
5. **Compuerta de Preview Obligatoria (Prohibido Renderizar Sin Aprobación):**
   - **Nunca** renderizar un `.mp4` automáticamente. Primero se construyen las escenas HyperFrames + audio + Whisper sync, se muestra el **preview** al usuario (`npx hyperframes preview` / frames clave / Studio), y recién con confirmación explícita se exporta el `.mp4`.

---

## 2. Mapa Modular de Planes por Unidad (Las 8 Unidades Completas)

| Unidad | Contenido Completo (Examen Libre) | Plan Detallado Separado | Video A (Teoría) | Video B (Práctica / pgAdmin) | Capturas `raw/` |
| :---: | :--- | :--- | :---: | :---: | :---: |
| **U1** | Paradigma SBD, Modelo E-R y E-R Extendido, Modelo Relacional, Transformación 7 Pasos + Jerarquías, Álgebra/Cálculo Relacional, SQL y Normalización (1NF–BCNF/6NF) | [PLAN_U1_FUNDAMENTOS_ER_RELACIONAL_NORMALIZACION.md](file:///D:/1/MOTION%20GRAPHY/Recursos%20provisorios/BD2/planes/PLAN_U1_FUNDAMENTOS_ER_RELACIONAL_NORMALIZACION.md) | `PLANIFICADO` | `PLANIFICADO` (Modelado + SQL) | N/A (Teórico-Modelado) |
| **U2** | Almacenamiento Heap, Universo Completo de Tipos de Datos, Restricciones, Árbol `B-Tree`, 6 Tipos de Índices, Escenarios de Indexación y `EXPLAIN` / `EXPLAIN ANALYZE` | [PLAN_U2_TIPOS_TABLAS_INDICES_EXPLAIN.md](file:///D:/1/MOTION%20GRAPHY/Recursos%20provisorios/BD2/planes/PLAN_U2_TIPOS_TABLAS_INDICES_EXPLAIN.md) | `PLANIFICADO` | `POR REHACER v3.0` | `23` listas (`01_P1_U2...`) |
| **U3** | Seguridad en BD, Tríada CIA, 9 Amenazas, MAC/DAC/RBAC, Roles (`LOGIN`/`NOLOGIN`/`INHERIT`), Esquemas, Cadena de Confianza, ACL, Columnas/Vistas, Offboarding y Auditoría | [PLAN_U3_SEGURIDAD_ROLES_PERMISOS_ESQUEMAS.md](file:///D:/1/MOTION%20GRAPHY/Recursos%20provisorios/BD2/planes/PLAN_U3_SEGURIDAD_ROLES_PERMISOS_ESQUEMAS.md) | `PLANIFICADO` | `PLANIFICADO` | `22` listas (`02_P1_U3...`) |
| **U4** | Transacciones, `ACID`, Ciclo de Estados, Locks vs `MVCC`, 3 Anomalías + Caso Trampa, 4 Niveles de Aislamiento, `SAVEPOINT`, Copiar vs Mover Esquemas y Carga por FKs | [PLAN_U4_TRANSACCIONES_CONCURRENCIA_MVCC_SAVEPOINT.md](file:///D:/1/MOTION%20GRAPHY/Recursos%20provisorios/BD2/planes/PLAN_U4_TRANSACCIONES_CONCURRENCIA_MVCC_SAVEPOINT.md) | `PLANIFICADO` | `PLANIFICADO` | `14` listas (`03_P1_U4...`) |
| **U5** | Paradigma Objeto-Relacional (`ORDBMS`), UDTs (`ENUM`, `Composite`, `Range`, `Array`, `Shell`, `External`), `ROW()`, Notación de Punto, Herencia (`INHERITS`, `ONLY`) y Particionamiento | [PLAN_U5_OBJETO_RELACIONAL_UDT_HERENCIA_PARTICIONAMIENTO.md](file:///D:/1/MOTION%20GRAPHY/Recursos%20provisorios/BD2/planes/PLAN_U5_OBJETO_RELACIONAL_UDT_HERENCIA_PARTICIONAMIENTO.md) | `PLANIFICADO` | `PLANIFICADO` (TP5 SQL + Simulación) | Opcional futuro |
| **U6** | Programación en Servidor, `PROCEDURE` vs `FUNCTION`, Bloques `PL/pgSQL`, Variables (`%TYPE`/`%ROWTYPE`/`RECORD`), Control de Flujo, Bucles/Cursores, `OUT`, `EXCEPTION`, `EXECUTE` y `format()` | [PLAN_U6_STORED_PROCEDURES_PLPGSQL.md](file:///D:/1/MOTION%20GRAPHY/Recursos%20provisorios/BD2/planes/PLAN_U6_STORED_PROCEDURES_PLPGSQL.md) | `PLANIFICADO` | `PLANIFICADO` | `24` listas (`04_P2_U6...`) |
| **U7** | `CREATE FUNCTION`, 3 Modos de Retorno (Escalar, `SETOF`, `RETURNS TABLE`), `RETURN NEXT` vs `RETURN QUERY`, Sobrecarga, `CREATE OR REPLACE` vs `DROP`, `SECURITY`, UDT/UDF y Trampas | [PLAN_U7_FUNCTIONS_RETURNS_TABLE_SQL_DINAMICO.md](file:///D:/1/MOTION%20GRAPHY/Recursos%20provisorios/BD2/planes/PLAN_U7_FUNCTIONS_RETURNS_TABLE_SQL_DINAMICO.md) | `PLANIFICADO` | `PLANIFICADO` | `22` listas (`05_P2_U7...`) |
| **U8** | Triggers DML (`BEFORE`/`AFTER`/`INSTEAD OF`, `ROW`/`STATEMENT`), Retornos, Variables `TG_*`, `IS DISTINCT FROM`, Event Triggers DDL, 4 Mecanismos de Auditoría (`pgAudit`/Logs/Triggers) y Metodologías | [PLAN_U8_TRIGGERS_EVENT_TRIGGERS_AUDITORIAS.md](file:///D:/1/MOTION%20GRAPHY/Recursos%20provisorios/BD2/planes/PLAN_U8_TRIGGERS_EVENT_TRIGGERS_AUDITORIAS.md) | `PLANIFICADO` | `PLANIFICADO` | `20` listas (`06_P2_U8...`) |

---

## 3. Pipeline Técnico Estándar para Producir Cualquier Video (A o B)

1. **Confirmar alcance del plan de unidad** en `planes/PLAN_U*.md`.
2. **Redactar el guion `script.tts` sin resumir** (100 % fonética en español, pausas claras, todos los ejemplos de la matriz de variedad de ese plan).
3. **Sintetizar voz + Timestamps palabra por palabra:**
   ```powershell
   node scripts/pregenerate_natural_audios.js --tts projects/<slug>/script.tts --voice es-419-advisor-3 --bucket nuevas-auto --fps 24 --sync
   & "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" scripts/transcribe_word_timestamps.py projects/<slug>/timeline.json
   node scripts/sync_beats_from_whisper.js --project <slug>
   ```
4. **Programar escenas HyperFrames modulares** (`compositions/scene_01.html ... scene_NN.html`) con revelación progresiva por palabra y **1 solo foco visual a la vez**.
5. **Validación y Preview obligatorio** (`npx.cmd hyperframes check projects/<slug>` + inspección visual del usuario).
6. **Render Final `.mp4`** únicamente tras aprobación explícita del usuario.
