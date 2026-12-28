# Plan Detallado — Unidad 1: Fundamentos de BD, Modelo E-R, Relacional y Normalización (Nivel Examen Libre)

> **Por qué es crítica en Examen Libre:** En los parciales regulares la Unidad 1 suele darse por sabida como base, pero en **Examen Libre** el tribunal evalúa definiciones formales, pasaje E-R a tablas (incluyendo jerarquías y relaciones N:M / 1:1 / débiles), integridad referencial (`NO ACTION` vs `CASCADE` vs `SET NULL`), Álgebra/Cálculo Relacional y Normalización (`1NF`, `2NF`, `3NF`, `BCNF`).

---

## PARTE A — VIDEO 1A: TEORÍA COMPLETA (Nivel Examen Libre · Sin Saltar Nada)

**Slug sugerido:** `bd2_u1_a_teoria_fundamentos_er_normalizacion`  
**Duración estimada:** `20–26 min` (modular en `11` escenas independientes)  
**Motor visual:** HyperFrames (`SVG`/`GSAP` para diagramas E-R, pasaje de tablas y flechas de dependencias funcionales + `shiki` para SQL + matrices comparativas progresivas).

### Bloque 1 — Paradigma de Datos y Arquitectura de un SBD
- **Escena 1.1 — Qué es una Base de Datos, un SGBD y un SBD (desde cero):**
  - Diferencia exacta entre **Dato**, **Información**, **Base de Datos** (soporte secundario no volátil + redundancia controlada), **SGBD/DBMS** (software que implanta, mantiene y protege) y **SBD** (SGBD + Datos + Usuarios + Aplicaciones).
  - **Variedad de ejemplos obligatorios:**
    1. **Caso típico:** Hospital con tabla `persona` única compartida por turnos, farmacia y facturación (redundancia controlada).
    2. **Contraejemplo (Sistema de archivos tradicional):** 3 archivos Excel separados (`pacientes_turnos.xlsx`, `pacientes_farmacia.xlsx`, `pacientes_caja.xlsx`) donde un cambio de domicilio queda inconsistente en 2 archivos.
    3. **Caso límite (Volatilidad):** Datos en memoria RAM sin soporte secundario vs persistencia en disco (qué pasa ante un corte de luz).
- **Escena 1.2 — Las 4 Ventajas del Enfoque de BD y los 3 Niveles de Diseño:**
  - **Naturaleza autodescriptiva** (catálogo de metadatos: `information_schema`), **Abstracción e independencia de datos** (independencia lógica vs independencia física), **Datos compartidos concurrentes** y **Múltiples vistas**.
  - Los **3 niveles de diseño**: **Conceptual** (E-R de Peter Chen, independiente del motor) → **Lógico** (Modelo Relacional, tablas y claves) → **Físico** (archivos, páginas de 8 KB, índices en el SGBD).
  - **Variedad de ejemplos obligatorios:**
    1. **Independencia física:** Crear un índice B-Tree o mover la tabla de disco **sin cambiar una sola línea** del `SELECT` de la aplicación.
    2. **Independencia lógica:** Agregar una columna nueva `email` a `persona` sin romper una vista de enfermería que solo lee `(apellido, nombre, dni)`.
    3. **Múltiples vistas sobre los mismos datos:** Recepción ve teléfono y obra social; RRHH ve sueldo y legajo; Médico ve historia clínica — todos sobre la misma BD sin duplicar tablas.

