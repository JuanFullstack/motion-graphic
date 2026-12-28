# Unidad 1 — Fundamentos de SBD, Modelo E-R, Relacional y Normalización (Nivel Examen Libre)

> **Estándar v3.0 (Examen Libre · Cero Resúmenes):** Esta guía desarrolla el 100 % de la Unidad 1 sin saltear conceptos ni dar nada por sabido. Cada definición viene acompañada de ejemplos concretos variados (caso válido típico, caso límite/borde, caso negativo/error, caso `NULL` y contraejemplo) para cubrir tanto la **Teoría Completa (Video 1A)** como la **Práctica de Modelado y SQL (Video 1B)**.

---

## 1. Fundamentos y Teoría Completa (Nivel Examen Libre)

### 1.1. Base de Datos, SGBD, SBD y los 3 Niveles de Diseño

**Qué problema viene a resolver un SBD:** Antes de las bases de datos modernas, cada sector de una organización guardaba sus datos en archivos planos independientes (por ejemplo, `turnos.xlsx` en recepción, `farmacia.xlsx` en depósito y `facturas.xlsx` en caja). Cuando un paciente cambiaba su domicilio o su obra social, recepción actualizaba su planilla pero farmacia y caja quedaban con el dato viejo: eso se llama **redundancia no controlada e inconsistencia**.

**Diferencia exacta entre los 3 conceptos base:** Una **Base de Datos (BD)** es una colección de datos integrados y relacionados, almacenados en **soporte secundario no volátil** (disco duro o SSD, para sobrevivir a cortes de luz) con **redundancia controlada** (solo se repite lo mínimo indispensable, como una clave foránea). El **SGBD (Sistema Gestor de Bases de Datos)** —como `PostgreSQL`— es el software que permite definir, crear, consultar, proteger y mantener esa base de datos. Finalmente, el **SBD (Sistema de Bases de Datos)** es el ecosistema completo formado por la unión de **SGBD + Datos + Usuarios + Aplicaciones**.

**Ejemplos contrastados para no confundir términos:**
1. **Caso típico de BD bien diseñada:** Una única tabla `persona` en el hospital consultada por turnos, farmacia y facturación; al corregir un teléfono, el cambio se refleja instantáneamente en las tres áreas.
2. **Caso límite de volatilidad:** Una estructura de datos cargada solo en memoria RAM de un programa Python **no** es una base de datos persistente; si se corta la energía, desaparece por completo.
3. **Contraejemplo de redundancia necesaria vs innecesaria:** Repetir `id_persona` como clave foránea en `internacion` es **redundancia controlada** (indispensable para vincular filas); repetir `apellido`, `nombre` y `domicilio` dentro de cada fila de `internacion` es **redundancia nociva** porque genera anomalías de actualización.

**Las 4 ventajas del enfoque de bases de datos (demostradas con casos reales):**
1. **Naturaleza autodescriptiva:** La base de datos guarda no solo los datos, sino también su propia descripción (**metadatos** en el catálogo del sistema, como `information_schema.columns`). Así el SGBD sabe que `persona.dni` es `VARCHAR(8)` sin depender de un documento externo.
2. **Abstracción e independencia de datos:** Separa los programas de cómo se guardan los bytes en disco. **Independencia física** significa que podés crear un índice `B-Tree` o mover la base a un SSD nuevo sin cambiar ni una línea del `SELECT` de la aplicación. **Independencia lógica** significa que podés agregar una columna `email` a `persona` sin que se rompa una vista vieja de enfermería que solo lee `(apellido, nombre, dni)`.
3. **Datos compartidos multiusuario:** Cientos de usuarios consultan y modifican las mismas tablas al mismo tiempo sin pisarse gracias al control de concurrencia (`MVCC`).
4. **Múltiples vistas:** Sobre las mismas tablas físicas, recepción ve turnos y teléfonos, RRHH ve sueldos y cargos, y el médico ve diagnósticos e internaciones.

