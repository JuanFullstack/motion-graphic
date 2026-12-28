---
name: creacion-conectores
description: Adapta la habilidad de conectores lógicos de CONSULTOR (diseñada para lectura en papel) a un formato de NARRADOR HABLADO para Motion Graphy Studio: contexto directo obligatorio, cero conocimientos previos asumidos, cero premisas fantasma, cadenas causa-efecto sin saltos ciegos, rescate oral de términos huérfanos, analogías cotidianas, conectores causales fluidos, y sincronización de dos canales (oído vs. pantalla) para guiones .tts y escenas HyperFrames.
---

# Habilidad: Conectores Lógicos para Narrador (Adaptación de Papel a Voz en Motion Graphy Studio)

> **Origen y propósito:** Esta habilidad adapta `creacion_conectores` (junto con `contexto_directo`) de **`CONSULTOR`**, que fue diseñada para **leer en papel/pantalla** (encabezados `##`..`#####`, negritas, tablas, bloques LaTeX), a una versión pensada específicamente para **un narrador en voz alta (`script.tts`)** dentro de **Motion Graphy Studio**.

La regla central no cambia: **la información SIEMPRE debe tener contexto**, asumir **cero conocimientos previos**, erradicar **premisas fantasma** y avanzar en orden lógico sin datos sueltos. Lo que cambia por completo es **el medio**: en papel el ojo puede volver atrás y escanear títulos; en video el oído avanza en tiempo real y necesita **puentes hablados naturales, ritmo respirable y coordinación con la pantalla**.

---

## 1. Papel vs. Narrador — Qué Cambia al Pasar de CONSULTOR a Video

Nunca leas en voz alta el Markdown de CONSULTOR como si fuera un texto impreso. Aplicá siempre esta traducción:

| Elemento en Papel (`CONSULTOR`) | Por qué falla si se lee literal | Cómo lo convierte el Narrador (`MOTION GRAPHY`) |
| :--- | :--- | :--- |
| **Encabezados `##`, `###`, `####`, `#####`** | El oído no ve niveles ni tamaños de letra. | Se vuelven **escenas (`<!-- SCENE:scene_0N -->`)** con **título natural al oído** (`### Cómo pasa el paquete de un router a otro`) y un **puente hablado de 1 oración** que sitúa el cambio de tema. |
| **Etiquetas en negrita (`**La física de partida:**`, `**Objetivo de la comparativa:**`)** | Suenan robóticas y a lectura de ficha técnica. | Se reemplazan por **conectores hablados invisibles** (`"Arranquemos por lo que pasa en la realidad..."`, `"Antes de comparar estas tres opciones, mirá..."`). |
| **Listas numeradas / bullets (`1.`, `2.`, `*`)** | En audio pierden la alineación visual y aburren (`"Punto uno... punto dos..."`). | Se narran como **prosa continua encadenada** con conectores de secuencia (`"Primero...", "eso provoca que...", "entonces...", "y como resultado..."`). Solo se nombra un número cuando la pantalla muestra pasos/zonas numeradas. |
| **Rescate en línea con paréntesis (`**TTL** (Time To Live): contador de 8 bits...`)** | Un paréntesis largo corta la respiración y confunde al oyente. | Se integra en una **cláusula natural aparte**: `"Cada paquete lleva un contador llamado te te ele, que funciona como una fecha de vencimiento..."`. |
| **Anclaje de tabla (2 líneas escritas)** | Leer una tabla fila por fila suena a planilla. | Primero presentás **qué compara la tabla y qué columna importa**, y después vas narrando **solo las diferencias clave** mientras la pantalla ilumina cada fila con `/* @SYNC: "palabra" */`. |
| **Fórmulas LaTeX con `\textcolor` (`\textcolor{#dc2626}{y_{n+1}}`)** | El narrador jamás debe leer llaves, comandos ni colores sueltos sin anclarlos. | Primero explicás **qué fenómeno modela la fórmula**; recién después nombrás **las variables en español natural** guiando la mirada (`"El valor del próximo paso, marcado en rojo, sale de..."`). |
| **Límite de 5–6 ítems por bloque** | En voz no se cuentan "ítems", se mide la **atención y respiración**. | Cada idea o micro-bloque dura **10–15 palabras por cláusula** (puntuadas con `.` y `,`). Si un tema tiene 10 ideas, se divide en **2 o 3 escenas fluidas** en lugar de una sola pista larga. |
| **Citas / retrocesos (`"como vimos en el punto 2.1"`)** | El espectador no tiene el índice al lado. | Recordás el **concepto en pocas palabras** (`"Como vimos recién con el café enfriándose..."`) — y **jamás** citás algo que no se dijo antes en el audio. |
| **Anclas `<!-- MEDIA:... -->` y etiquetas `<tabs>`/`<accordion>`** | Son metadatos internos de la app. | Se **eliminan por completo** antes de redactar `script.tts`. |

