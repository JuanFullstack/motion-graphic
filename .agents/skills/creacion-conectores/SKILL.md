---
name: creacion-conectores
description: Guía lógica, ordenada y directa al grano para conectar temas, subtemas y zonas de una infografía con contexto obligatorio (cero conocimientos previos asumidos, cero premisas fantasma, rescate de términos huérfanos, analogías breves, prosa conectada con conectores causales, trazabilidad cromática matemática y anclaje previo a tablas/diagramas). Adaptada de CONSULTOR para Motion Graphy Studio.
---

# Habilidad: Creación de Conectores y Contexto Directo (Motion Graphy Studio)

> Clonada y adaptada desde `D:\1\CONSULTOR\.agent\habilidades\01_Creacion_Contenido\creacion_conectores.md` para garantizar que **toda explicación en guiones `.tts`, infografías y escenas HyperFrames tenga contexto sólido, hilo conductor lógico y cero datos sueltos**.

Desarrolla el contenido como una **guía lógica, progresiva, ordenada y directa al grano**, asumiendo estrictamente que la persona **no tiene conocimientos previos**, pero **evitando textos largos y rodeos** mediante micro-inyección de contexto directo.

---

## 1. Principios Fundamentales (La Información SIEMPRE Debe Tener Contexto)

1. **Articulación concisa al abrir cada bloque o infografía:**
   * Todo bloque principal o infografía nueva debe arrancar con **3 a 4 ideas breves de contexto** antes de entrar al detalle:
     * **Puente de origen:** Conecta en 1 línea con lo visto previamente (o con el panorama general de la imagen).
     * **Problema central del bloque:** Explica qué necesidad física, tecnológica, matemática o de diseño motiva este tema.
     * **Ruta de abordaje / Cómo leer la imagen:** Anticipa en 1 línea qué se ve en pantalla y en qué orden lógico vamos a recorrer sus partes.

2. **Contexto Directo y Cero Premisas Fantasma:**
   * **Directo al grano:** cada idea en **1 a 2 líneas / cláusulas de alto impacto**, sin rodeos ni prosa novelesca.
   * **Rescate de términos huérfanos en 1 línea:** al mencionar una sigla o término técnico por primera vez, definirlo inmediatamente en la misma línea (`Término (significado): qué es en 5-7 palabras + para qué sirve aquí`).
   * **Encuadre de contrapartes:** si se introduce una categoría (ej. *método explícito*, *ruteo interno*, *índice agrupado*), aclarar brevemente cuál es su opuesto (*implícito*, *externo*, *no agrupado*) y por qué empezamos por esta rama.
   * **Cero Premisas Fantasma:** jamás justificar o citar un concepto, fórmula o flecha que no se haya explicado antes. Respetar siempre la cadena:
     `Contexto / Definición Base → Analogía o Ejemplo concreto → Duda / Obstáculo → Solución`.

3. **Analogías cotidianas breves y funcionales:**
   * Todo concepto abstracto debe apoyarse en una analogía simple del mundo real (una taza de café enfriándose, el conserje de un edificio, una autopista, un archivador), breve y funcional, sin desviarse del tema.

4. **Cero introducciones meta:**
   * Prohibido iniciar con `"Hola"`, `"Bienvenidos"`, `"En este video analizaremos..."` o `"Aplicando la metodología..."`. Arrancar directo con el problema o con lo que muestra la imagen en pantalla.

---

## 2. Orden Estructural, Jerarquía y Límite de Ítems

1. **Jerarquía estricta de temas y subtemas (`##` → `###` → `####` → `#####`):**
   * **`##` (Bloque Principal):** Gran eje temático o infografía principal.
   * **`###` (Subtema Troncal / Escena `.tts`):** Tema específico con pregunta orientativa o título natural al oído.
   * **`####` (Categoría / Caso / Módulo de la Infografía):** Divide el tema en partes manejables (ej. Bloque 1, Bloque 2...).
   * **`#####` (Sub-etapa Operativa):** Pasos matemáticos o micro-escenarios puntuales.