**Los 3 niveles de diseño (de la realidad humana al disco):**
1. **Diseño Conceptual:** Describe **qué** información existe y cómo se relaciona, totalmente independiente del motor (se plasma en el **Modelo Entidad-Relación de Peter Chen**).
2. **Diseño Lógico:** Traduce el esquema conceptual a un modelo implementable por un tipo de SGBD (en esta materia, el **Modelo Relacional** de tablas, claves primarias y claves foráneas).
3. **Diseño Físico:** Define cómo se almacena realmente en disco (páginas de 8 KB, tablas Heap, índices `B-Tree`/`GIN`/`BRIN`, particiones y espacio de tablas).

---

### 1.2. Modelo Entidad-Relación (E-R) y E-R Extendido (EER)

**Componentes del E-R clásico:** Una **entidad** es un objeto distinguible del mundo real (`PACIENTE`, `MEDICO`, `HABITACION`), una **relación** es el vínculo semántico entre entidades (`ATIENDE`, `SE_INTERNA_EN`) y los **atributos** describen sus propiedades dentro de un **dominio** (conjunto de valores legales).

**Variedad completa de atributos (6 casos distintos):**
1. **Atributo simple (atómico):** `dni = '30123456'` (no tiene sentido partirlo en subcampos).
2. **Atributo compuesto:** `domicilio = (calle, numero, piso, ciudad)` (puede descomponerse en partes individuales).
3. **Atributo multivaluado:** `telefonos = {'381-4111111', '381-5222222'}` (una entidad puede tener cero, uno o múltiples valores simultáneos).
4. **Atributo derivado (calculado):** `edad` a partir de `fecha_nacimiento`, o `subtotal` a partir de `cantidad * precio`. **Por qué conviene distinguirlo:** guardar `edad` fija provoca que quede desactualizada cada cumpleaños.
5. **Atributo opcional (acepta `NULL`):** `fecha_baja` en un empleado activo (está en `NULL` porque todavía trabaja, distinto de `fecha_ingreso` que es obligatorio).
6. **Atributo identificador (clave):** `dni` o `matricula` (distingue de manera unívoca a cada instancia).

**Entidades fuertes vs Entidades débiles y Relaciones especiales:** Una **entidad fuerte** tiene existencia propia e identificador propio (`EMPLEADO` con `id_empleado`). Una **entidad débil** depende en su existencia e identificación de una entidad propietaria: por ejemplo, `FAMILIAR_A_CARGO` no tiene sentido si se borra su `EMPLEADO` y se identifica combinando la clave del padre más un discriminador parcial `(id_empleado, nombre_familiar)`. Además, las relaciones pueden ser **binarias** (entre 2 entidades), **ternarias** (entre 3 entidades a la vez, ej. `MEDICO` receta `MEDICAMENTO` a `PACIENTE`) o **unarias/recursivas** (una entidad consigo misma: `EMPLEADO` supervisa a `EMPLEADO`, donde el director general tiene supervisor `NULL`).

**Cardinalidades y Participación (con contraejemplos):**
- **`1:1`:** Cada `EMPLEADO` dirige a lo sumo un `DEPARTAMENTO` y cada `DEPARTAMENTO` tiene un único director.
- **`1:N`:** Una `ESPECIALIDAD` agrupa muchos `MEDICOS`, pero cada `MEDICO` tiene una especialidad principal.
- **`N:M`:** Un `PACIENTE` puede tomar muchos `MEDICAMENTOS` y cada `MEDICAMENTO` puede ser recetado a muchos `PACIENTES`.
- **Participación total vs parcial:** Si **todo** empleado debe pertenecer obligatoriamente a un sector, la participación es **total** (`NOT NULL` en la tabla); si un empleado puede no dirigir ningún sector, su participación en `DIRIGE` es **parcial** (permite `NULL`).

