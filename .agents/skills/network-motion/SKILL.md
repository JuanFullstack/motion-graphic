---
name: network-motion
description: Habilidad de producción de videos explicativos de Redes e Infraestructura en HyperFrames. Anima topologías, viaje de paquetes, diagramas de secuencia de protocolos (TCP/IP, DNS, HTTP, TLS), encapsulación de tramas, subnetting y comandos CLI con Lucide, SVG determinista, ECharts, Three.js y Shiki.
---

# Network Motion — Videos Explicativos de Redes en HyperFrames

Usa esta habilidad junto con `motion-graphics-studio`, `creacion-conectores`, `narracion_tts` y `hyperframes` para explicar **arquitecturas de red, protocolos, enrutamiento, seguridad y flujo de paquetes** con contexto sólido y diagramas animados claros a 24/60 fps.

---

## 1. Arsenal Visual para Redes (Instalado en el Estudio)

| Elemento de red | Herramienta del estudio | Uso recomendado |
| :--- | :--- | :--- |
| **Nodos (Router, Switch, Firewall, Servidor, Cliente, Nube)** | `lucide` (`node_modules/lucide`) | Íconos vectoriales nítidos dentro de tarjetas o nodos SVG con etiquetas de IP/subred (`192.168.1.0/24`). |
| **Paquetes, tramas y flujos de datos** | SVG `<path>` + `gsap.fromTo` | Mover cápsulas o sobres etiquetados (`SYN`, `ACK`, `DNS`, `GET /`) a lo largo de enlaces entre nodos. |
| **Diagramas de secuencia (Handshake, TLS, HTTP)** | HTML/CSS Grid + SVG líneas verticales | Líneas de vida (`Cliente`, `Resolver`, `Servidor`) con flechas diagonales/horizontales animadas por `stroke-dashoffset` precalculado. |
| **Encapsulación L2 / L3 / L4 / L7** | Bloques HTML apilados + `katex` / `Space Mono` | Mostrar cómo se envuelve el payload con cabeceras TCP, IP y Ethernet en capas codificadas por color. |
| **Topologías grandes o tráfico en tiempo real** | `echarts` (`type: 'graph'` o `'lines'`) / `three` | Grafos de enrutamiento (OSPF/BGP), métricas de latencia/throughput o clusters 3D. |
| **Comandos y salidas CLI (`ip`, `tcpdump`, `traceroute`, Cisco IOS)** | `shiki` (`node_modules/shiki`) | Bloques de terminal con resaltado de sintaxis y foco línea por línea sincronizado con la voz. |
| **Arquitecturas completas, comparativas de protocolos, modelos OSI/TCP-IP y mapas de red complejos** | **Google Flow (`google-flow-hybrid` Modo 1: Infografía Editorial)** | **PRIORITARIO para ahorrar tokens:** generar infografías editoriales modulares (prompt en inglés + texto visible en español, paleta clara pastel) y animar encima cámara pan/zoom, *spotlight*, paquetes SVG o flechas `roughjs`. **Prohibido pedir fondos genéricos (salas de servidores/redes abstractas de relleno).** |

---

## 2. Reglas de Contexto, Conectores y Locución para Redes (`creacion-conectores` + `narracion_tts`)

1. **Contexto obligatorio en toda narración (`creacion-conectores`):** Asumir cero conocimiento previo. Definir cada protocolo o sigla la primera vez que aparece con una analogía breve (ej. dirección IP = edificio, puerto = oficina, `netstat` = conserje), encadenar ideas con conectores causales y cerrar los bloques técnicos con un escenario real de fallo y diagnóstico.
2. **Si usa infografía o diagrama de Flow (Imagen → Análisis → `.tts`):** analizar primero la imagen generada antes de escribir el `.tts`, explicar en contexto qué muestra toda la topología/infografía y aplicar una **estrategia de marcado progresivo por zonas** (zoom, *spotlight*, recuadro luminoso, flechas `roughjs` o paquetes SVG recorriendo cada bloque a medida que se habla).
3. **Regla de 3 casos para siglas técnicas en `.tts`:**
   - Siglas consonánticas deletreadas como palabras españolas reales (sin guiones): `TCP` -> `te ce pe`, `UDP` -> `u de pe`, `DNS` -> `de ene ese`, `TLS` -> `te ele ese`, `ARP` -> `a erre pe`, `BGP` -> `be ge pe`, `IPv4` -> `i pe ve cuatro`.
   - Acrónimos pronunciables como palabra: `ping`, `nat`, `lan`, `wan`, `vlan`, `mac`.
4. **Direcciones IP y puertos en `.tts`:** Escribirlos de forma natural para `Charon`/`Fenrir` (ej. `"ciento noventa y dos punto ciento sesenta y ocho punto uno punto uno, puerto cuatrocientos cuarenta y tres"`).
5. **Sincronía 1:1 con el paquete y la zona marcada:** Cada vez que el narrador mencione una zona de la infografía o que un paquete sale, llega, se descarta o se reenvía, coloca un marcador `/* @SYNC: "palabra" */` en el timeline de la escena.

---

## 3. Reglas Técnicas en HyperFrames (Determinismo)

1. **Movimiento de paquetes determinista:**
   - Precalcula coordenadas `(x1, y1) -> (x2, y2)` o `path.getTotalLength()` **una sola vez** durante la carga de la escena (nunca dentro de `onUpdate`).
   - Anima con `tl.fromTo(paquete, { x: x1, y: y1, opacity: 0 }, { x: x2, y: y2, opacity: 1, duration: 0.8, ease: "power2.inOut", immediateRender: false }, tSync)`.
2. **Estado de enlace activo/caído:**
   - Cambia el trazo de enlace sano (`#22C55E`) a congestión (`#F59E0B`) o caída (`#EF4444`) con `tl.fromTo` y `immediateRender: false`.
3. **Aislamiento CSS:** Toda escena va dentro de `<template>` con `#root` (`1280x720` @ `24fps` por defecto; `1920x1080` solo si se pide explícitamente) y reglas prefijadas con `#root `. Prohibido `transition:` CSS, `Math.random()`, `repeat: -1` o `tl.from(...)`.
4. **Audio SFX (`earshot`):** Usa ticks suaves al salir/llegar un paquete y un pulso grave corto ante un `timeout` o paquete bloqueado por firewall (`0.32–0.50` bajo voz).

---

## 4. Checklist de Escena de Redes

- [ ] Cada nodo muestra rol claro + dirección IP/MAC/puerto relevante sin saturar la pantalla.
- [ ] El paquete en tránsito tiene etiqueta legible (`SYN`, `ACK`, `200 OK`, `DROP`).
- [ ] Las capas del modelo OSI/TCP-IP mantienen colores consistentes en todo el video.
- [ ] Comandos CLI en `shiki` con fuente monoespaciada (`Space Mono`) y zoom/resaltado en la línea explicada.