---

## 2. Los 6 Principios Obligatorios del Narrador con Conectores

### 2.1. Puente de Entrada en Toda Escena o Infografía Nueva (Sin Saludos Meta)
* **Prohibido abrir con:** `"Hola"`, `"Bienvenidos"`, `"En este video vamos a ver..."`, `"Aplicando la metodología..."`.
* **Abrir siempre con 3 micro-ideas habladas (1 oración cada una):**
  1. **Anclaje con lo anterior:** Qué ya sabemos o qué tenemos resuelto hasta este segundo.
  2. **Conflicto o necesidad real:** Qué problema aparece ahora y por qué necesitamos esta herramienta.
  3. **Ruta visual y sonora:** Qué se ve en la pantalla/infografía y en qué orden lo vamos a recorrer.

### 2.2. Rescate Oral de Términos Huérfanos (Cero Siglas en el Aire)
Cada vez que el narrador dice un término técnico o sigla por primera vez, debe explicarlo **inmediatamente en la siguiente cláusula** usando fonética española (coordinado con `narracion_tts`):
* **Fórmula oral:** `[qué es en palabras cotidianas] + [para qué sirve aquí]`.
* **Ejemplo:** `"Acá aparece el te te ele, un contador que baja en uno en cada salto, y sirve para que un paquete perdido no dé vueltas para siempre."`
* **Encuadre de contrapartes:** Si nombrás una categoría (`método explícito`, `ruteo interno`, `índice agrupado`), mencioná brevemente su opuesto (`implícito`, `externo`, `no agrupado`) para que el oyente sepa en qué mitad del mapa está parado.

### 2.3. Cadenas Causa-Efecto Sin Saltos Ciegos (De `contexto_directo`)
Un error clásico al resumir para video es saltar directo de la causa al resultado final (`"Si la máscara está mal, el ping falla"`). En voz, eso deja al espectador perdido. Desglosá siempre los **eslabones intermedios reales** con conectores hablados, sin límite rígido de pasos (3, 4, 6 o los que necesite el fenómeno):
* **Disparador / condición inicial:** `"Partimos de que..."`, `"Imaginate que..."`
* **Operación interna:** `"Con ese dato, el sistema hace..."`, `"Al aplicar esa cuenta..."`
* **Conclusión lógica:** `"Por eso interpreta que..."`, `"Entonces concluye que..."`
* **Acción concreta:** `"Así que manda..."`, `"En consecuencia, emite..."`
* **Efecto observable:** `"Y por eso en pantalla ves..."`, `"Al final, el síntoma real es..."`

### 2.4. Prueba del Espejo Retrovisor Oral (Cero Premisas Fantasma)
Antes de grabar o aprobar una frase que diga `"por eso"`, `"como dijimos antes"`, `"de ahí que"` o haga una pregunta retórica, verificá si **esa idea exacta se pronunció literalmente en una escena anterior**. Si no se dijo, agregá primero la **cronología cognitiva**:
`Contexto base → Analogía o ejemplo concreto → Duda u obstáculo → Solución`.