**E-R Extendido (Generalización, Especialización, Agregación y Ciclos):**
- **Especialización (de arriba hacia abajo):** Partir de `PERSONA` y definir subgrupos específicos (`PACIENTE`, `EMPLEADO`).
- **Generalización (de abajo hacia arriba):** Descubrir atributos comunes en `MEDICO` y `ENFERMERO` y abstraer una superclase `EMPLEADO`.
- **Restricciones de jerarquía (4 combinaciones reales):**
  1. **Disjunta y Total:** Una `FACTURA` es obligatoriamente `CONTADO` o `CREDITO` (no puede ser ambas ni quedar sin clasificar).
  2. **Solapada y Parcial:** Una `PERSONA` puede ser simultáneamente `PACIENTE` y `EMPLEADO` (un médico que se atiende en el propio hospital), o no ser ninguno de los dos (un proveedor externo).
  3. **Disjunta y Parcial:** Un `EQUIPO` puede ser `IMAGENES` o `LABORATORIO` (no ambos), pero también existen equipos genéricos que no pertenecen a ninguno.
  4. **Solapada y Total:** Todo `MIEMBRO` del campus es al menos `DOCENTE` o `ALUMNO`, y puede ser ambos a la vez (ayudante estudiantil).
- **Agregación:** Convertir una relación completa en una entidad abstracta para poder relacionarla con otra entidad (por ejemplo, la relación `MEDICO — ATIENDE — PACIENTE` necesita registrar qué `EQUIPO` se utilizó durante esa atención específica).
- **Control de ciclos (redundante vs NO redundante):** Un ciclo `EMPLEADO → DEPTO → SUCURSAL` junto con `EMPLEADO → SUCURSAL` es **redundante** si el empleado siempre trabaja en la sucursal de su departamento (debe eliminarse el atajo directo porque si se muda el departamento quedaría contradictorio). En cambio, el ciclo `MEDICO → ATIENDE_GUARDIA → PACIENTE` y `MEDICO → ES_CABECERA → PACIENTE` **NO es redundante** porque representan hechos reales distintos (te puede atender de guardia un médico distinto a tu médico de cabecera).

---

### 1.3. Modelo Relacional, Claves, Restricciones e Integridad Referencial

**Vocabulario formal de Codd:** Una **Relación** es una tabla; una **Tupla** es una fila (sin orden inherente); un **Atributo** es una columna; el **Dominio** es el conjunto de valores legales; el **Grado** es la cantidad de columnas y la **Cardinalidad** es la cantidad de filas en un instante dado.

**Diferencia exacta entre los 5 tipos de claves (ejemplificados sobre `persona`):**
1. **Superclave:** Cualquier conjunto de columnas que identifique unívocamente una fila, aunque le sobren columnas (`{id_persona, dni, apellido}`).
2. **Clave Candidata:** Superclave **mínima** (si le quitás una columna deja de identificar): `{id_persona}` y `{dni}`.
3. **Clave Primaria (`PK`):** La clave candidata elegida oficialmente como identificador principal (`id_persona`). Puede ser **simple** (`id_persona`) o **compuesta** (`detalle_factura(id_factura, nro_linea)`).
4. **Clave Alternativa:** Cualquier clave candidata no elegida como `PK`, implementada con `UNIQUE NOT NULL` (`dni`).
5. **Clave Ajena (`FK`):** Columna que referencia a una `PK` (o `UNIQUE`) de otra tabla para garantizar consistencia (`empleado.id_cargo → cargo.id_cargo`). *Caso válido `NULL`:* si la FK es opcional (ej. `empleado.id_jefe`), puede valer `NULL`. **Caso error:** insertar `id_cargo = 9999` inexistente dispara **`violates foreign key constraint`**.

**Restricciones de Integridad (Inherentes, Semánticas y de Negocio):**
- **Integridad de Entidad (inherente):** Ningún atributo que forme parte de la `PK` puede ser `NULL` (en una `PK` compuesta `(a, b)`, falla tanto `(NULL, 1)` como `(1, NULL)`).
- **Integridad Referencial (semántica) — Las 4 acciones ante `ON DELETE` / `ON UPDATE` sobre `habitacion(90)` con internaciones históricas:**
  1. **`NO ACTION` / `RESTRICT` (por defecto):** Impide ejecutar `DELETE FROM habitacion WHERE id = 90` mientras exista al menos una internación que apunte a `90`.
  2. **`CASCADE`:** Borra la habitación `90` y **borra automáticamente todas las internaciones asociadas** (catastrófico si debés conservar historial clínico).
  3. **`SET NULL`:** Borra la habitación `90` y coloca `id_habitacion = NULL` en sus internaciones (conserva el historial, pero **falla** si `internacion.id_habitacion` tiene `NOT NULL`).
  4. **`SET DEFAULT`:** Reasigna las internaciones a una habitación genérica por defecto (ej. `0`, la cual debe existir previamente en `habitacion`).