2. **Límite estricto de 5 a 6 ítems por bloque:** jamás volcar listas interminables de 8–15 puntos sueltos; agrupar siempre en sub-bloques temáticos claros.
3. **Prosa conectada (prohibidos los bullets por defecto en explicaciones):**
   * Toda explicación conceptual, deducción o recorrido de una infografía debe fluir en **párrafos / cláusulas conectadas con conectores causales**:
     * **El punto de partida / Qué vemos aquí:** Presenta la situación base o el panorama de la imagen y señala el conflicto (`"Sin embargo..."`).
     * **Por eso, la idea clave es:** Plantea la estrategia conceptual que destraba ese conflicto.
     * **Para lograrlo, usamos / miramos:** Introduce las variables, herramientas o la zona marcada de la infografía.
     * **Así, logramos / resolvemos:** Cierra con el logro práctico y tiende el puente hacia el siguiente módulo.

---

## 3. Criterio Matemático y Trazabilidad Cromática (Integrado con `math-explainer`)

Siempre que se muestre un cálculo, un despeje o una fórmula en pantalla:
1. **Fórmula simbólica genérica ANTES del reemplazo numérico:** mostrar primero la ley general antes de sustituir números.
2. **Transición causal entre pasos:** explicar *por qué* se hace cada transformación antes de mostrar la línea siguiente.
3. **Trazabilidad cromática estándar de variables (en `katex` / SVG / infografías):**
   * **Azul (`#2563eb`):** Datos de entrada explícitos o estado actual conocido.
   * **Celeste (`#0ea5e9`):** Parámetros de control, cotas o paso (`h`, umbral, tamaño de bloque).
   * **Rojo (`#dc2626`):** Variable en cálculo activo o que experimenta una mutación.
   * **Verde (`#16a34a`):** Resultado estabilizado del paso.

---

## 4. Anclaje Obligatorio de Tablas, Diagramas e Infografías

Antes de leer datos de una tabla, un gráfico o una **infografía compleja de Google Flow**, dar siempre **2 anclajes breves**:
1. **Qué muestra / Objetivo visual:** qué elementos contrasta o representa la imagen en conjunto y qué problema resuelve.
2. **Cómo leerla y en qué orden:** señalar qué parte miraremos primero y qué indicador/columna/flecha define la conclusión.

---

## 5. Cierre Práctico: Contexto Real y Problemas No Obvios

Al cerrar un bloque técnico importante (Redes, Bases de Datos, Sistemas, Matemática aplicada), conectar con la práctica real en **máximo 4 ideas directas**:
1. **¿En qué caso real se usa esto?** Situación concreta de trabajo o examen.
2. **El escenario de fallo o dilema:** qué síntoma o bloqueo aparece en la práctica.
3. **La trampa o error común:** qué suposición ingenua comete quien no domina el concepto.
4. **Resolución con el concepto:** cómo esta herramienta destraba el problema al instante.

---

## 6. Alcance Obligatorio en Motion Graphy Studio

1. **OBLIGATORIA EN TODA NARRACIÓN (sin excepción):** **Cualquier guion `.tts`** (con o sin infografías: clases, matemáticas, redes, bases de datos, explicativos, showcases) **debe aplicar esta habilidad** junto con `narracion_tts`. Jamás soltar datos, pasos o términos sin contexto previo, sin rescate de términos huérfanos ni sin conectores causales entre ideas y escenas.
2. **Flujo obligatorio cuando se crea una imagen o infografía:**
   - **PRIMERO la imagen → SEGUNDO analizar la imagen real → TERCERO redactar el `.tts` con contexto y conectores → CUARTO sintetizar audio, extraer timestamps y animar el resto.**
   - Antes de entrar al detalle de un bloque, explicar en contexto **qué se ve en la imagen completa** para ubicar al espectador.
   - **Si la imagen es muy completa con muchas partes:** definir primero un **Mapa de Zonas y Estrategia de Marcado Progresivo** (bloque por bloque) para ir marcando en pantalla exactamente la parte que se va hablando, uniendo cada transición con un conector lógico claro.
3. **Lectura literal y explicada de capturas reales (prohibido resumir en genérico):** cuando una escena o infografía muestra una **captura real de consola, reporte o diálogo** (`gpresult /r`, `ipconfig`, `EXPLAIN`, `dsa.msc`, mensajes de error), **NO hablar de forma genérica** sobre lo que representa. Leer e interpretar explícitamente los valores, rutas, flags o líneas reales visibles (`"Donde dice 'Estación de trabajo miembro' significa que...", "Luego vemos la ruta LDAP completa... lo que demuestra que..."`) explicando **qué dice y por qué aparece**.