### 2.5. Analogías Cortas y Funcionales
Todo concepto abstracto lleva **una analogía cotidiana de 1 o 2 oraciones** (una taza de café enfriándose, el conserje de un edificio, cartas numeradas, una autopista con peajes), pegada justo al término técnico que aclara y **sin irse por las ramas**.

### 2.6. Cierre Práctico de Bloque (Máximo 4 Oraciones)
Al cerrar un bloque técnico importante (sobre todo si viene de `Examen.md`, `TP.md` o `Criterio.md` de CONSULTOR), conectalo con la vida real o con el examen en voz natural:
1. Cuándo aparece este caso en la práctica o en un parcial.
2. Qué síntoma o bloqueo salta a la vista.
3. Qué trampa comete casi todo el mundo.
4. Cómo este concepto lo destraba en un segundo.

---

## 3. Banco de Conectores Hablados Naturales (Reemplazo de Etiquetas de Papel)

| Función lógica | Etiqueta en Papel (NO leer literal) | Conectores naturales para el Narrador (SÍ usar) |
| :--- | :--- | :--- |
| **Arrancar un tema** | `**Punto de partida:**` | `"Arranquemos por lo más simple."`, `"La base de todo esto es que..."`, `"En la práctica, partimos de..."` |
| **Introducir un problema** | `**Conflicto / Obstáculo:**` | `"Pero acá aparece un problema."`, `"Sin embargo, esto choca con..."`, `"El detalle es que..."` |
| **Destrabar la idea** | `**La idea clave es:**` | `"Por eso, el truco es..."`, `"Para destrabarlo, lo que hacemos es..."`, `"La salida inteligente consiste en..."` |
| **Presentar herramienta o variable** | `**Para lograrlo, definimos:**` | `"Para medirlo, usamos..."`, `"Ahí es donde entra en juego..."`, `"A eso le llamamos..."` |
| **Mostrar consecuencia** | `**Así, resolvemos:**` | `"Entonces, lo que logramos es..."`, `"De golpe, un problema difícil se vuelve..."`, `"Y ese resultado nos deja listos para..."` |
| **Anclar una visual o tabla** | `**Objetivo de la comparativa:**` / `**Cómo leerla:**` | `"Mirá este cuadro que compara..."`, `"Fijate sobre todo en la columna de..."`, `"Ubicate en la parte izquierda de la imagen..."` |
| **Cambiar de zona en infografía** | `#### Bloque 2` | `"Ahora saltemos al bloque de abajo a la derecha."`, `"Con eso claro, pasemos a..."`, `"Siguiendo la flecha hacia la derecha..."` |
| **Advertir trampa de examen** | `**La trampa común:**` | `"Ojo con una trampa clásica."`, `"Cuidado acá, porque muchos se equivocan pensando..."`, `"La confusión típica en parciales es..."` |

---

## 4. Dos Canales Coordinados: Oído (`.tts`) vs. Pantalla (HyperFrames)

Una ventaja gigante del narrador sobre el papel es que **la voz y la pantalla se reparten el trabajo**:

1. **La pantalla hace el trabajo visual:** muestra la tabla, la ecuación, el diagrama, la infografía pastel o la captura real.
2. **La voz guía el ojo con conectores espaciales y temporales:**
   * Usar **coordenadas reales** vistas en la imagen (`"arriba a la izquierda"`, `"la barra más alta en verde"`, `"la flecha naranja del centro"`).
   * Usar `/* @SYNC: "palabra" */` para que los marcadores `roughjs`, el *spotlight*, el zoom o el resaltado de color aparezcan **en el instante exacto** en que el narrador pronuncia esa palabra.
3. **Trazabilidad cromática hablada + visual (en matemática y algoritmos):**
   * **Azul (`#2563eb`):** datos de entrada o estado actual conocido.
   * **Celeste (`#0ea5e9`):** parámetros de control, paso o umbral (`h`).
   * **Rojo (`#dc2626`):** variable que se está calculando o mutando ahora.
   * **Verde (`#16a34a`):** resultado estabilizado del paso.
   * Primero mostrás la **fórmula simbólica genérica** (en pantalla y explicada verbalmente), y **recién después** reemplazás números con una transición causal (`"Ahora que ya tenemos la regla, probemos con los números del problema..."`).