- **Reglas de Negocio:** Restricciones propias de la institución (`CHECK (sueldo > 0)`, `fecha_alta >= fecha_ingreso`, o triggers complejos).

---

### 1.4. Transformación E-R → Relacional (Algoritmo de los 7 Pasos + 3 Formas de Jerarquías)

1. **Entidades fuertes:** Cada entidad se vuelve una tabla con sus atributos simples. Los atributos **compuestos** se aplanan en columnas separadas (`calle`, `numero`, `ciudad`), los **derivados** se omiten.
2. **Entidades débiles:** Tabla nueva que incluye sus atributos más la `PK` de la entidad fuerte como parte de su `PK` compuesta y como `FK` (`ON DELETE CASCADE`).
3. **Relación `1:1`:** Migrar la `PK` de un lado como `FK UNIQUE` hacia el lado de **participación total** (evita `NULL`s innecesarios). Si ambas son totales, pueden fusionarse en una sola tabla.
4. **Relación `1:N`:** La `PK` del lado `1` migra como `FK` hacia el lado `N`. **Contraejemplo fatal:** poner la FK del lado `1` obliga a repetir la fila del padre o meter listas separadas por comas, violando `1NF`.
5. **Relación `N:M`:** Siempre genera una **tabla intermedia nueva** cuya `PK` compuesta son las dos `FK`s (más fecha/hora si un paciente puede repetir el mismo medicamento en distintas fechas) junto con los atributos propios de la relación (`dosis`, `observacion`).
6. **Atributos multivaluados:** Genera una tabla separada `(PK_entidad, valor)` con `PK` compuesta (ej. `persona_telefono(id_persona, telefono)`).
7. **Relaciones n-arias (`>= 3`):** Tabla intermedia con las `n` claves foráneas (ej. `prescripcion(id_medico, id_paciente, id_medicamento, fecha, dosis)`).

**Las 3 formas de transformar Jerarquías (con pros, contras y cuándo elegir cada una):**
1. **Una tabla por jerarquía (tabla única superclase):** Mete todos los atributos de padre e hijos en `persona` más una columna discriminadora `tipo`. **Falla cuando:** hay muchas subclases con atributos distintos (se llena de `NULL`s y perdés `NOT NULL` en los campos propios de cada hijo).
2. **Una tabla por cada subclase (sin tabla padre):** Crea `paciente` y `empleado` repitiendo `dni`, `apellido`, `nombre`. **Falla cuando:** la jerarquía es **solapada** (un médico que además es paciente duplica su DNI y domicilio en dos tablas) o **parcial** (no tenés dónde guardar personas que no son ni paciente ni empleado).
3. **Tabla padre + tablas hijas vinculadas por `PK/FK` (la más general y usada en `hospital`):** `persona(id_persona, dni, ...)` + `empleado(id_empleado PK/FK → persona, sueldo, ...)` + `paciente(id_paciente PK/FK → persona, obra_social, ...)`. Soporta jerarquías solapadas, parciales, totales y disjuntas sin duplicar datos, a cambio de hacer `JOIN` al consultar.

---

### 1.5. Componente Dinámica: Álgebra Relacional, Cálculo Relacional y SQL