### Bloque 2 — Modelo Entidad-Relación (E-R) y E-R Extendido (EER)
- **Escena 1.3 — Entidades, Atributos y Relaciones (con TODOS los tipos de atributos):**
  - Entidad fuerte vs **Entidad débil** (dependencia de existencia e identificación), Relaciones (grado: unaria/recursiva, binaria, ternaria), **Dominios**, **Identificadores** y **Cardinalidades** (`1:1`, `1:N`, `N:M`) + **Participación** (total obligatoria vs parcial opcional).
  - **Todos los tipos de atributos** con ejemplo real cada uno:
    1. **Simple/Atómico:** `dni = '30123456'` (no se subdivide).
    2. **Compuesto:** `domicilio = (calle, numero, piso, ciudad)`.
    3. **Multivaluado:** `telefonos = {'381-4111111', '381-5222222'}` (una persona tiene 0, 1 o varios).
    4. **Derivado/Calculado:** `edad` calculada a partir de `fecha_nac` (no conviene guardarla fija porque vence cada año).
    5. **Opcional (`NULL`):** `fecha_baja` en un empleado activo vs `fecha_ingreso` obligatorio.
    6. **Caso especial (Relación recursiva):** `empleado` → `supervisa` → `empleado` (un jefe supervisa N empleados; el director general tiene `id_jefe = NULL`).
    7. **Entidad débil:** `familiar_a_cargo` que no existe sin su `empleado` y se identifica por `(id_empleado, nombre_familiar)`.
- **Escena 1.4 — E-R Extendido (Generalización, Especialización, Agregación y Ciclos Redundantes):**
  - **Generalización** (bottom-up: unir `MEDICO` + `ENFERMERO` en `EMPLEADO`) vs **Especialización** (top-down: dividir `PERSONA` en `PACIENTE` y `EMPLEADO`).
  - Restricciones de jerarquía: **Disyunción** (disjunta `d` vs solapada `o`) y **Completitud** (total doble línea vs parcial línea simple).
  - **Agregación:** relación sobre una relación (ej. `MEDICO` atiende `PACIENTE` y esa relación `ATENCION` requiere un `EQUIPO`).
  - **Control de redundancias y ciclos:** cuándo un ciclo en el E-R es redundante (se puede deducir por otro camino) y cuándo **NO** es redundante porque representa un hecho distinto.
  - **Variedad de ejemplos obligatorios:**
    1. **Disjunta y total:** `FACTURA` es `CONTADO` o `CREDITO` (no puede ser ambas ni ninguna).
    2. **Solapada y parcial:** `PERSONA` puede ser `PACIENTE` y `EMPLEADO` a la vez (un médico que se interna en el hospital) o ninguno de los dos (proveedor).
    3. **Ciclo redundante vs NO redundante:** `EMPLEADO → PERTENECE → DEPARTAMENTO → PERTENECE → SUCURSAL` más `EMPLEADO → TRABAJA_EN → SUCURSAL` (redundante si siempre coincide con su departamento) vs `MEDICO → ATIENDE → PACIENTE` y `MEDICO → ES_MEDICO_CABECERA → PACIENTE` (NO redundante: el médico de guardia puede ser otro distinto al de cabecera).

### Bloque 3 — Modelo Relacional, Integridad y Pasaje E-R → Relacional
- **Escena 1.5 — Modelo Relacional (Codd) y Claves (Superclave, Candidata, Primaria, Alternativa, Ajena):**
  - Relación (tabla), Tupla (fila, sin orden), Atributo (columna), Dominio, Grado (cantidad de columnas) y Cardinalidad (cantidad de filas).
  - **Variedad de ejemplos obligatorios de Claves:**
    1. **Superclave:** `{id_persona, dni, apellido}` (identifica pero tiene atributos de más).
    2. **Claves candidatas:** `{id_persona}` y `{dni}` (mínimas e irreducibles).
    3. **Clave Primaria (`PK`) vs Alternativa (`UNIQUE`):** elegimos `id_persona` como `PK`, y `dni` queda como alternativa `UNIQUE`.
    4. **Clave compuesta:** `detalle_factura(id_factura, nro_linea)` — ni `id_factura` sola ni `nro_linea` sola alcanzan.
    5. **Clave Ajena (`FK`) con caso `NULL` y caso error:** `persona.id_ciudad` apuntando a `ciudad.id_ciudad` (válido si coincide con un `id_ciudad` existente o si es `NULL` cuando es opcional; **falla** si insertás `id_ciudad = 9999` inexistente).
