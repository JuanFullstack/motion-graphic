/**
 * PaperLib — Fondo de cuaderno cuadriculado + espiral + margen rojo + line boil determinista + cámara 2D.
 * 100% 2D vectorial/CSS · Cero WebGL · Determinista · Seek-safe para HyperFrames y Canvas Vivo.
 */
(function (global) {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function smoothstep(edge0, edge1, x) {
    if (edge1 === edge0) return x >= edge1 ? 1 : 0;
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function lerp(a, b, alpha) {
    return a + (b - a) * alpha;
  }

  function svgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) {
          el.setAttribute(k, String(attrs[k]));
        }
      }
    }
    return el;
  }

  /**
   * Monta la hoja de cuaderno cuadriculado con anillado espiral, línea de margen
   * y filtro SVG de "line boil" determinista (vibración de trazo dibujado a mano).
   *
   * @param {HTMLElement} container - Contenedor #root o capa de fondo.
   * @param {Object} [opts]
   * @param {number} [opts.width=720]
   * @param {number} [opts.height=1280]
   * @param {number} [opts.gridSize=28]
   * @param {string} [opts.paperColor="#f8fafc"]
   * @param {string} [opts.gridColor="#dbeafe"]
   * @param {string} [opts.marginColor="#f87171"]
   * @param {boolean} [opts.spiral=true]
   * @param {number} [opts.boilScale=1.8]
   * @param {string} [opts.filterId="doodle-boil"]
   * @returns {{ bgLayer: HTMLElement, filterId: string, turbEl: SVGElement }}
   */
  function mountNotebookPaper(container, opts) {
    const o = Object.assign(
      {
        width: 720,
        height: 1280,
        gridSize: 28,
        paperColor: "#fbfdff",
        gridColor: "#e2ecf9",
        marginColor: "#f87171",
        spiral: true,
        boilScale: 0,
        filterId: "doodle-boil"
      },
      opts || {}
    );

    const isVertical = o.height > o.width;
    const marginX = isVertical ? 66 : 92;

    const bg = document.createElement("div");
    bg.className = "nb-paper-bg";
    bg.setAttribute("data-layout-allow-overflow", "");
    bg.style.position = "absolute";
    bg.style.inset = "0";
    bg.style.width = o.width + "px";
    bg.style.height = o.height + "px";
    bg.style.backgroundColor = o.paperColor;
    bg.style.backgroundImage =
      `linear-gradient(to right, ${o.gridColor} 1.5px, transparent 1.5px), ` +
      `linear-gradient(to bottom, ${o.gridColor} 1.5px, transparent 1.5px)`;
    bg.style.backgroundSize = `${o.gridSize}px ${o.gridSize}px`;
    bg.style.pointerEvents = "none";

    // SVG de detalles del cuaderno (margen rojo, anillado espiral y filtro line-boil)
    const svg = svgEl("svg", {
      width: o.width,
      height: o.height,
      viewBox: `0 0 ${o.width} ${o.height}`,
      style: "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;"
    });

    // Filtro line-boil solo si boilScale > 0 (por defecto 0 = trazo limpio y prolijo sin temblor)
    let turb = null;
    if (o.boilScale > 0) {
      const defs = svgEl("defs");
      const filter = svgEl("filter", {
        id: o.filterId,
        x: "-8%",
        y: "-8%",
        width: "116%",
        height: "116%"
      });
      turb = svgEl("feTurbulence", {
        type: "turbulence",
        baseFrequency: "0.024",
        numOctaves: "2",
        seed: "1",
        result: "noise"
      });
      const disp = svgEl("feDisplacementMap", {
        in: "SourceGraphic",
        in2: "noise",
        scale: String(o.boilScale),
        xChannelSelector: "R",
        yChannelSelector: "G"
      });
      filter.appendChild(turb);
      filter.appendChild(disp);
      defs.appendChild(filter);
      svg.appendChild(defs);
    }

    // Sombra sutil junto al espiral
    svg.appendChild(
      svgEl("rect", {
        x: 0,
        y: 0,
        width: isVertical ? 26 : 34,
        height: o.height,
        fill: "#e2e8f0",
        opacity: "0.45"
      })
    );

    // Línea vertical roja de margen
    svg.appendChild(
      svgEl("line", {
        x1: marginX,
        y1: 0,
        x2: marginX,
        y2: o.height,
        stroke: o.marginColor,
        "stroke-width": "2.2",
        opacity: "0.7"
      })
    );

    // Anillado espiral en el borde izquierdo
    if (o.spiral) {
      const step = isVertical ? 54 : 52;
      for (let y = 26; y < o.height; y += step) {
        // Agujero perforado
        svg.appendChild(
          svgEl("circle", {
            cx: 18,
            cy: y,
            r: 5.5,
            fill: "#cbd5e1",
            stroke: "#475569",
            "stroke-width": "1.6"
          })
        );
        // Aro metálico del espiral
        svg.appendChild(
          svgEl("path", {
            d: `M -4 ${y - 6} C 4 ${y - 10}, 15 ${y - 8}, 18 ${y}`,
            fill: "none",
            stroke: "#111827",
            "stroke-width": "3.4",
            "stroke-linecap": "round"
          })
        );
        svg.appendChild(
          svgEl("path", {
            d: `M -4 ${y + 6} C 4 ${y + 9}, 14 ${y + 6}, 17 ${y + 1}`,
            fill: "none",
            stroke: "#334155",
            "stroke-width": "2.2",
            "stroke-linecap": "round"
          })
        );
      }
    }

    bg.appendChild(svg);
    container.insertBefore(bg, container.firstChild);
    return { bgLayer: bg, filterId: o.boilScale > 0 ? o.filterId : "", turbEl: turb };
  }

  /**
   * Actualiza de forma 100% determinista el seed del filtro line-boil (6 fps por defecto).
   * Llamar dentro de renderAt(t) del timeline GSAP.
   */
  function updateBoil(turbEl, t, boilFps) {
    if (!turbEl) return;
    const fps = boilFps || 6;
    const step = (Math.floor(Math.max(0, t) * fps) % 5) + 1;
    if (turbEl.getAttribute("seed") !== String(step)) {
      turbEl.setAttribute("seed", String(step));
    }
  }

  /**
   * Evalúa keyframes de cámara 2D (pan/zoom/rotación) sobre un contenedor de escena
   * manteniendo fuera de él los títulos fijos y los subtítulos.
   * Cada keyframe: { t: seg, x: px, y: px, scale: 1.0, rot: 0 }
   */
  function applyCamera2D(stageEl, keyframes, t) {
    if (!stageEl || !keyframes || !keyframes.length) return;
    let k0 = keyframes[0];
    let k1 = keyframes[keyframes.length - 1];
    if (t <= k0.t) {
      k1 = k0;
    } else if (t >= k1.t) {
      k0 = k1;
    } else {
      for (let i = 0; i < keyframes.length - 1; i++) {
        if (t >= keyframes[i].t && t <= keyframes[i + 1].t) {
          k0 = keyframes[i];
          k1 = keyframes[i + 1];
          break;
        }
      }
    }
    const alpha = k0 === k1 ? 0 : smoothstep(k0.t, k1.t, t);
    const x = lerp(k0.x || 0, k1.x || 0, alpha);
    const y = lerp(k0.y || 0, k1.y || 0, alpha);
    const s = lerp(k0.scale !== undefined ? k0.scale : 1, k1.scale !== undefined ? k1.scale : 1, alpha);
    const r = lerp(k0.rot || 0, k1.rot || 0, alpha);
    stageEl.style.transformOrigin = "50% 50%";
    stageEl.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${s.toFixed(4)}) rotate(${r.toFixed(2)}deg)`;
  }

  /**
   * Devuelve las zonas seguras recomendadas según formato (9:16 Reels/TikTok vs 16:9 YouTube).
   */
  function getSafeBox(width, height) {
    if (height > width) {
      // Vertical 9:16 (720x1280): evita espiral izq, barra derecha de likes y subtítulos abajo
      return { left: 82, right: 615, top: 88, bottom: 1020, width: 533, height: 932 };
    }
    // Horizontal 16:9 (1280x720): evita espiral izq y subtítulos inferiores
    return { left: 112, right: 1220, top: 44, bottom: 585, width: 1108, height: 541 };
  }

  global.PaperLib = {
    clamp,
    smoothstep,
    lerp,
    mountNotebookPaper,
    updateBoil,
    applyCamera2D,
    getSafeBox
  };
})(window);