**Álgebra Relacional (procedural: dice CÓMO obtener el resultado) — Los 6 operadores clave:**
1. **Selección (`sigma`):** Filtra filas (`sigma_{sueldo > 2000000}(empleado)` ↔ `WHERE`).
2. **Proyección (`pi`):** Elige columnas y en teoría relacional elimina filas duplicadas (`pi_{id_cargo}(empleado)` ↔ `SELECT DISTINCT`).
3. **Producto Cartesiano (`x`) vs Reunión (`Join`):** `persona x empleado` combina cada una de las `114.086` personas con cada uno de los `500` empleados (`57 millones` de filas sin sentido); el **Theta-Join / Natural Join** filtra exactamente las tuplas que coinciden en la clave (`p.id_persona = e.id_empleado`).
4. **Unión (`U`), Intersección y Diferencia (`-`):** Exigen **compatibilidad de unión** (exactamente la misma cantidad de columnas y dominios compatibles posición por posición). **Ejemplo que falla:** unir `(id_persona, apellido)` con `(id_cargo, cargo, sueldo)` da error por distinta cantidad de columnas.
5. **División (`÷`):** Responde consultas del tipo **"para TODOS"**: por ejemplo, pacientes que realizaron **todos** los estudios del chequeo anual.

**Cálculo Relacional (declarativo: dice QUÉ quiero sin especificar el recorrido):** Puede ser **de Tuplas** (variables representan filas completas) o **de Dominios** (variables representan valores de columnas). De esta idea declarativa nace **SQL**, dividido en **LDD** (`CREATE`, `ALTER`, `DROP`), **LMD** (`SELECT`, `INSERT`, `UPDATE`, `DELETE`), **LDV** (`CREATE VIEW`), **DCL** (`GRANT`, `REVOKE`) y **TCL** (`BEGIN`, `COMMIT`, `ROLLBACK`, `SAVEPOINT`).

---

### 1.6. Normalización, Anomalías y Dependencias Funcionales (0NF hasta BCNF + 4NF/5NF)

**Las 3 Anomalías demostradas sobre la tabla cruda `turnos_malos(id_turno, dni_pac, nom_pac, mat_med, nom_med, esp_med)`:**
1. **Anomalía de Inserción:** Si contratás un médico nuevo que todavía no atendió ningún turno, **no podés registrarlo** porque `id_turno` es `PK` y no puede ser `NULL`.
2. **Anomalía de Modificación:** Si el Dr. Gómez corrige su especialidad y tiene `800` turnos registrados, debés actualizar `800` filas; si falla en la fila `400`, el mismo médico aparece con dos especialidades contradictorias.
3. **Anomalía de Eliminación:** Si el paciente Pérez cancela su único turno y hacés `DELETE`, **borrás para siempre** el `dni_pac` y `nom_pac` de Pérez del sistema.

**Dependencia Funcional (`X → Y`):** Significa que para cada valor de `X` existe **un único** valor posible de `Y`. **Ejemplo verdadero:** `id_persona → dni, apellido, nombre`. **Contraejemplo falso:** `apellido → dni` es FALSO porque dos personas con apellido `'GOMEZ'` tienen distinto DNI.

**Escala completa de Formas Normales (con ejemplo que cumple la anterior pero VIOLA la siguiente):**
1. **Primera Forma Normal (`1NF` — Dominios Atómicos):** Prohibidas celdas con múltiples valores (`'381-111, 381-222'`) y grupos repetitivos (`tel1, tel2, tel3`). Se resuelve moviendo los teléfonos a una tabla hija `persona_telefono(id_persona, telefono)`.
2. **Segunda Forma Normal (`2NF` — Sin Dependencias Parciales):** Está en `1NF` y ningún atributo no-primo depende solo de **una parte** de la `PK` compuesta.
   - *Caso que viola `2NF`:* `detalle_compra(id_compra, id_medicamento, nombre_med, cantidad)` donde `PK = (id_compra, id_medicamento)`, pero `nombre_med` depende solo de `id_medicamento` (dependencia parcial) → separar `medicamento(id_medicamento, nombre_med)`.
   - **Regla de oro (contraejemplo frecuente en Examen Libre):** Si una tabla está en `1NF` y su `PK` es **simple (una sola columna)**, **automáticamente ya está en `2NF`** porque es imposible depender de una parte de una clave de 1 columna.
