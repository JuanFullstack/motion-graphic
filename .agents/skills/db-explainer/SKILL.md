---
name: db-explainer
description: Habilidad de producción de videos explicativos de nivel Posgrado en Bases de Datos en HyperFrames. Anima álgebra relacional, árboles B+/Hash, planes de ejecución (EXPLAIN ANALYZE), control de concurrencia (ACID, MVCC, 2PL, deadlocks), grafos y sistemas distribuidos (CAP, Raft, sharding) con KaTeX, ECharts, Shiki, Lucide y Rough.js.
---

# DB Explainer — Videos de Posgrado en Bases de Datos en HyperFrames

Usa esta habilidad junto con `motion-graphics-studio`, `creacion-conectores`, `narracion_tts` y `hyperframes` para producir videos explicativos avanzados sobre **motores de bases de datos, optimización de consultas, concurrencia y arquitecturas distribuidas** con contexto riguroso y conectores causales.

---

## 1. Arsenal Visual para Bases de Datos (Instalado en el Estudio)

| Concepto de Posgrado en BD | Herramienta del estudio | Patrón visual recomendado |
| :--- | :--- | :--- |
| **Árboles B+, B-Tree, LSM-Tree y Planes de Ejecución** | `echarts` (`type: 'tree'`) o SVG jerárquico | Resaltar la ruta raíz → hoja en un *Index Scan*, animar división (*split*) de nodos o comparar *Seq Scan* vs *Hash Join*. |
| **Álgebra Relacional y Cálculo Relacional** | `katex` (`node_modules/katex`) + tablas HTML | Mostrar operadores ($\sigma$, $\pi$, $\bowtie$, $\gamma$) arriba y resaltar en vivo las tuplas/columnas resultantes en las tablas inferiores. |
| **Concurrencia: ACID, MVCC, 2PL, Aislamiento y Deadlocks** | Carriles paralelos ($T_1$, $T_2$) + SVG | Líneas de tiempo horizontales/verticales mostrando `BEGIN`, `READ`, `WRITE`, `LOCK`, versiones de tupla (`xmin`/`xmax`) y ciclos de espera en *deadlocks*. |
| **Bases de Datos de Grafos y Replicación / Sharding** | `echarts` (`type: 'graph'`) + `lucide` | Nodos maestro/réplica, particiones por rango/hash, consenso Raft (Leader/Follower) y consultas Cypher. |
| **Consultas SQL, `EXPLAIN ANALYZE`, Cypher y JSON** | `shiki` (`node_modules/shiki`) | Bloques de código nítidos con resaltado progresivo por cláusula (`JOIN`, `WHERE`, `WINDOW`, `CTE`). |
| **Anotaciones conceptuales y diagramas ER rápidos** | `roughjs` (`node_modules/roughjs`) | Cardinalidades (`1:N`, `N:M`), llaves primarias/foráneas y flechas de dependencia funcional ($A \rightarrow B$). |
| **Arquitecturas de motor (Storage Engine, Buffer Pool, WAL), comparativas ACID/BASE, resúmenes y diagramas multicapa** | **Google Flow (`google-flow-hybrid` Modo 1: Infografía Editorial)** | **PRIORITARIO para ahorrar tokens:** generar la infografía editorial pastel en Flow (instrucciones en inglés + todo texto visible en español) e interactuar sobre ella en HyperFrames con zoom por módulo, *spotlight* y marcas `roughjs` en vez de maquetar bloques estáticos en HTML. **Prohibido pedir imágenes genéricas de fondo.** |

---

## 2. Reglas de Contexto, Conectores y Locución para Bases de Datos (`creacion-conectores` + `narracion_tts`)

1. **Voz recomendada:** `Charon` o `Kore` (registro académico de posgrado).
2. **Contexto obligatorio en toda narración (`creacion-conectores`):** Nunca soltar métricas, niveles de aislamiento ni algoritmos sin contexto previo. Abrir con el problema práctico que motiva el mecanismo, encuadrar contrapartes (ej. *OLTP vs OLAP*, *Seq Scan vs Index Scan*, *2PL vs MVCC*), anclar toda tabla o diagrama explicando primero cómo leerlo, y unir cada bloque con conectores causales.
3. **Si usa infografía de Flow (Imagen → Análisis → `.tts`):** analizar primero la imagen real antes de redactar el `.tts`, explicar qué se ve en la lámina completa y diseñar una **estrategia de marcado progresivo por zonas** (zoom, *spotlight*, borde luminoso y anotaciones `roughjs`) para ir marcando exactamente el módulo, tabla o nodo que se está explicando.
4. **Siglas y términos técnicos en `.tts`:**
   - Deletrear siglas consonánticas como palabras españolas reales (sin guiones): `SQL` -> `ese cu ele`, `MVCC` -> `eme ve ce ce`, `WAL` -> `doble ve a ele`.
   - Pronunciar natural: `"ácid"`, `"o ele te pe"`, `"o ele a pe"`, `"cap"`, `"árbol be más"`, `"índice clúster"`, `"escaneo secuencial"`, `"lectura fantasma"`, `"aislamiento por instantánea"`.
5. **Cero símbolos de álgebra relacional en `.tts`:** Escribir `"proyección"`, `"selección"`, `"reunión natural"` en lugar de `π`, `σ`, `⋈`.
6. **Sincronía exacta:** Colocar `/* @SYNC: "palabra" */` en el momento exacto en que se marca una zona de la infografía, se filtra una fila, se adquiere un bloqueo o se divide un nodo del árbol.

---

## 3. Reglas Técnicas en HyperFrames (Determinismo)

1. **Tablas y tuplas animadas:**
   - Evita animar decenas de celdas una por una con retrasos aleatorios. Agrupa filas por estado (`match`, `filtered`, `locked`, `dirty`) y anímalas con `tl.fromTo(..., { immediateRender: false }, tSync)`.
2. **Carriles de transacciones ($T_1, T_2$):**
   - Usa posiciones `x` fijas mapeadas al tiempo lógico $t_0, t_1, t_2...$ para que el espectador vea exactamente cuándo ocurre un *Dirty Read*, *Non-Repeatable Read* o *Write Skew*.
3. **Contrato estricto:** `<template>` + `#root` (`1280x720` @ `24fps` por defecto; `1920x1080` solo si se pide explícitamente), CSS prefijado con `#root `, sin `Math.random()`, sin `tl.from(...)`, sin `repeat: -1` y sin `transition:` CSS.
4. **Audio SFX (`earshot`):** Clics limpios al seleccionar tuplas, pulso de alerta en *deadlock* o conflicto de escritura (`0.32–0.50` bajo la voz).

---

## 4. Checklist de Escena de Bases de Datos

- [ ] Código SQL / `EXPLAIN` en `shiki` legible desde 1080p/720p (máximo 8–12 líneas visibles por tarjeta).
- [ ] Relación visual directa entre la consulta/operador y los datos afectados en la tabla o árbol.
- [ ] En concurrencia/MVCC, los identificadores de transacción ($T_1, T_2$) y versiones de fila son claramente distinguibles por color.
- [ ] Guion `.tts` validado con `faster-whisper` (`transcribe_word_timestamps.py`) antes de fijar los tiempos de animación.