- **Escena 1.6 — Restricciones de Integridad (Inherentes, Semánticas y de Negocio) + Acciones Referenciales:**
  - **Integridad de Entidad:** ningún atributo de la `PK` puede ser `NULL` (ni siquiera parte de una `PK` compuesta).
  - **Integridad Referencial (`ON DELETE` / `ON UPDATE`):** comparación animada de las 4 acciones sobre `habitacion(90)` con `internacion` asociada:
    1. **`NO ACTION` / `RESTRICT`:** rechaza `DELETE FROM habitacion WHERE id = 90` con error de FK.
    2. **`CASCADE`:** borra la habitación 90 y **destruye automáticamente todas las internaciones históricas** (peligroso en auditoría médica).
    3. **`SET NULL`:** borra la habitación 90 y deja `id_habitacion = NULL` en `internacion` (solo funciona si la columna acepta `NULL` — si tiene `NOT NULL`, falla).
    4. **`SET DEFAULT`:** reasigna a una habitación genérica por defecto (ej. `0`).
- **Escena 1.7 — Algoritmo de los 7 Pasos (E-R → Relacional) + Las 3 Formas de Transformar Jerarquías:**
  - Recorrido completo paso a paso con ejemplos reales de cada uno:
    1. Entidades fuertes → tabla con atributos simples (compuestos se aplanan en columnas).
    2. Entidades débiles → tabla propia incluyendo la `PK` de la fuerte como parte de su `PK` y `FK`.
    3. Relación `1:1` → migración de `FK` hacia el lado de participación total (o fusión si ambos son totales).
    4. Relación `1:N` → la `PK` del lado `1` migra como `FK` al lado `N` (mostrar el error clásico de ponerla al revés).
    5. Relación `N:M` → tabla intermedia nueva con ambas `FK`s formando `PK` compuesta + atributos propios de la relación (ej. `fecha`, `dosis`).
    6. Atributos multivaluados → tabla nueva `(PK_entidad, valor)` con `PK` compuesta.
    7. Relaciones n-arias (`>= 3`) → tabla intermedia con las `n` claves foráneas.
  - **Las 3 estrategias para transformar Jerarquías (con pros, contras y ejemplo cada una):**
    1. **Una sola tabla** (superclase con muchos `NULL`s — simple pero desperdicia y pierde `NOT NULL` en hijos).
    2. **Una tabla por cada subclase** (repite columnas del padre — falla si la jerarquía es solapada o parcial).
    3. **Tabla padre + tablas hijas vinculadas por `PK/FK`** (la más limpia y fiel, requiere `JOIN` al consultar).

### Bloque 4 — Componente Dinámica (Álgebra Relacional, Cálculo Relacional y SQL)
- **Escena 1.8 — Álgebra Relacional (Procedural) vs Cálculo Relacional (Declarativo) y SQL:**
  - Operaciones fundamentales del Álgebra Relacional con ejemplo concreto de tabla de entrada y salida en cada una:
    1. **Selección (`sigma`):** filtra filas (`WHERE`).
    2. **Proyección (`pi`):** elige columnas y elimina duplicados (`SELECT DISTINCT`).
    3. **Producto Cartesiano (`x`) vs Join Natural / Theta-Join:** por qué un producto cartesiano sin condición explota (`1000 x 500 = 500.000` filas basura).
    4. **Unión (`U`), Intersección, Diferencia (`-`):** requisito estricto de **compatibilidad de unión** (mismo número de columnas y dominios compatibles — ejemplo que funciona y ejemplo que falla por tipos incompatibles).
    5. **División:** ejemplo clásico ("pacientes que tomaron **todos** los medicamentos del tratamiento X").
  - **Cálculo Relacional** (tuplas vs dominios: especificar **qué** quiero sin decir **cómo** recorrerlo) y puente directo a **SQL** (`LDD` = `CREATE/ALTER/DROP`, `LMD` = `SELECT/INSERT/UPDATE/DELETE`, `LDV` = `CREATE VIEW`, `DCL` = `GRANT/REVOKE`, `TCL` = `BEGIN/COMMIT/ROLLBACK`).