3. **Tercera Forma Normal (`3NF` — Sin Dependencias Transitivas):** Está en `2NF` y ningún atributo no-primo depende de otro atributo no-primo (`PK → A → B`).
   - *Caso que viola `3NF`:* `empleado(id_empleado, sueldo, id_cargo, nombre_cargo)` → `id_empleado → id_cargo → nombre_cargo` (transitiva) → separar `cargo(id_cargo, nombre_cargo)`.
4. **Forma Normal de Boyce-Codd (`BCNF` — Todo determinante debe ser superclave):** Más estricta que `3NF`.
   - *Caso famoso que CUMPLE `3NF` pero VIOLA `BCNF`:* `cursado(alumno, materia, profesor)` con reglas: (a) cada `(alumno, materia)` tiene un solo `profesor`; (b) cada `profesor` dicta una sola `materia` (`profesor → materia`). Está en `3NF` porque `materia` es parte de la clave candidata `(alumno, materia)`, pero **viola `BCNF`** porque el determinante `profesor` no es superclave (un profesor tiene muchos alumnos). Se descompone en `(alumno, profesor)` y `(profesor, materia)`.
5. **Cuarta y Quinta Forma Normal (`4NF` / `5NF`) y Desnormalización Controlada:** `4NF` elimina dependencias multivaluadas independientes (ej. un médico habla varios idiomas y atiende en varias clínicas de forma independiente — mezclarlos en una sola tabla genera el producto cartesiano `idiomas x clínicas`). `5NF` trata descomposición sin pérdida por dependencias de reunión. Finalmente, la **desnormalización controlada** consiste en volver a guardar un dato calculado (ej. `factura.total`) solo cuando el rendimiento de lectura lo justifica y blindando su coherencia con triggers o transacciones.

---

## 2. Criterio Reutilizable y Casos Tipo de Examen (Unidad 1)

| Escenario de examen | Cómo razonarlo sin fallar | Error típico a evitar |
| :--- | :--- | :--- |
| **"Eliminar habitación 90 que tiene internaciones"** | Verificar FKs entrantes; decidir si corresponde `RESTRICT` (no borrar historial), reasignar/desvincular (`SET NULL`), o borrado controlado de hijas antes del padre según regla de negocio. | Aplicar `ON DELETE CASCADE` a ciegas y destruir historial clínico auditable. |
| **"Detectar anomalías y normalizar tabla Inventario"** | Listar dependencias funcionales reales (`X → Y`), marcar dependencias parciales (`2NF`) y transitivas (`3NF`), descomponer preservando unión sin pérdida. | Partir tablas arbitrariamente perdiendo la `FK` de conexión. |
| **"Filtrar grupos por cantidad (`> 5` registros)"** | `WHERE` filtra **filas individuales antes de agrupar**; **`HAVING`** filtra **grupos después de `GROUP BY`**. | Escribir `WHERE COUNT(*) > 5` (lanza `ERROR: aggregate functions are not allowed in WHERE`). |
| **"Listar todos los pacientes tengan o no consultas"** | Usar **`LEFT JOIN`** (los pacientes sin consulta aparecen con columnas de `consulta` en `NULL`), nunca `INNER JOIN` (que los descarta silenciosamente). | Usar `INNER JOIN` y perder a los pacientes sin consultas. |

---

## 3. Ficha de Producción para `MOTION GRAPHY`

| Campo | Valor |
| :--- | :--- |
| **Video 1A (Teoría Completa)** | `bd2_u1_a_teoria_fundamentos_er_normalizacion` (`1280×720` @ `24 fps` · Voz `es-419-advisor-3` · `nuevas-auto`) |
| **Video 1B (Práctica + SQL)** | `bd2_u1_b_practica_modelado_sql_examen` (`1280×720` @ `24 fps` · Voz `es-419-advisor-3` · `nuevas-auto`) |
| **Plan detallado** | `D:\1\MOTION GRAPHY\Recursos provisorios\BD2\planes\PLAN_U1_FUNDAMENTOS_ER_RELACIONAL_NORMALIZACION.md` |
