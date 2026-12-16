/**
 * CustomProps — Utilería de redes 2D estilo Notebook Doodle Editorial (prolijo, nítido y sin temblor).
 * Trazo vectorial limpio de marcador con esquinas redondeadas, sombras editoriales suaves y sombreado hatch ordenado.
 */
(function () {
  "use strict";

  const FONT_HAND = '"Nunito", "Inter", sans-serif';
  const FONT_MONO = '"Space Mono", monospace';

  function el(tag, attrs, text) {
    return window.DoodleLib.svgEl(tag, attrs || {}, text);
  }

  function addText(parent, x, y, text, opts) {
    const o = opts || {};
    const t = el(
      "text",
      {
        x: x,
        y: y,
        "text-anchor": o.anchor || "middle",
        "dominant-baseline": o.baseline || "central",
        "font-family": o.mono ? FONT_MONO : FONT_HAND,
        "font-size": o.size || 20,
        "font-weight": o.weight || "800",
        fill: o.fill || "#111827"
      },
      text
    );
    parent.appendChild(t);
    return t;
  }

  let patSeq = 0;

  function ensureHatchPatterns(svg) {
    if (svg.__nbPatPrefix) return svg.__nbPatPrefix;
    const prefix = "nbp" + ++patSeq + "-";
    svg.__nbPatPrefix = prefix;
    let defs = svg.querySelector("defs");
    if (!defs) {
      defs = el("defs");
      svg.insertBefore(defs, svg.firstChild);
    }
    const specs = [
      { id: prefix + "blue", bg: "#dbeafe", line: "#93c5fd" },
      { id: prefix + "orange", bg: "#ffedd5", line: "#fdba74" },
      { id: prefix + "red", bg: "#fee2e2", line: "#ef4444" }
    ];
    specs.forEach(function (sp) {
      const pat = el("pattern", {
        id: sp.id,
        width: 10,
        height: 10,
        patternUnits: "userSpaceOnUse",
        patternTransform: "rotate(45)"
      });
      pat.appendChild(el("rect", { width: 10, height: 10, fill: sp.bg }));
      pat.appendChild(el("line", { x1: 0, y1: 0, x2: 0, y2: 10, stroke: sp.line, "stroke-width": 2.4 }));
      defs.appendChild(pat);
    });
    return prefix;
  }

  function appendCleanCard(parent, x, y, w, h, opts) {
    const o = Object.assign(
      {
        rx: 12,
        fill: "#ffffff",
        stroke: "#111827",
        strokeWidth: 3,
        shadow: true,
        shadowColor: "rgba(15, 23, 42, 0.11)",
        dash: ""
      },
      opts || {}
    );
    if (o.shadow) {
      parent.appendChild(
        el("rect", {
          x: x + 4,
          y: y + 5,
          width: w,
          height: h,
          rx: o.rx,
          fill: o.shadowColor
        })
      );
    }
    const attrs = {
      x: x,
      y: y,
      width: w,
      height: h,
      rx: o.rx,
      fill: o.fill,
      stroke: o.stroke,
      "stroke-width": o.strokeWidth
    };
    if (o.dash) {
      attrs["stroke-dasharray"] = o.dash;
      attrs["stroke-linecap"] = "round";
    }
    const rect = el("rect", attrs);
    parent.appendChild(rect);
    return rect;
  }

  /**
   * Tarjeta limpia reutilizable para paneles, notas, fórmulas o bloques de resumen.
   */
  function drawCard2D(svg, x, y, w, h, opts) {
    const g = el("g", { class: (opts && opts.className) || "prop-clean-card" });
    appendCleanCard(g, x, y, w, h, opts);
    if (svg) svg.appendChild(g);
    return g;
  }

  function drawSubnetZone2D(svg, opts) {
    const o = opts || {};
    const x = o.x || 120;
    const y = o.y || 100;
    const w = o.w || 404;
    const h = o.h || 320;
    const accent = o.accent || "#2563eb";
    const fill = o.fill || "rgba(37, 99, 235, 0.05)";

    const g = el("g", { class: "prop-subnet-zone" });

    appendCleanCard(g, x, y, w, h, {
      rx: 18,
      fill: fill,
      stroke: accent,
      strokeWidth: 2.8,
      dash: "10 7",
      shadow: false
    });

    const tagW = Math.min(w - 36, 336);
    const tagX = x + (w - tagW) / 2;
    appendCleanCard(g, tagX, y - 21, tagW, 42, {
      rx: 12,
      fill: "#ffffff",
      stroke: accent,
      strokeWidth: 3,
      shadowColor: "rgba(15, 23, 42, 0.09)"
    });

    addText(g, x + w / 2, y, o.title || "Subred", {
      size: 20,
      weight: "900",
      fill: accent === "#2563eb" ? "#1e3a8a" : "#9a3412"
    });

    if (o.cidr) {
      addText(g, x + w / 2, y + 39, o.cidr, {
        size: 19,
        weight: "700",
        mono: true,
        fill: "#1e293b"
      });
    }

    svg.appendChild(g);
    return { g: g };
  }

  function drawPC2D(svg, opts) {
    const pfx = ensureHatchPatterns(svg);
    const o = opts || {};
    const cx = o.x || 300;
    const cy = o.y || 320;
    const accent = o.accent || "#2563eb";
    const isBlue = accent === "#2563eb";

    const g = el("g", { class: "prop-pc-2d" });

    // Monitor limpio estilo marcador con esquinas suaves
    const monW = 126;
    const monH = 80;
    const mx = cx - monW / 2;
    const my = cy - 64;

    appendCleanCard(g, mx, my, monW, monH, {
      rx: 12,
      fill: "#ffffff",
      stroke: "#111827",
      strokeWidth: 3.6,
      shadowColor: "rgba(15, 23, 42, 0.13)"
    });

    // Pantalla interior con rayado limpio
    g.appendChild(
      el("rect", {
        x: mx + 10,
        y: my + 10,
        width: monW - 20,
        height: monH - 22,
        rx: 7,
        fill: isBlue ? "url(#" + pfx + "blue)" : "url(#" + pfx + "orange)",
        stroke: accent,
        "stroke-width": 2.2
      })
    );

    // Pastilla blanca central para máxima legibilidad del nombre PC-A / PC-B
    g.appendChild(
      el("rect", {
        x: cx - 38,
        y: my + monH / 2 - 17,
        width: 76,
        height: 30,
        rx: 7,
        fill: "rgba(255, 255, 255, 0.90)"
      })
    );
    addText(g, cx, my + monH / 2 - 2, o.label || "PC-A", {
      size: 22,
      weight: "900",
      fill: "#111827"
    });

    // Base del monitor
    g.appendChild(
      el("line", {
        x1: cx,
        y1: my + monH,
        x2: cx,
        y2: my + monH + 16,
        stroke: "#111827",
        "stroke-width": 4.2,
        "stroke-linecap": "round"
      })
    );
    g.appendChild(
      el("line", {
        x1: cx - 30,
        y1: my + monH + 17,
        x2: cx + 30,
        y2: my + monH + 17,
        stroke: "#111827",
        "stroke-width": 4.2,
        "stroke-linecap": "round"
      })
    );

    // Tarjeta limpia de IP + MAC debajo de la PC
    const cardW = 244;
    const cardH = 66;
    const cardX = cx - cardW / 2;
    const cardY = my + monH + 26;

    const infoCard = el("g", { class: "prop-pc-card" });
    appendCleanCard(infoCard, cardX, cardY, cardW, cardH, {
      rx: 12,
      fill: "#ffffff",
      stroke: accent,
      strokeWidth: 2.8,
      shadowColor: "rgba(15, 23, 42, 0.10)"
    });
    if (o.ip) {
      addText(infoCard, cx, cardY + 21, "IP: " + o.ip, {
        size: 19,
        weight: "700",
        mono: true,
        fill: "#1e3a8a"
      });
    }
    if (o.mac) {
      addText(infoCard, cx, cardY + 47, "MAC: " + o.mac, {
        size: 19,
        weight: "700",
        mono: true,
        fill: "#9a3412"
      });
    }
    g.appendChild(infoCard);

    svg.appendChild(g);
    return { g: g, infoCard: infoCard };
  }

  function drawRouter2D(svg, opts) {
    const o = opts || {};
    const cx = o.x || 665;
    const cy = o.y || 310;
    const rW = o.width || 136;
    const rH = o.height || 66;
    const rx = rW / 2;
    const ry = 18;
    const topY = cy - rH / 2 + 16;
    const botY = cy + rH / 2 - 4;

    const g = el("g", { class: "prop-router-2d" });
    const body = el("g", { class: "prop-router-body" });

    // Sombra suave bajo el router
    body.appendChild(
      el("ellipse", {
        cx: cx + 4,
        cy: botY + 7,
        rx: rx,
        ry: ry,
        fill: "rgba(15, 23, 42, 0.13)"
      })
    );

    // Cuerpo cilíndrico limpio de una sola silueta vectorial
    body.appendChild(
      el("path", {
        d: `M ${cx - rx} ${topY} L ${cx - rx} ${botY} A ${rx} ${ry} 0 0 0 ${cx + rx} ${botY} L ${cx + rx} ${topY} Z`,
        fill: "#fed7aa",
        stroke: "#111827",
        "stroke-width": 3.6,
        "stroke-linejoin": "round"
      })
    );

    // Tapa superior del cilindro
    body.appendChild(
      el("ellipse", {
        cx: cx,
        cy: topY,
        rx: rx,
        ry: ry,
        fill: "#ffedd5",
        stroke: "#111827",
        "stroke-width": 3.6
      })
    );

    // Flechas cruzadas limpias de enrutamiento en la tapa
    body.appendChild(
      el("path", {
        d: `M ${cx - 26} ${topY - 6} L ${cx + 26} ${topY + 6} M ${cx - 26} ${topY + 6} L ${cx + 26} ${topY - 6}`,
        stroke: "#c2410c",
        "stroke-width": 3.4,
        "stroke-linecap": "round"
      })
    );

    addText(body, cx, (topY + botY) / 2 + 9, o.title || "ROUTER", {
      size: 20,
      weight: "900",
      fill: "#111827"
    });
    g.appendChild(body);

    // Badges de interfaz G0/0 y G0/1 prolijos
    let leftBadge = null;
    let rightBadge = null;

    if (o.leftIf) {
      leftBadge = el("g", { class: "prop-router-if-left" });
      const bw = o.stackedBadges ? 256 : 244;
      const bh = o.stackedBadges ? 54 : 60;
      const bx = o.stackedBadges ? cx - bw / 2 : cx - rW / 2 - bw - 10;
      const by = o.badgeY !== undefined ? o.badgeY : cy + 54;
      appendCleanCard(leftBadge, bx, by, bw, bh, {
        rx: 11,
        fill: "#eff6ff",
        stroke: "#2563eb",
        strokeWidth: 2.6,
        shadowColor: "rgba(37, 99, 235, 0.12)"
      });
      addText(leftBadge, bx + bw / 2, by + (o.stackedBadges ? 18 : 20), o.leftIf.line1, {
        size: 19,
        weight: "700",
        mono: true,
        fill: "#1e3a8a"
      });
      addText(leftBadge, bx + bw / 2, by + (o.stackedBadges ? 39 : 44), o.leftIf.line2, {
        size: 19,
        weight: "700",
        mono: true,
        fill: "#9a3412"
      });
      g.appendChild(leftBadge);
    }

    if (o.rightIf) {
      rightBadge = el("g", { class: "prop-router-if-right" });
      const bw = o.stackedBadges ? 256 : 244;
      const bh = o.stackedBadges ? 54 : 60;
      const bx = o.stackedBadges ? cx - bw / 2 : cx + rW / 2 + 10;
      const by = o.stackedBadges
        ? (o.badgeY !== undefined ? o.badgeY : cy + 54) + (o.leftIf ? 62 : 0)
        : o.badgeY !== undefined ? o.badgeY : cy + 54;
      appendCleanCard(rightBadge, bx, by, bw, bh, {
        rx: 11,
        fill: "#fff7ed",
        stroke: "#f97316",
        strokeWidth: 2.6,
        shadowColor: "rgba(249, 115, 22, 0.12)"
      });
      addText(rightBadge, bx + bw / 2, by + (o.stackedBadges ? 18 : 20), o.rightIf.line1, {
        size: 19,
        weight: "700",
        mono: true,
        fill: "#9a3412"
      });
      addText(rightBadge, bx + bw / 2, by + (o.stackedBadges ? 39 : 44), o.rightIf.line2, {
        size: 19,
        weight: "700",
        mono: true,
        fill: "#111827"
      });
      g.appendChild(rightBadge);
    }

    svg.appendChild(g);
    return { g: g, body: body, leftBadge: leftBadge, rightBadge: rightBadge };
  }

  function drawPacketEnvelope2D(svg, opts) {
    const o = opts || {};
    const x = o.x || 200;
    const y = o.y || 200;
    const w = o.width || 446;
    const h = o.height || 152;
    const l2Color = o.l2Color || "#f97316";
    const l2Fill = o.l2Fill || "#fff7ed";

    const g = el("g", { class: "prop-packet-envelope" });

    // Capa 2 exterior limpia
    const gL2 = el("g", { class: "prop-packet-l2" });
    appendCleanCard(gL2, x, y, w, h, {
      rx: 14,
      fill: l2Fill,
      stroke: l2Color,
      strokeWidth: 3.4,
      shadowColor: "rgba(15, 23, 42, 0.12)"
    });
    addText(gL2, x + w / 2, y + 22, o.l2Title || "CAPA 2 · MAC (EXTERIOR)", {
      size: 20,
      weight: "900",
      fill: l2Color === "#16a34a" ? "#14532d" : "#9a3412"
    });
    addText(
      gL2,
      x + w / 2,
      y + 48,
      "Orig: " + (o.l2Src || "AA:11") + "  →  Dest: " + (o.l2Dst || "R1:01"),
      {
        size: 19,
        weight: "700",
        mono: true,
        fill: "#111827"
      }
    );
    g.appendChild(gL2);

    // Capa 3 interior fija
    const gL3 = el("g", { class: "prop-packet-l3" });
    const ix = x + 16;
    const iy = y + 66;
    const iw = w - 32;
    const ih = h - 78;

    appendCleanCard(gL3, ix, iy, iw, ih, {
      rx: 10,
      fill: "#eff6ff",
      stroke: "#2563eb",
      strokeWidth: 2.8,
      shadow: false
    });
    addText(gL3, x + w / 2, iy + 22, o.l3Title || "CAPA 3 · IP (INTERIOR FIJO)", {
      size: 20,
      weight: "900",
      fill: "#1e3a8a"
    });
    addText(
      gL3,
      x + w / 2,
      iy + 48,
      (o.l3Src || "192.168.1.10") + " → " + (o.l3Dst || "192.168.2.20"),
      {
        size: 19,
        weight: "700",
        mono: true,
        fill: "#111827"
      }
    );
    g.appendChild(gL3);

    svg.appendChild(g);
    return { g: g, gL2: gL2, gL3: gL3 };
  }

  function drawArpTable2D(svg, opts) {
    const o = opts || {};
    const x = o.x || 130;
    const y = o.y || 380;
    const w = o.width || 370;
    const rows = o.rows || [];
    const accent = o.accent || "#2563eb";
    const rowH = 38;
    const headerH = 74;
    const totalH = headerH + Math.max(1, rows.length) * rowH + 10;

    const g = el("g", { class: "prop-arp-table" });

    appendCleanCard(g, x, y, w, totalH, {
      rx: 12,
      fill: "#ffffff",
      stroke: "#111827",
      strokeWidth: 3.0,
      shadowColor: "rgba(15, 23, 42, 0.11)"
    });

    // Barra superior de título
    const hdrFill = accent === "#2563eb" ? "#dbeafe" : accent === "#16a34a" ? "#dcfce7" : "#ffedd5";
    g.appendChild(
      el("rect", {
        x: x + 2,
        y: y + 2,
        width: w - 4,
        height: 36,
        rx: 10,
        fill: hdrFill
      })
    );
    g.appendChild(
      el("line", {
        x1: x + 2,
        y1: y + 38,
        x2: x + w - 2,
        y2: y + 38,
        stroke: accent,
        "stroke-width": 2.2
      })
    );
    addText(g, x + w / 2, y + 20, o.title || "Tabla ARP", {
      size: 20,
      weight: "900",
      fill: "#111827"
    });

    const colSplit = x + w * 0.56;
    addText(g, x + (w * 0.56) / 2, y + 56, "IP", {
      size: 19,
      weight: "900",
      fill: "#1e3a8a"
    });
    addText(g, colSplit + (w * 0.44) / 2, y + 56, "MAC", {
      size: 19,
      weight: "900",
      fill: "#9a3412"
    });
    g.appendChild(
      el("line", {
        x1: x + 8,
        y1: y + headerH,
        x2: x + w - 8,
        y2: y + headerH,
        stroke: "#cbd5e1",
        "stroke-width": 2
      })
    );
    g.appendChild(
      el("line", {
        x1: colSplit,
        y1: y + 40,
        x2: colSplit,
        y2: y + totalH - 6,
        stroke: "#cbd5e1",
        "stroke-width": 2
      })
    );

    const rowGroups = [];
    rows.forEach(function (r, idx) {
      const ry = y + headerH + idx * rowH + rowH / 2 + 2;
      const rg = el("g", { class: "prop-arp-row" });
      if (r.highlight) {
        rg.appendChild(
          el("rect", {
            x: x + 8,
            y: y + headerH + idx * rowH + 5,
            width: w - 16,
            height: rowH - 8,
            rx: 7,
            fill: "#fef08a"
          })
        );
      }
      addText(rg, x + (w * 0.56) / 2, ry, r.ip, {
        size: 19,
        weight: "700",
        mono: true,
        fill: "#111827"
      });
      addText(rg, colSplit + (w * 0.44) / 2, ry, r.mac, {
        size: 19,
        weight: "700",
        mono: true,
        fill: r.macColor || "#14532d"
      });
      g.appendChild(rg);
      rowGroups.push(rg);
    });

    svg.appendChild(g);
    return { g: g, rowGroups: rowGroups };
  }

  function drawRoutingTable2D(svg, opts) {
    const o = opts || {};
    const x = o.x || 760;
    const y = o.y || 140;
    const w = o.width || 430;
    const rows = o.rows || [];
    const rowH = 42;
    const headerH = 74;
    const totalH = headerH + Math.max(1, rows.length) * rowH + 10;

    const g = el("g", { class: "prop-routing-table" });

    appendCleanCard(g, x, y, w, totalH, {
      rx: 12,
      fill: "#ffffff",
      stroke: "#111827",
      strokeWidth: 3.0,
      shadowColor: "rgba(15, 23, 42, 0.11)"
    });

    g.appendChild(
      el("rect", {
        x: x + 2,
        y: y + 2,
        width: w - 4,
        height: 36,
        rx: 10,
        fill: "#ffedd5"
      })
    );
    g.appendChild(
      el("line", {
        x1: x + 2,
        y1: y + 38,
        x2: x + w - 2,
        y2: y + 38,
        stroke: "#f97316",
        "stroke-width": 2.2
      })
    );
    addText(g, x + w / 2, y + 20, o.title || "Tabla de Enrutamiento", {
      size: 20,
      weight: "900",
      fill: "#9a3412"
    });

    const colSplit = x + w * 0.60;
    addText(g, x + (w * 0.60) / 2, y + 56, "Red Destino", {
      size: 19,
      weight: "900",
      fill: "#1e3a8a"
    });
    addText(g, colSplit + (w * 0.40) / 2, y + 56, "Interfaz", {
      size: 19,
      weight: "900",
      fill: "#9a3412"
    });
    g.appendChild(
      el("line", {
        x1: x + 8,
        y1: y + headerH,
        x2: x + w - 8,
        y2: y + headerH,
        stroke: "#cbd5e1",
        "stroke-width": 2
      })
    );

    const rowGroups = [];
    const highlightRects = [];
    rows.forEach(function (r, idx) {
      const topY = y + headerH + idx * rowH + 4;
      const midY = topY + rowH / 2 - 2;
      const hl = el("rect", {
        x: x + 8,
        y: topY,
        width: w - 16,
        height: rowH - 8,
        rx: 8,
        fill: "#fef08a",
        stroke: "#16a34a",
        "stroke-width": 2.2
      });
      g.appendChild(hl);
      highlightRects.push(hl);

      const rg = el("g", { class: "prop-route-row" });
      addText(rg, x + (w * 0.60) / 2, midY, r.net, {
        size: 19,
        weight: "700",
        mono: true,
        fill: "#111827"
      });
      addText(rg, colSplit + (w * 0.40) / 2, midY, r.iface, {
        size: 19,
        weight: "700",
        mono: true,
        fill: "#14532d"
      });
      g.appendChild(rg);
      rowGroups.push(rg);
    });

    svg.appendChild(g);
    return { g: g, rowGroups: rowGroups, highlightRects: highlightRects };
  }

  function drawBroadcastWall2D(svg, opts) {
    const pfx = ensureHatchPatterns(svg);
    const o = opts || {};
    const x = o.x || 570;
    const y = o.y || 140;
    const h = o.height || 340;

    const g = el("g", { class: "prop-broadcast-wall" });
    appendCleanCard(g, x - 9, y, 18, h, {
      rx: 6,
      fill: "url(#" + pfx + "red)",
      stroke: "#dc2626",
      strokeWidth: 3.0,
      shadowColor: "rgba(220, 38, 38, 0.16)"
    });
    svg.appendChild(g);
    return { g: g };
  }

  window.CustomProps = {
    drawCard2D: drawCard2D,
    drawSubnetZone2D: drawSubnetZone2D,
    drawPC2D: drawPC2D,
    drawRouter2D: drawRouter2D,
    drawPacketEnvelope2D: drawPacketEnvelope2D,
    drawArpTable2D: drawArpTable2D,
    drawRoutingTable2D: drawRoutingTable2D,
    drawBroadcastWall2D: drawBroadcastWall2D
  };
})();