### Bloque 5 — Normalización y Dependencias Funcionales (De 0NF hasta BCNF / Panorama 4NF–6NF)
- **Escena 1.9 — Anomalías de Diseño y Dependencias Funcionales (el motor de la normalización):**
  - **Las 3 Anomalías demostradas sobre una tabla mal diseñada `turnos_crudos(id_turno, dni_pac, nombre_pac, mat_med, nombre_med, especialidad)`:**
    1. **Anomalía de Inserción:** no podés registrar un médico nuevo hasta que atienda a su primer paciente.
    2. **Anomalía de Modificación:** un médico cambia de especialidad y tenés que actualizar 500 filas (si te olvidás una, hay contradicción).
    3. **Anomalía de Eliminación:** al borrar el último turno de un paciente, desaparece el registro del paciente de la BD.
  - **Dependencia Funcional (`X -> Y`):** dependencia plena vs **dependencia parcial** vs **dependencia transitiva**, con verificación positiva y contraejemplo (`nombre -> dni` es FALSO porque dos personas pueden llamarse Juan Pérez).
- **Escena 1.10 — Formas Normales Paso a Paso (1NF, 2NF, 3NF, BCNF + Panorama 4NF–5NF):**
  - Transformación animada de la **misma tabla real** desde desnormalizada hasta `BCNF`, mostrando en cada nivel qué problema resuelve y un **ejemplo que cumple la forma anterior pero viola la siguiente**:
    1. **1NF (Atomicidad):** eliminar celdas con listas `'381-111, 381-222'` y grupos repetitivos `tel1, tel2, tel3`.
    2. **2NF (Sin dependencias parciales):** solo aplica cuando la `PK` es **compuesta** (ej. `(id_factura, id_producto) -> nombre_producto` depende solo de `id_producto`). **Contraejemplo clave:** si la `PK` es simple (1 sola columna) y está en `1NF`, **ya está automáticamente en `2NF`**.
    3. **3NF (Sin dependencias transitivas entre no-primos):** `id_empleado -> id_depto -> nombre_depto` (descomponer `departamento`).
    4. **BCNF (Todo determinante debe ser superclave):** caso famoso donde una tabla está en `3NF` pero **viola `BCNF`** (ej. `(alumno, materia) -> profesor` y `profesor -> materia`, donde `profesor` determina parte de la clave pero no es superclave).
    5. **Panorama 4NF (Dependencias multivaluadas independientes) y 5NF (Dependencias de reunión):** qué son y cuándo aparecen, más **desnormalización controlada** (cuándo sacrificar `3NF` a propósito por rendimiento).

---

## PARTE B — VIDEO 1B: PRÁCTICA, SQL BASE Y CASOS DE EXAMEN DE UNIDAD 1

**Slug sugerido:** `bd2_u1_b_practica_modelado_sql_examen`  
**Duración estimada:** `10–14 min`
- **Escena B.1:** Caso completo de pasaje de un enunciado hospitalario a **E-R → Relacional → Normalización hasta 3NF/BCNF**.
- **Escena B.2:** Resolución razonada de los problemas tipo de `Unidad 1/Examen.md`: eliminación segura de la `habitacion 90` (integridad referencial), análisis de la tabla `Inventario` (anomalías y normalización) y cardinalidad `MEDICO`–`ESPECIALIDAD`.
- **Escena B.3:** Repaso práctico de consultas SQL esenciales (`SELECT/FROM/WHERE`, `INNER` vs `LEFT` vs `RIGHT JOIN` con filas sin pareja en `NULL`, y `GROUP BY` vs `HAVING` — mostrando por qué `WHERE COUNT(*) > 5` da error y debe ir en `HAVING`).
