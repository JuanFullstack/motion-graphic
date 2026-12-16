/**
 * DoodleLib — Librería de utilería y trazos estilo marcador sobre cuaderno (Rough.js + SVG + GSAP).
 * 100% determinista (usa seed entero interno, sin aleatoriedad).
 * Incluye helpers de animación seek-safe y montaje híbrido de imágenes de tinta (mix-blend-mode: multiply).
 */
(function (global) {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  let seedSeq = 101;
  let patSeq = 0;

  function ensureHatchPatterns(svg) {
    if (svg.__nbPatPrefix) return svg.__nbPatPrefix;
    const prefix = "dlpat" + ++patSeq + "-";
    svg.__nbPatPrefix = prefix;
    let defs = svg.querySelector("defs");
    if (!defs) {
      defs = svgEl("defs");
      svg.insertBefore(defs, svg.firstChild);
    }
    const specs = [
      { key: "blue", bg: "#dbeafe", line: "#93c5fd" },
      { key: "orange", bg: "#ffedd5", line: "#fdba74" },
      { key: "green", bg: "#dcfce7", line: "#86efac" },
      { key: "red", bg: "#fee2e2", line: "#f87171" },
      { key: "yellow", bg: "#fef9c3", line: "#fde047" }
    ];
    specs.forEach((sp) => {
      const pat = svgEl("pattern", {
        id: prefix + sp.key,
        width: 10,
        height: 10,
        patternUnits: "userSpaceOnUse",
        patternTransform: "rotate(45)"
      });
      pat.appendChild(svgEl("rect", { width: 10, height: 10, fill: sp.bg }));
      pat.appendChild(svgEl("line", { x1: 0, y1: 0, x2: 0, y2: 10, stroke: sp.line, "stroke-width": 2.4 }));
      defs.appendChild(pat);
    });
    return prefix;
  }

  function nextSeed(explicitSeed) {
    if (typeof explicitSeed === "number" && Number.isFinite(explicitSeed)) return explicitSeed;
    seedSeq = (seedSeq * 1664525 + 1013904223) % 2147483647;
    return Math.max(1, seedSeq);
  }

  function svgEl(tag, attrs, text) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) {
          el.setAttribute(k, String(attrs[k]));
        }
      }
    }
    if (text !== undefined && text !== null) {
      el.textContent = String(text);
    }
    return el;
  }

  function getRC(svg) {
    if (!global.rough) {
      throw new Error("DoodleLib requiere assets/vendor/rough.min.js cargado antes de doodle.js");
    }
    if (!svg.__rc) {
      svg.__rc = global.rough.svg(svg);
    }
    return svg.__rc;
  }

  function baseRoughOpts(opts) {
    const o = Object.assign(
      {
        stroke: "#111827",
        strokeWidth: 3.4,
        roughness: 1.35,
        bowing: 1.2,
        fillStyle: "hachure",
        fillWeight: 2.0,
        hachureGap: 7,
        hachureAngle: -41
      },
      opts || {}
    );
    o.seed = nextSeed(o.seed);
    return o;
  }

  function createStageSvg(container, width, height, opts) {
    const o = opts || {};
    const svg = svgEl("svg", {
      width: width,
      height: height,
      viewBox: `0 0 ${width} ${height}`,
      style: "position:absolute;inset:0;width:100%;height:100%;overflow:visible;display:block;"
    });
    // Solo aplicar filtro si se pide explícitamente (por defecto limpio y nítido, sin temblor en texto)
    if (o.boilFilterId && o.enableBoil === true) {
      svg.setAttribute("filter", `url(#${o.boilFilterId})`);
    }
    container.appendChild(svg);
    return svg;
  }

  /**
   * Tarjeta/caja limpia estilo marcador editorial sobre cuaderno (esquinas redondeadas, sombra suave, sin garabato chueco).
   * Soporta firma posicional (svg, x, y, w, h, opts) u objeto (svg, { x, y, w, h, ... }).
   * Opcional: opts.hatch = "blue" | "orange" | "green" | "red" | "yellow" para sombreado diagonal limpio.
   */
  function drawCard(svg, x, y, w, h, opts) {
    if (x && typeof x === "object") {
      opts = x;
      x = opts.x || 0;
      y = opts.y || 0;
      w = opts.w || opts.width || 240;
      h = opts.h || opts.height || 100;
    }
    const o = Object.assign(
      {
        rx: 12,
        fill: "#ffffff",
        stroke: "#111827",
        strokeWidth: 3.0,
        shadow: true,
        shadowColor: "rgba(15, 23, 42, 0.11)",
        dash: "",
        hatch: "",
        id: "",
        className: ""
      },
      opts || {}
    );
    const g = svgEl("g", Object.assign({}, o.id ? { id: o.id } : null, o.className ? { class: o.className } : null));
    if (o.shadow) {
      g.appendChild(
        svgEl("rect", {
          x: x + 4,
          y: y + 5,
          width: w,
          height: h,
          rx: o.rx,
          fill: o.shadowColor
        })
      );
    }
    let fillVal = o.fill;
    if (o.hatch && svg) {
      const pfx = ensureHatchPatterns(svg);
      fillVal = `url(#${pfx}${o.hatch})`;
    }
    const attrs = {
      x: x,
      y: y,
      width: w,
      height: h,
      rx: o.rx,
      fill: fillVal,
      stroke: o.stroke,
      "stroke-width": o.strokeWidth
    };
    if (o.dash) {
      attrs["stroke-dasharray"] = o.dash;
      attrs["stroke-linecap"] = "round";
    }
    g.appendChild(svgEl("rect", attrs));
    if (svg) svg.appendChild(g);
    return g;
  }

  function drawBox(svg, x, y, w, h, opts) {
    if (x && typeof x === "object") {
      opts = x;
      x = opts.x || 0;
      y = opts.y || 0;
      w = opts.w || opts.width || 120;
      h = opts.h || opts.height || 80;
    }
    if (opts && opts.rough === true) {
      const rc = getRC(svg);
      const g = svgEl("g", opts && opts.id ? { id: opts.id } : null);
      g.appendChild(rc.rectangle(x, y, w, h, baseRoughOpts(Object.assign({ roughness: 0.65 }, opts))));
      svg.appendChild(g);
      return g;
    }
    return drawCard(svg, x, y, w, h, opts);
  }

  function drawCircle(svg, cx, cy, diameter, opts) {
    if (cx && typeof cx === "object") {
      opts = cx;
      cx = opts.cx !== undefined ? opts.cx : opts.x || 0;
      cy = opts.cy !== undefined ? opts.cy : opts.y || 0;
      diameter = opts.diameter || (opts.r ? opts.r * 2 : 60);
    }
    if (opts && opts.rough === true) {
      const rc = getRC(svg);
      const g = svgEl("g", opts && opts.id ? { id: opts.id } : null);
      g.appendChild(rc.circle(cx, cy, diameter, baseRoughOpts(Object.assign({ roughness: 0.65 }, opts))));
      svg.appendChild(g);
      return g;
    }
    const o = Object.assign({ fill: "#ffffff", stroke: "#111827", strokeWidth: 3.0, shadow: true }, opts || {});
    const r = diameter / 2;
    const g = svgEl("g", o.id ? { id: o.id } : null);
    if (o.shadow) {
      g.appendChild(svgEl("circle", { cx: cx + 3, cy: cy + 4, r: r, fill: "rgba(15, 23, 42, 0.11)" }));
    }
    g.appendChild(svgEl("circle", { cx: cx, cy: cy, r: r, fill: o.fill, stroke: o.stroke, "stroke-width": o.strokeWidth }));
    svg.appendChild(g);
    return g;
  }

  /**
   * Flecha curva o recta dibujada con marcador, lista para animar con animDrawOn().
   * Soporta firma posicional (svg, x1, y1, x2, y2, opts) u objeto (svg, { x1, y1, x2, y2, ... }).
   */
  function drawArrow(svg, x1, y1, x2, y2, opts) {
    if (x1 && typeof x1 === "object") {
      opts = x1;
      x1 = opts.x1 || 0;
      y1 = opts.y1 || 0;
      x2 = opts.x2 || 100;
      y2 = opts.y2 || 0;
    }
    const o = Object.assign(
      {
        color: (opts && (opts.color || opts.stroke)) || "#2563eb",
        strokeWidth: 4.5,
        curve: opts && opts.curve !== undefined ? opts.curve : 0,
        headSize: 15
      },
      opts || {}
    );
    o.color = o.color || o.stroke || "#2563eb";
    const g = svgEl("g", o.id ? { id: o.id } : null);
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const cx = mx + nx * o.curve;
    const cy = my + ny * o.curve;

    const shaft = svgEl("path", {
      d: `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`,
      fill: "none",
      stroke: o.color,
      "stroke-width": o.strokeWidth,
      "stroke-linecap": "round",
      "stroke-linejoin": "round"
    });
    g.appendChild(shaft);

    const ang = Math.atan2(y2 - cy, x2 - cx);
    const a1 = ang - 2.55;
    const a2 = ang + 2.55;
    const hx1 = x2 + Math.cos(a1) * o.headSize;
    const hy1 = y2 + Math.sin(a1) * o.headSize;
    const hx2 = x2 + Math.cos(a2) * o.headSize;
    const hy2 = y2 + Math.sin(a2) * o.headSize;
    const head = svgEl("path", {
      d: `M ${hx1.toFixed(1)} ${hy1.toFixed(1)} L ${x2} ${y2} L ${hx2.toFixed(1)} ${hy2.toFixed(1)}`,
      fill: "none",
      stroke: o.color,
      "stroke-width": o.strokeWidth,
      "stroke-linecap": "round",
      "stroke-linejoin": "round"
    });
    g.appendChild(head);

    svg.appendChild(g);
    return g;
  }

  /**
   * Sello rectangular inclinado estilo "GRATIS" / "PRO" / "CLAVE" con doble borde rough.
   * Soporta firma posicional (svg, x, y, text, opts) u objeto (svg, { x, y, text, ... }).
   */
  function drawStamp(svg, x, y, text, opts) {
    if (x && typeof x === "object") {
      opts = x;
      x = opts.x || 0;
      y = opts.y || 0;
      text = opts.text || "";
    }
    const label = String(text || "");
    const autoFontSize = label.length > 22 ? 21 : label.length > 14 ? 26 : 36;
    const o = Object.assign(
      {
        width: 0,
        height: label.length > 14 ? 56 : 76,
        color: "#2563eb",
        bg: "#ffffff",
        rot: -6,
        fontSize: autoFontSize
      },
      opts || {}
    );
    if (!o.width) {
      o.width = Math.max(220, Math.round(label.length * o.fontSize * 0.68 + 46));
    }
    const rc = getRC(svg);
    const g = svgEl("g", {
      id: o.id || "",
      transform: `translate(${x}, ${y})`
    });
    if (!o.id) g.removeAttribute("id");
    const inner = svgEl("g", { class: "nb-anim-inner", transform: `rotate(${o.rot})` });
    g.appendChild(inner);

    const hw = o.width / 2;
    const hh = o.height / 2;
    // Sombra editorial suave + doble borde limpio estilo sello impreso sobre cuaderno
    inner.appendChild(
      svgEl("rect", {
        x: -hw + 4,
        y: -hh + 4,
        width: o.width,
        height: o.height,
        rx: 8,
        fill: "rgba(15, 23, 42, 0.10)"
      })
    );
    inner.appendChild(
      svgEl("rect", {
        x: -hw,
        y: -hh,
        width: o.width,
        height: o.height,
        rx: 8,
        fill: o.bg,
        stroke: o.color,
        "stroke-width": 4
      })
    );
    inner.appendChild(
      svgEl("rect", {
        x: -hw + 7,
        y: -hh + 7,
        width: o.width - 14,
        height: o.height - 14,
        rx: 5,
        fill: "none",
        stroke: o.color,
        "stroke-width": 1.8,
        opacity: "0.85"
      })
    );
    inner.appendChild(
      svgEl(
        "text",
        {
          x: 0,
          y: Math.round(o.fontSize * 0.34),
          "text-anchor": "middle",
          "font-family": '"Archivo Black", "Inter", sans-serif',
          "font-size": o.fontSize,
          "font-weight": "900",
          "letter-spacing": "1.5",
          fill: o.color
        },
        label
      )
    );
    svg.appendChild(g);
    return g;
  }

  /**
   * Destellos 4-puntas y puntitos de tinta alrededor de personajes u objetos.
   * Soporta array de puntos o radial objeto { x, y, r, color }.
   */
  function drawSparkles(svg, points, color, id) {
    if (points && !Array.isArray(points) && typeof points === "object") {
      const o = points;
      const cx = o.x || 0;
      const cy = o.y || 0;
      const r = o.r || 48;
      color = o.color || color || "#2563eb";
      id = o.id || id;
      points = [
        { x: cx - r * 0.9, y: cy - r * 0.65, size: 15 },
        { x: cx + r * 0.95, y: cy - r * 0.55, size: 17 },
        { x: cx + r * 0.75, y: cy + r * 0.75, size: 14 },
        { x: cx - r * 0.85, y: cy + r * 0.6, size: 12, dot: true },
        { x: cx, y: cy - r * 1.05, size: 13, dot: true }
      ];
    }
    const c = color || "#2563eb";
    const g = svgEl("g", id ? { id } : null);
    (points || []).forEach((pt) => {
      const s = pt.size || 16;
      const x = pt.x;
      const y = pt.y;
      if (pt.dot) {
        g.appendChild(svgEl("circle", { cx: x, cy: y, r: s * 0.25, fill: c }));
      } else {
        g.appendChild(
          svgEl("path", {
            d: `M ${x} ${y - s} L ${x} ${y - s * 0.28} M ${x} ${y + s * 0.28} L ${x} ${y + s} M ${x - s} ${y} L ${x - s * 0.28} ${y} M ${x + s * 0.28} ${y} L ${x + s} ${y}`,
            stroke: c,
            "stroke-width": 3,
            "stroke-linecap": "round"
          })
        );
      }
    });
    svg.appendChild(g);
    return g;
  }

  /**
   * Trazo de resaltador limpio y prolijo detrás de un título o palabra clave.
   */
  function drawHighlight(svg, x, y, w, h, color, id) {
    if (x && typeof x === "object") {
      const o = x;
      x = o.x || 0;
      y = o.y || 0;
      w = o.w || o.width || 200;
      h = o.h || o.height || 34;
      color = o.color || o.fill;
      id = o.id;
    }
    const g = svgEl("g", id ? { id } : null);
    g.appendChild(
      svgEl("rect", {
        x: x,
        y: y,
        width: w,
        height: h,
        rx: 8,
        fill: color || "rgba(253, 224, 71, 0.72)"
      })
    );
    svg.appendChild(g);
    return g;
  }

  /**
   * Insignia circular limpia con tilde (check) estilo marcador.
   */
  function drawBadgeCheck(svg, cx, cy, r, opts) {
    if (cx && typeof cx === "object") {
      opts = cx;
      cx = opts.cx !== undefined ? opts.cx : opts.x || 0;
      cy = opts.cy !== undefined ? opts.cy : opts.y || 0;
      r = opts.r || 26;
    }
    const o = Object.assign({ color: "#2563eb", bg: "#ffffff" }, opts || {});
    const g = svgEl("g", { id: o.id || "", transform: `translate(${cx}, ${cy})` });
    if (!o.id) g.removeAttribute("id");
    const inner = svgEl("g", { class: "nb-anim-inner" });
    g.appendChild(inner);
    inner.appendChild(svgEl("circle", { cx: 3, cy: 4, r: r, fill: "rgba(15, 23, 42, 0.14)" }));
    inner.appendChild(
      svgEl("circle", {
        cx: 0,
        cy: 0,
        r: r,
        fill: o.bg,
        stroke: o.color,
        "stroke-width": 4
      })
    );
    inner.appendChild(
      svgEl("path", {
        d: `M ${-r * 0.42} ${r * 0.04} L ${-r * 0.1} ${r * 0.36} L ${r * 0.46} ${-r * 0.32}`,
        fill: "none",
        stroke: o.color,
        "stroke-width": 4.8,
        "stroke-linecap": "round",
        "stroke-linejoin": "round"
      })
    );
    svg.appendChild(g);
    return g;
  }

  /**
   * Libro / Manual abierto estilo cuaderno con título manuscrito y líneas de contenido.
   */
  function drawOpenBook(svg, x, y, w, h, opts) {
    const o = Object.assign(
      {
        title: "MANUAL",
        accent: "#2563eb",
        ink: "#111827"
      },
      opts || {}
    );
    const rc = getRC(svg);
    const g = svgEl("g", { id: o.id || "", transform: `translate(${x}, ${y})` });
    if (!o.id) g.removeAttribute("id");

    // Tapa exterior azul
    g.appendChild(
      rc.rectangle(-8, 6, w + 16, h, baseRoughOpts({
        stroke: o.ink,
        strokeWidth: 4,
        fill: o.accent,
        fillStyle: "solid",
        roughness: 1.0
      }))
    );
    // Páginas blancas
    g.appendChild(
      rc.rectangle(0, 0, w / 2, h - 6, baseRoughOpts({
        stroke: o.ink,
        strokeWidth: 3.6,
        fill: "#ffffff",
        fillStyle: "solid",
        roughness: 1.1
      }))
    );
    g.appendChild(
      rc.rectangle(w / 2, 0, w / 2, h - 6, baseRoughOpts({
        stroke: o.ink,
        strokeWidth: 3.6,
        fill: "#ffffff",
        fillStyle: "solid",
        roughness: 1.1
      }))
    );
    // Título en página izquierda
    g.appendChild(
      svgEl(
        "text",
        {
          x: w * 0.25,
          y: 38,
          "text-anchor": "middle",
          "font-family": '"Archivo Black", "Inter", sans-serif',
          "font-size": 24,
          "font-weight": "900",
          fill: o.ink
        },
        o.title
      )
    );
    // Líneas esquemáticas de texto
    for (let i = 0; i < 4; i++) {
      g.appendChild(
        rc.line(22, 62 + i * 24, w * 0.44 - (i === 3 ? 28 : 0), 62 + i * 24, baseRoughOpts({
          stroke: "#64748b",
          strokeWidth: 3,
          roughness: 0.9
        }))
      );
      g.appendChild(
        rc.line(w * 0.56, 44 + i * 26, w - 22 - (i === 3 ? 24 : 0), 44 + i * 26, baseRoughOpts({
          stroke: "#64748b",
          strokeWidth: 3,
          roughness: 0.9
        }))
      );
    }
    svg.appendChild(g);
    return g;
  }

  /**
   * Cofre de recurso/tesoro con tapa rayada (hachure), cerradura y placa central personalizable.
   */
  function drawChest(svg, x, y, w, h, opts) {
    const o = Object.assign(
      {
        label: "RECURSOS",
        accent: "#60a5fa",
        labelColor: "#2563eb",
        ink: "#111827"
      },
      opts || {}
    );
    const rc = getRC(svg);
    const g = svgEl("g", { id: o.id || "", transform: `translate(${x}, ${y})` });
    if (!o.id) g.removeAttribute("id");

    const lidH = Math.round(h * 0.34);
    // Tapa superior con hachure
    g.appendChild(
      rc.rectangle(8, 0, w - 16, lidH, baseRoughOpts({
        stroke: o.ink,
        strokeWidth: 4,
        fill: o.accent,
        fillStyle: "hachure",
        hachureGap: 8,
        fillWeight: 2.5,
        roughness: 1.2
      }))
    );
    // Cuerpo inferior
    g.appendChild(
      rc.rectangle(0, lidH, w, h - lidH, baseRoughOpts({
        stroke: o.ink,
        strokeWidth: 4.2,
        fill: "#ffffff",
        fillStyle: "solid",
        roughness: 1.1
      }))
    );
    // Bandas metálicas laterales
    g.appendChild(
      rc.rectangle(0, lidH, 28, h - lidH, baseRoughOpts({
        stroke: o.ink,
        strokeWidth: 3.2,
        fill: "#e2e8f0",
        fillStyle: "solid"
      }))
    );
    g.appendChild(
      rc.rectangle(w - 28, lidH, 28, h - lidH, baseRoughOpts({
        stroke: o.ink,
        strokeWidth: 3.2,
        fill: "#e2e8f0",
        fillStyle: "solid"
      }))
    );
    // Cerradura central
    g.appendChild(
      rc.rectangle(w / 2 - 18, lidH - 12, 36, 42, baseRoughOpts({
        stroke: o.ink,
        strokeWidth: 3.5,
        fill: "#ffffff",
        fillStyle: "solid"
      }))
    );
    g.appendChild(svgEl("circle", { cx: w / 2, cy: lidH + 4, r: 5, fill: o.ink }));
    g.appendChild(svgEl("rect", { x: w / 2 - 2.5, y: lidH + 6, width: 5, height: 12, rx: 1.5, fill: o.ink }));

    // Etiqueta frontal
    g.appendChild(
      svgEl(
        "text",
        {
          x: w / 2,
          y: lidH + (h - lidH) * 0.68,
          "text-anchor": "middle",
          "font-family": '"Archivo Black", "Inter", sans-serif',
          "font-size": 30,
          "font-weight": "900",
          fill: o.labelColor
        },
        o.label
      )
    );
    svg.appendChild(g);
    return g;
  }

  /**
   * Candado abierto o cerrado estilo doodle.
   */
  function drawPadlock(svg, x, y, opts) {
    const o = Object.assign({ color: "#2563eb", open: true, scale: 1 }, opts || {});
    const rc = getRC(svg);
    const g = svgEl("g", {
      id: o.id || "",
      transform: `translate(${x}, ${y}) scale(${o.scale})`
    });
    if (!o.id) g.removeAttribute("id");

    const shacklePath = o.open
      ? "M -14 -4 L -14 -34 C -14 -52, 18 -52, 18 -34 L 18 -20"
      : "M -14 0 L -14 -30 C -14 -48, 14 -48, 14 -30 L 14 0";
    g.appendChild(
      svgEl("path", {
        d: shacklePath,
        fill: "none",
        stroke: "#111827",
        "stroke-width": 7,
        "stroke-linecap": "round"
      })
    );
    g.appendChild(
      svgEl("path", {
        d: shacklePath,
        fill: "none",
        stroke: "#e2e8f0",
        "stroke-width": 2.4,
        "stroke-linecap": "round"
      })
    );
    g.appendChild(
      rc.rectangle(-28, -4, 56, 50, baseRoughOpts({
        stroke: "#111827",
        strokeWidth: 3.8,
        fill: o.color,
        fillStyle: "solid",
        roughness: 1.0
      }))
    );
    g.appendChild(svgEl("circle", { cx: 0, cy: 15, r: 6, fill: "#ffffff" }));
    g.appendChild(svgEl("path", { d: "M -3.5 18 L 3.5 18 L 5 33 L -5 33 Z", fill: "#ffffff" }));
    svg.appendChild(g);
    return g;
  }

  /**
   * Globo de diálogo / pensamiento estilo historieta de cuaderno.
   */
  function drawSpeechBubble(svg, x, y, w, h, text, opts) {
    if (x && typeof x === "object") {
      opts = x;
      x = opts.x || 0;
      y = opts.y || 0;
      w = opts.w || opts.width || 320;
      h = opts.h || opts.height || 68;
      text = opts.text || "";
    }
    const o = Object.assign(
      {
        bg: (opts && (opts.bg || opts.fill)) || "#ffffff",
        stroke: "#111827",
        textColor: "#111827",
        fontSize: 21,
        tail: "bottom-left"
      },
      opts || {}
    );
    o.bg = o.bg || o.fill || "#ffffff";
    const rc = getRC(svg);
    const g = svgEl("g", { id: o.id || "", transform: `translate(${x}, ${y})` });
    if (!o.id) g.removeAttribute("id");
    const inner = svgEl("g", { class: "nb-anim-inner" });
    g.appendChild(inner);

    inner.appendChild(
      svgEl("rect", {
        x: 4,
        y: 5,
        width: w,
        height: h,
        rx: 14,
        fill: "rgba(15, 23, 42, 0.10)"
      })
    );
    inner.appendChild(
      svgEl("rect", {
        x: 0,
        y: 0,
        width: w,
        height: h,
        rx: 14,
        fill: o.bg,
        stroke: o.stroke,
        "stroke-width": 3.2
      })
    );
    const tx = o.tail === "bottom-right" ? w - 42 : 36;
    inner.appendChild(
      svgEl("path", {
        d: `M ${tx} ${h - 2} L ${tx - 8} ${h + 20} L ${tx + 20} ${h - 2}`,
        fill: o.bg,
        stroke: o.stroke,
        "stroke-width": 3.2,
        "stroke-linejoin": "round"
      })
    );
    inner.appendChild(
      svgEl("line", {
        x1: tx + 1,
        y1: h - 2,
        x2: tx + 19,
        y2: h - 2,
        stroke: o.bg,
        "stroke-width": 4.2
      })
    );
    const lines = String(text || "").split("\n");
    const lh = o.fontSize * 1.24;
    const startY = h / 2 - ((lines.length - 1) * lh) / 2 + o.fontSize * 0.34;
    lines.forEach((line, idx) => {
      inner.appendChild(
        svgEl(
          "text",
          {
            x: w / 2,
            y: startY + idx * lh,
            "text-anchor": "middle",
            "font-family": '"Nunito", "Inter", sans-serif',
            "font-size": o.fontSize,
            "font-weight": "800",
            fill: o.textColor
          },
          line
        )
      );
    });
    svg.appendChild(g);
    return g;
  }

  /**
   * Escape híbrido 2D: monta una ilustración externa de tinta negra sobre blanco (Google Flow / IA)
   * aplicando mix-blend-mode: multiply para que el blanco desaparezca sobre la cuadrícula del cuaderno.
   */
  function mountInkImage(container, src, opts) {
    const o = Object.assign({ x: 0, y: 0, width: 320, rot: 0, id: "" }, opts || {});
    const img = document.createElement("img");
    if (o.id) img.id = o.id;
    img.src = src;
    img.alt = o.alt || "";
    img.style.position = "absolute";
    img.style.left = o.x + "px";
    img.style.top = o.y + "px";
    img.style.width = o.width + "px";
    img.style.height = "auto";
    img.style.mixBlendMode = "multiply";
    img.style.transform = `rotate(${o.rot}deg)`;
    img.style.pointerEvents = "none";
    container.appendChild(img);
    return img;
  }

  /**
   * Prepara un grupo SVG para ser dibujado trazo por trazo (mide longitudes UNA vez al inicio).
   */
  function prepDrawOn(groupEl) {
    if (!groupEl) return [];
    const paths = Array.from(groupEl.querySelectorAll("path, line, polyline, polygon, circle, ellipse, rect"));
    paths.forEach((p) => {
      if (typeof p.getTotalLength === "function") {
        const len = Math.ceil(p.getTotalLength() || 120);
        p.setAttribute("data-len", String(len));
        p.style.strokeDasharray = String(len);
        p.style.strokeDashoffset = String(len);
      }
    });
    if (global.gsap) {
      global.gsap.set(groupEl, { autoAlpha: 0 });
    }
    return paths;
  }

  function animDrawOn(tl, groupEl, startSec, dur) {
    if (!tl || !groupEl) return;
    const d = dur || 0.65;
    const paths = Array.from(groupEl.querySelectorAll("[data-len]"));
    tl.fromTo(groupEl, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.06, immediateRender: false }, startSec);
    if (paths.length) {
      const each = Math.max(0.03, (d * 0.45) / paths.length);
      tl.fromTo(
        paths,
        { strokeDashoffset: (i, el) => Number(el.getAttribute("data-len") || 120) },
        { strokeDashoffset: 0, duration: d, stagger: each, ease: "power2.out", immediateRender: false },
        startSec
      );
    }
  }

  function animPopIn(tl, el, startSec, dur) {
    if (!tl || !el) return;
    const d = dur || 0.42;
    const inner = el.querySelector && el.querySelector(":scope > .nb-anim-inner");
    const hasSvgTranslate =
      !inner &&
      typeof el.getAttribute === "function" &&
      String(el.getAttribute("transform") || "").includes("translate(");

    if (inner) {
      tl.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.08, immediateRender: false }, startSec);
      tl.fromTo(
        inner,
        { scale: 0.72, y: 16, transformOrigin: "50% 50%" },
        { scale: 1, y: 0, duration: d, ease: "back.out(1.9)", immediateRender: false },
        startSec
      );
    } else if (hasSvgTranslate) {
      tl.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: d, ease: "power2.out", immediateRender: false }, startSec);
    } else {
      tl.fromTo(
        el,
        { autoAlpha: 0, scale: 0.72, y: 18, transformOrigin: "50% 50%" },
        { autoAlpha: 1, scale: 1, y: 0, duration: d, ease: "back.out(1.9)", immediateRender: false },
        startSec
      );
    }
  }

  function animStampSlam(tl, el, startSec, finalRot) {
    if (!tl || !el) return;
    const r = finalRot !== undefined ? finalRot : -6;
    const inner = el.querySelector && el.querySelector(":scope > .nb-anim-inner");
    if (inner) {
      tl.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.06, immediateRender: false }, startSec);
      tl.fromTo(
        inner,
        { scale: 2.0, rotation: r - 10, transformOrigin: "50% 50%" },
        { scale: 1, rotation: r, duration: 0.32, ease: "back.out(1.6)", immediateRender: false },
        startSec
      );
    } else {
      tl.fromTo(
        el,
        { autoAlpha: 0, scale: 2.0, rotation: r - 10, transformOrigin: "50% 50%" },
        { autoAlpha: 1, scale: 1, rotation: r, duration: 0.32, ease: "back.out(1.6)", immediateRender: false },
        startSec
      );
    }
  }

  function animHide(tl, el, startSec, dur) {
    if (!tl || !el) return;
    tl.fromTo(
      el,
      { autoAlpha: 1 },
      { autoAlpha: 0, duration: dur || 0.24, ease: "power1.out", immediateRender: false },
      startSec
    );
  }

  global.DoodleLib = {
    svgEl,
    ensureHatchPatterns,
    createStageSvg,
    drawCard,
    drawBox,
    drawCircle,
    drawArrow,
    drawStamp,
    drawSparkles,
    drawHighlight,
    drawBadgeCheck,
    drawOpenBook,
    drawChest,
    drawPadlock,
    drawSpeechBubble,
    mountInkImage,
    prepDrawOn,
    animDrawOn,
    animPopIn,
    animStampSlam,
    animHide
  };
})(window);
