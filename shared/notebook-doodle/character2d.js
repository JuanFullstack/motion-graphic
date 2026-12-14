/**
 * Char2DLib — Personajes 2D articulados estilo cuaderno/doodle (monigote + mini robot).
 * Cero 3D · 100% determinista · Poses puras en función del tiempo t.
 */
(function (global) {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";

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

  function buildMouthPath(mood) {
    switch (mood) {
      case "happy":
        return "M -13 6 Q 0 21 13 6 Z";
      case "wow":
        return "M -7 8 A 7 9 0 1 0 7 8 A 7 9 0 1 0 -7 8";
      case "sad":
        return "M -12 16 Q 0 5 12 16";
      case "think":
        return "M -10 11 L 10 9";
      case "talk":
        return "M -11 7 Q 0 18 11 7 Q 0 12 -11 7 Z";
      default:
        return "M -11 9 Q 0 17 11 9";
    }
  }

  /**
   * Crea un monigote 2D expresivo estilo cuaderno (como el ingeniero con casco de la referencia).
   * Accesorios soportados: hat = "hardhat" | "cap" | "crown" | "grad" | "none", glasses = true|false
   */
  function createStickFigure(svg, opts) {
    const o = Object.assign(
      {
        id: "",
        x: 200,
        y: 680,
        scale: 1,
        ink: "#111827",
        accent: "#f97316",
        hat: "hardhat",
        glasses: false
      },
      opts || {}
    );

    const root = svgEl("g", {
      id: o.id || "",
      transform: `translate(${o.x}, ${o.y}) scale(${o.scale})`
    });
    if (!o.id) root.removeAttribute("id");

    const animWrap = svgEl("g", { class: "nb-anim-inner" });
    const body = svgEl("g");
    animWrap.appendChild(body);
    root.appendChild(animWrap);

    // Piernas
    const legL = svgEl("path", {
      d: "M -18 58 L -34 134 L -50 134",
      fill: "none",
      stroke: o.ink,
      "stroke-width": 6,
      "stroke-linecap": "round",
      "stroke-linejoin": "round"
    });
    const legR = svgEl("path", {
      d: "M 18 58 L 34 134 L 50 134",
      fill: "none",
      stroke: o.ink,
      "stroke-width": 6,
      "stroke-linecap": "round",
      "stroke-linejoin": "round"
    });
    body.appendChild(legL);
    body.appendChild(legR);

    // Torso blanco redondeado estilo doodle
    const torso = svgEl("path", {
      d: "M -34 -8 C -42 28, -32 64, 0 64 C 32 64, 42 28, 34 -8 C 28 -26, -28 -26, -34 -8 Z",
      fill: "#ffffff",
      stroke: o.ink,
      "stroke-width": 4.8,
      "stroke-linejoin": "round"
    });
    body.appendChild(torso);

    // Brazo izquierdo (pivote hombro en -32, -2)
    const armL = svgEl("g", { transform: "translate(-32, -2)" });
    armL.appendChild(
      svgEl("path", {
        d: "M 0 0 L -34 32 L -18 58",
        fill: "none",
        stroke: o.ink,
        "stroke-width": 5.6,
        "stroke-linecap": "round",
        "stroke-linejoin": "round"
      })
    );
    armL.appendChild(svgEl("circle", { cx: -18, cy: 58, r: 9, fill: "#ffffff", stroke: o.ink, "stroke-width": 4 }));
    body.appendChild(armL);

    // Brazo derecho (pivote hombro en 32, -2)
    const armR = svgEl("g", { transform: "translate(32, -2)" });
    armR.appendChild(
      svgEl("path", {
        d: "M 0 0 L 38 24 L 52 -6",
        fill: "none",
        stroke: o.ink,
        "stroke-width": 5.6,
        "stroke-linecap": "round",
        "stroke-linejoin": "round"
      })
    );
    armR.appendChild(svgEl("circle", { cx: 52, cy: -6, r: 9, fill: "#ffffff", stroke: o.ink, "stroke-width": 4 }));
    body.appendChild(armR);

    // Cabeza (pivote cuello en 0, -24)
    const head = svgEl("g", { transform: "translate(0, -68)" });
    head.appendChild(
      svgEl("circle", {
        cx: 0,
        cy: 0,
        r: 44,
        fill: "#ffffff",
        stroke: o.ink,
        "stroke-width": 4.8
      })
    );

    // Ojos
    head.appendChild(svgEl("circle", { cx: -15, cy: -7, r: 10, fill: "#ffffff", stroke: o.ink, "stroke-width": 3.4 }));
    head.appendChild(svgEl("circle", { cx: 15, cy: -7, r: 10, fill: "#ffffff", stroke: o.ink, "stroke-width": 3.4 }));
    const pupilL = svgEl("circle", { cx: -14, cy: -7, r: 4.2, fill: o.ink });
    const pupilR = svgEl("circle", { cx: 16, cy: -7, r: 4.2, fill: o.ink });
    head.appendChild(pupilL);
    head.appendChild(pupilR);

    if (o.glasses) {
      head.appendChild(svgEl("rect", { x: -30, y: -19, width: 26, height: 22, rx: 6, fill: "none", stroke: o.ink, "stroke-width": 3.2 }));
      head.appendChild(svgEl("rect", { x: 4, y: -19, width: 26, height: 22, rx: 6, fill: "none", stroke: o.ink, "stroke-width": 3.2 }));
      head.appendChild(svgEl("line", { x1: -4, y1: -8, x2: 4, y2: -8, stroke: o.ink, "stroke-width": 3.2 }));
    }

    // Boca
    const mouth = svgEl("path", {
      d: buildMouthPath("happy"),
      fill: o.ink,
      stroke: o.ink,
      "stroke-width": 3.2,
      "stroke-linecap": "round",
      "stroke-linejoin": "round"
    });
    head.appendChild(mouth);

    // Accesorio de cabeza
    const hatGroup = svgEl("g");
    if (o.hat === "hardhat") {
      hatGroup.appendChild(
        svgEl("path", {
          d: "M -46 -22 C -46 -62, 46 -62, 46 -22 Z",
          fill: o.accent,
          stroke: o.ink,
          "stroke-width": 4.4,
          "stroke-linejoin": "round"
        })
      );
      hatGroup.appendChild(
        svgEl("rect", {
          x: -9,
          y: -57,
          width: 18,
          height: 35,
          rx: 5,
          fill: "#ffffff",
          stroke: o.ink,
          "stroke-width": 3.6
        })
      );
      hatGroup.appendChild(
        svgEl("path", {
          d: "M -58 -22 Q 0 -14 58 -22 Q 56 -12 0 -10 Q -56 -12 -58 -22 Z",
          fill: o.accent,
          stroke: o.ink,
          "stroke-width": 4.2,
          "stroke-linejoin": "round"
        })
      );
    } else if (o.hat === "crown") {
      hatGroup.appendChild(
        svgEl("path", {
          d: "M -30 -34 L -36 -66 L -12 -50 L 0 -72 L 12 -50 L 36 -66 L 30 -34 Z",
          fill: "#facc15",
          stroke: o.ink,
          "stroke-width": 4,
          "stroke-linejoin": "round"
        })
      );
    } else if (o.hat === "grad") {
      hatGroup.appendChild(
        svgEl("polygon", {
          points: "0,-72 52,-52 0,-34 -52,-52",
          fill: "#1e293b",
          stroke: o.ink,
          "stroke-width": 3.8
        })
      );
      hatGroup.appendChild(
        svgEl("path", {
          d: "M 42 -48 L 46 -20",
          stroke: "#facc15",
          "stroke-width": 3.8,
          "stroke-linecap": "round"
        })
      );
    }
    head.appendChild(hatGroup);
    body.appendChild(head);

    svg.appendChild(root);

    return {
      kind: "stick",
      root,
      g: root,
      baseX: o.x,
      baseY: o.y,
      baseScale: o.scale,
      rig: { body, head, armL, armR, legL, legR, pupilL, pupilR, mouth, hatGroup }
    };
  }

  /**
   * Crea un mini robot 2D estilo cuaderno (como el robot saludando sobre el manual en la referencia).
   */
  function createMiniRobot(svg, opts) {
    const o = Object.assign(
      {
        id: "",
        x: 470,
        y: 450,
        scale: 1,
        ink: "#111827",
        accent: "#2563eb",
        screenBg: "#bfdbfe"
      },
      opts || {}
    );

    const root = svgEl("g", {
      id: o.id || "",
      transform: `translate(${o.x}, ${o.y}) scale(${o.scale})`
    });
    if (!o.id) root.removeAttribute("id");

    const animWrap = svgEl("g", { class: "nb-anim-inner" });
    const body = svgEl("g");
    animWrap.appendChild(body);
    root.appendChild(animWrap);

    // Piernas
    body.appendChild(svgEl("line", { x1: -18, y1: 52, x2: -18, y2: 88, stroke: o.ink, "stroke-width": 5.5, "stroke-linecap": "round" }));
    body.appendChild(svgEl("line", { x1: 18, y1: 52, x2: 18, y2: 88, stroke: o.ink, "stroke-width": 5.5, "stroke-linecap": "round" }));
    body.appendChild(svgEl("ellipse", { cx: -20, cy: 90, rx: 14, ry: 6, fill: o.ink }));
    body.appendChild(svgEl("ellipse", { cx: 20, cy: 90, rx: 14, ry: 6, fill: o.ink }));

    // Brazo izquierdo (saludando hacia arriba)
    const armL = svgEl("g", { transform: "translate(-34, 6)" });
    armL.appendChild(
      svgEl("path", {
        d: "M 0 0 L -26 -24 L -34 -56",
        fill: "none",
        stroke: o.ink,
        "stroke-width": 5.2,
        "stroke-linecap": "round",
        "stroke-linejoin": "round"
      })
    );
    armL.appendChild(svgEl("circle", { cx: -34, cy: -58, r: 9, fill: "#ffffff", stroke: o.ink, "stroke-width": 4 }));
    body.appendChild(armL);

    // Brazo derecho
    const armR = svgEl("g", { transform: "translate(34, 6)" });
    armR.appendChild(
      svgEl("path", {
        d: "M 0 0 L 28 18 L 22 46",
        fill: "none",
        stroke: o.ink,
        "stroke-width": 5.2,
        "stroke-linecap": "round",
        "stroke-linejoin": "round"
      })
    );
    armR.appendChild(svgEl("circle", { cx: 22, cy: 48, r: 8, fill: "#ffffff", stroke: o.ink, "stroke-width": 4 }));
    body.appendChild(armR);

    // Cuerpo cuadrado redondeado
    body.appendChild(
      svgEl("rect", {
        x: -36,
        y: -12,
        width: 72,
        height: 66,
        rx: 14,
        fill: "#ffffff",
        stroke: o.ink,
        "stroke-width": 4.6
      })
    );
    // Pantalla pecho + onda
    body.appendChild(
      svgEl("rect", {
        x: -22,
        y: 0,
        width: 44,
        height: 24,
        rx: 6,
        fill: o.screenBg,
        stroke: o.ink,
        "stroke-width": 3.2
      })
    );
    const screenWave = svgEl("path", {
      d: "M -16 12 L -8 7 L 0 16 L 8 8 L 16 13",
      fill: "none",
      stroke: o.accent,
      "stroke-width": 3,
      "stroke-linecap": "round",
      "stroke-linejoin": "round"
    });
    body.appendChild(screenWave);
    // 3 botones LED
    body.appendChild(svgEl("circle", { cx: -14, cy: 38, r: 3.5, fill: o.ink }));
    body.appendChild(svgEl("circle", { cx: 0, cy: 38, r: 3.5, fill: o.accent }));
    body.appendChild(svgEl("circle", { cx: 14, cy: 38, r: 3.5, fill: o.ink }));

    // Cabeza cuadrada redondeada
    const head = svgEl("g", { transform: "translate(0, -56)" });
    // Antena
    const antenna = svgEl("g", { transform: "translate(0, -34)" });
    antenna.appendChild(svgEl("line", { x1: 0, y1: 0, x2: 0, y2: -22, stroke: o.ink, "stroke-width": 4.4, "stroke-linecap": "round" }));
    antenna.appendChild(svgEl("circle", { cx: 0, cy: -26, r: 8.5, fill: o.accent, stroke: o.ink, "stroke-width": 3.6 }));
    head.appendChild(antenna);

    head.appendChild(
      svgEl("rect", {
        x: -46,
        y: -34,
        width: 92,
        height: 70,
        rx: 20,
        fill: "#ffffff",
        stroke: o.ink,
        "stroke-width": 4.8
      })
    );
    // Ojos
    head.appendChild(svgEl("circle", { cx: -18, cy: -4, r: 12, fill: "#ffffff", stroke: o.ink, "stroke-width": 3.5 }));
    head.appendChild(svgEl("circle", { cx: 18, cy: -4, r: 12, fill: "#ffffff", stroke: o.ink, "stroke-width": 3.5 }));
    const pupilL = svgEl("circle", { cx: -18, cy: -4, r: 4.8, fill: o.ink });
    const pupilR = svgEl("circle", { cx: 18, cy: -4, r: 4.8, fill: o.ink });
    head.appendChild(pupilL);
    head.appendChild(pupilR);

    const mouth = svgEl("path", {
      d: buildMouthPath("happy"),
      fill: o.ink,
      stroke: o.ink,
      "stroke-width": 3.2,
      "stroke-linecap": "round",
      "stroke-linejoin": "round"
    });
    head.appendChild(mouth);
    body.appendChild(head);

    svg.appendChild(root);

    return {
      kind: "robot",
      root,
      g: root,
      baseX: o.x,
      baseY: o.y,
      baseScale: o.scale,
      rig: { body, head, antenna, armL, armR, pupilL, pupilR, mouth, screenWave }
    };
  }

  function setExpression(ch, mood) {
    if (!ch || !ch.rig || !ch.rig.mouth) return;
    ch.rig.mouth.setAttribute("d", buildMouthPath(mood));
    ch.rig.mouth.setAttribute("fill", mood === "happy" || mood === "talk" ? "#111827" : "none");
  }

  function setLook(ch, dx, dy) {
    if (!ch || !ch.rig) return;
    const ox = Math.max(-4, Math.min(4, dx || 0));
    const oy = Math.max(-4, Math.min(4, dy || 0));
    const baseLx = ch.kind === "robot" ? -18 : -15;
    const baseRx = ch.kind === "robot" ? 18 : 15;
    const baseY = ch.kind === "robot" ? -4 : -7;
    ch.rig.pupilL.setAttribute("cx", String(baseLx + ox));
    ch.rig.pupilL.setAttribute("cy", String(baseY + oy));
    ch.rig.pupilR.setAttribute("cx", String(baseRx + ox));
    ch.rig.pupilR.setAttribute("cy", String(baseY + oy));
  }

  /**
   * Anima el personaje de forma 100% determinista a partir del tiempo local t.
   * poseName: "idle" | "wave" | "pointR" | "celebrate" | "talk" | "think"
   */
  function applyPose(ch, t, poseName, phase) {
    if (!ch || !ch.rig) return;
    const p = phase || 0;
    const bob = Math.sin(t * 3.8 + p) * 3.5;
    const headTilt = Math.sin(t * 2.4 + p) * 3.0;
    ch.rig.body.setAttribute("transform", `translate(0, ${bob.toFixed(2)})`);

    const headBaseY = ch.kind === "robot" ? -56 : -68;
    ch.rig.head.setAttribute("transform", `translate(0, ${headBaseY}) rotate(${headTilt.toFixed(2)})`);

    if (ch.rig.antenna) {
      const antRot = Math.sin(t * 6.5 + p) * 10;
      ch.rig.antenna.setAttribute("transform", `translate(0, -34) rotate(${antRot.toFixed(2)})`);
    }

    const shX = ch.kind === "robot" ? 34 : 32;
    const shY = ch.kind === "robot" ? 6 : -2;
    let rotL = Math.sin(t * 3.0 + p) * 5;
    let rotR = -Math.sin(t * 3.0 + p) * 5;

    if (poseName === "wave") {
      rotL = Math.sin(t * 11 + p) * 16;
      rotR = -12 + Math.sin(t * 3 + p) * 4;
    } else if (poseName === "celebrate") {
      rotL = 22 + Math.sin(t * 10 + p) * 14;
      rotR = -48 + Math.sin(t * 10 + p) * 14;
    } else if (poseName === "pointR") {
      rotR = -32 + Math.sin(t * 6 + p) * 4;
    } else if (poseName === "talk") {
      rotL = Math.sin(t * 7 + p) * 10;
      rotR = -15 + Math.cos(t * 6.5 + p) * 12;
      const talkOpen = Math.sin(t * 14 + p) > 0.15;
      setExpression(ch, talkOpen ? "talk" : "happy");
    }

    ch.rig.armL.setAttribute("transform", `translate(${-shX}, ${shY}) rotate(${rotL.toFixed(2)})`);
    ch.rig.armR.setAttribute("transform", `translate(${shX}, ${shY}) rotate(${rotR.toFixed(2)})`);
  }

  global.Char2DLib = {
    createStickFigure,
    createMiniRobot,
    setExpression,
    setLook,
    applyPose
  };
})(window);