4. **Orden obligatorio cuando hay imagen o infografía de Google Flow:**
   * **Primero** generar/obtener la imagen → **Segundo** analizar la imagen real y definir el **Mapa de Zonas** → **Tercero** redactar el `.tts` aplicando estos conectores (situando primero qué se ve en toda la lámina) → **Cuarto** sintetizar audio, obtener `word_timestamps.json` y animar.
5. **Lectura literal y explicada de capturas reales:**
   * Si la pantalla muestra una consola, reporte o diálogo real (`gpresult /r`, `ipconfig`, `EXPLAIN`, `netstat`, mensajes de error), **no resumir en genérico**. Leer e interpretar en voz natural las líneas y flags reales visibles (`"Donde dice estado listen, significa que esa puerta local está abierta esperando..."`).

---

## 5. Ejemplo Real: De Papel (`CONSULTOR`) a Narrador (`MOTION GRAPHY`)

### ❌ Mal (Leyendo el papel literal — robótico, denso, sin ritmo oral)

> **Punto uno: La física de partida:** La segunda ley de Newton establece que `F = m · y''`. Sin embargo, como aparece una segunda derivada, la ecuación no puede resolverse con métodos numéricos de primer orden. **Objetivo de la comparativa:** definimos `u₁` (posición) y `u₂` (velocidad), obteniendo `u₁' = u₂` y `u₂' = F/m`.

### ✅ Bien (Adaptado al Narrador — cláusulas respirables, conectores causales, cero ruido visual)

```markdown
<!-- SCENE:scene_01 -->
### De una aceleración difícil a dos pasos simples

En física, la segunda ley de Newton conecta la fuerza con la aceleración. El problema es que la aceleración es una segunda derivada, o sea, mide cómo cambia la velocidad en cada instante. Y la mayoría de los métodos numéricos sencillos solo saben trabajar con derivadas de primer orden.

Por eso, la salida inteligente es partir ese problema en dos piezas más fáciles. En vez de buscar una sola variable complicada, ahora miramos dos cosas simples. A la primera la llamamos u uno, que representa la posición del objeto. Y a la segunda la llamamos u dos, que representa su velocidad.

Mirá en pantalla cómo se encadenan solas. Si derivás la posición, obtenés exactamente la velocidad, así que la derivada de u uno es igual a u dos. Y si derivás la velocidad, obtenés la aceleración, que es la fuerza dividida por la masa. De esta manera, convertimos una sola ecuación difícil de segundo orden en dos ecuaciones simples de primer orden, listas para que la computadora las resuelva paso a paso.
```

*(Fijate: cero encabezados hablados de ficha, cero etiquetas `**La física de partida:**`, cláusulas cortas de 10–15 palabras con puntos bien puestos, fonética limpia `u uno` / `u dos`, cero símbolos crudos, causa → conflicto → solución → puente a pantalla).*

---

## 6. Checklist Obligatorio antes de Pasar a TTS (`pregenerate_natural_audios.js`)

- [ ] Eliminé todos los encabezados técnicos, etiquetas en negrita de ficha (`**Objetivo:**`, `**Paso 1:**`), bullets y anclas `<!-- MEDIA:... -->`.
- [ ] Cada escena arranca con contexto breve (puente + problema + qué se ve en pantalla), sin saludos meta.
- [ ] Cada sigla o término técnico nuevo se explica oralmente la primera vez y en fonética española (`narracion_tts`).
- [ ] No hay saltos lógicos ciegos ni premisas fantasma ("como vimos antes" solo si realmente se dijo antes).
- [ ] Cada bloque técnico cierra con una conexión práctica o trampa de examen real cuando aplica.
- [ ] Las cláusulas son respirables (10–15 palabras), con puntos seguidos bien ubicados y referencias visuales reales coordinables con `/* @SYNC: "palabra" */`.
