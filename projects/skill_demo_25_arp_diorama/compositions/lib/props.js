/**
 * Utilería 3D low-poly con contornos toon: árboles, edificio Tech Corp, router, PCs y sobre con etiquetas.
 */
window.PropsLib = (function () {
  function makeSignTexture(lines, bgColor, textColor, w, h) {
    const canvas = document.createElement("canvas");
    canvas.width = w || 512;
    canvas.height = h || 192;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = bgColor || "#0f172a";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);

    ctx.fillStyle = textColor || "#f8fafc";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const step = canvas.height / (lines.length + 1);
    lines.forEach((line, idx) => {
      ctx.font = line.font || "bold 44px Inter, sans-serif";
      ctx.fillStyle = line.color || textColor || "#f8fafc";
      ctx.fillText(line.text, canvas.width / 2, step * (idx + 1));
    });
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createTree(scale) {
    const T = window.ToonLib;
    const g = new THREE.Group();
    const trunk = T.makeOutlinedMesh(new THREE.CylinderGeometry(0.18, 0.25, 1.5, 8), 0x78350f, 1.1);
    trunk.position.y = 0.75;
    g.add(trunk);

    const crown1 = T.makeOutlinedMesh(new THREE.DodecahedronGeometry(0.95, 0), 0x16a34a, 1.07);
    crown1.position.y = 2.0;
    g.add(crown1);

    const crown2 = T.makeOutlinedMesh(new THREE.DodecahedronGeometry(0.65, 0), 0x22c55e, 1.08);
    crown2.position.set(0.35, 2.55, 0.1);
    g.add(crown2);

    if (scale) g.scale.setScalar(scale);
    return g;
  }

  function createDeskPC(accentHex, labelText) {
    const T = window.ToonLib;
    const g = new THREE.Group();
    const top = T.makeOutlinedMesh(new THREE.BoxGeometry(1.4, 0.1, 0.8), 0x94a3b8, 1.05);
    top.position.y = 0.75;
    g.add(top);

    [-0.58, 0.58].forEach((lx) => {
      const leg = T.makeOutlinedMesh(new THREE.BoxGeometry(0.1, 0.75, 0.65), 0x475569, 1.08);
      leg.position.set(lx, 0.375, 0);
      g.add(leg);
    });

    const screen = T.makeOutlinedMesh(new THREE.BoxGeometry(0.82, 0.56, 0.08), 0x1e293b, 1.08);
    screen.position.set(0, 1.12, -0.1);
    g.add(screen);

    const glowTex = makeSignTexture([{ text: labelText, font: "bold 62px monospace" }], "#0f172a", accentHex, 256, 160);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(0.72, 0.44),
      new THREE.MeshBasicMaterial({ map: glowTex })
    );
    face.position.set(0, 1.12, -0.055);
    g.add(face);
    return g;
  }

  function createRouter() {
    const T = window.ToonLib;
    const g = new THREE.Group();
    const body = T.makeOutlinedMesh(new THREE.BoxGeometry(1.5, 0.48, 0.9), 0x1e293b, 1.06);
    g.add(body);

    [-0.48, 0.48].forEach((ax) => {
      const ant = T.makeOutlinedMesh(new THREE.CylinderGeometry(0.04, 0.05, 0.65, 8), 0x94a3b8, 1.15);
      ant.position.set(ax, 0.52, -0.2);
      g.add(ant);
    });

    const ledMatG0 = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const ledG0 = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), ledMatG0);
    ledG0.position.set(-0.35, 0.02, 0.47);
    g.add(ledG0);

    const ledMatG1 = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
    const ledG1 = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), ledMatG1);
    ledG1.position.set(0.35, 0.02, 0.47);
    g.add(ledG1);

    g.userData.leds = { ledMatG0, ledMatG1 };
    return g;
  }

  function createEnvelope() {
    const T = window.ToonLib;
    const g = new THREE.Group();
    const base = T.makeOutlinedMesh(new THREE.BoxGeometry(1.2, 0.72, 0.22), 0xf8fafc, 1.06);
    g.add(base);

    // Etiqueta IP interna/inferior (no cambia)
    const ipTex = makeSignTexture([{ text: "IP: .10.10 -> .20.20", font: "bold 36px monospace" }], "#0284c7", "#ffffff", 512, 110);
    const ipPlate = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.24), new THREE.MeshBasicMaterial({ map: ipTex }));
    ipPlate.position.set(0, -0.16, 0.12);
    g.add(ipPlate);

    // Etiqueta MAC frontal (se despega y reemplaza)
    const macCanvas = document.createElement("canvas");
    macCanvas.width = 512;
    macCanvas.height = 110;
    const mCtx = macCanvas.getContext("2d");
    const macTex = new THREE.CanvasTexture(macCanvas);
    macTex.colorSpace = THREE.SRGBColorSpace;
    const macPlate = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.25, 0.04), new THREE.MeshBasicMaterial({ map: macTex }));
    macPlate.position.set(0, 0.15, 0.13);
    g.add(macPlate);

    function setMacLabel(text, bg) {
      mCtx.fillStyle = bg || "#f59e0b";
      mCtx.fillRect(0, 0, 512, 110);
      mCtx.strokeStyle = "#111827";
      mCtx.lineWidth = 8;
      mCtx.strokeRect(4, 4, 504, 102);
      mCtx.fillStyle = "#111827";
      mCtx.font = "bold 36px monospace";
      mCtx.textAlign = "center";
      mCtx.textBaseline = "middle";
      mCtx.fillText(text, 256, 55);
      macTex.needsUpdate = true;
    }

    setMacLabel("MAC: AA -> R1:11", "#fbbf24");
    g.userData.macPlate = macPlate;
    g.userData.setMacLabel = setMacLabel;
    return g;
  }

  function createBuilding() {
    const T = window.ToonLib;
    const g = new THREE.Group();

    // Pared trasera y pisos internos (Piso 1 y Piso 2)
    const backWall = T.makeOutlinedMesh(new THREE.BoxGeometry(8.4, 6.2, 0.3), 0xe2e8f0, 1.02);
    backWall.position.set(0, 3.1, -2.1);
    g.add(backWall);

    // Pared izquierda y derecha
    [-4.1, 4.1].forEach((wx) => {
      const side = T.makeOutlinedMesh(new THREE.BoxGeometry(0.28, 6.2, 4.2), 0xcbd5e1, 1.03);
      side.position.set(wx, 3.1, 0);
      g.add(side);
    });

    // Losa Piso 1, Losa divisoria (Piso 2) y Techo
    const floor1 = T.makeOutlinedMesh(new THREE.BoxGeometry(8.4, 0.24, 4.3), 0x334155, 1.02);
    floor1.position.set(0, 0.12, 0);
    g.add(floor1);

    const floor2 = T.makeOutlinedMesh(new THREE.BoxGeometry(8.4, 0.28, 4.3), 0x475569, 1.02);
    floor2.position.set(0, 3.05, 0);
    g.add(floor2);

    const roof = T.makeOutlinedMesh(new THREE.BoxGeometry(8.9, 0.36, 4.7), 0xb91c1c, 1.02);
    roof.position.set(0, 6.32, 0);
    g.add(roof);

    // Cartel superior TECH CORP
    const signTex = makeSignTexture([{ text: "TECH CORP", font: "bold 76px Inter, sans-serif" }], "#0f172a", "#38bdf8", 512, 140);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.85, 0.24), new THREE.MeshBasicMaterial({ map: signTex }));
    sign.position.set(0, 6.95, 1.2);
    T.addOutline(sign, 1.04);
    g.add(sign);

    // Fachada frontal desmontable (para corte transversal desde afuera)
    const facade = new THREE.Group();
    const frontWall = T.makeOutlinedMesh(new THREE.BoxGeometry(8.36, 6.1, 0.22), 0xf1f5f9, 1.02);
    frontWall.position.set(0, 3.1, 2.05);
    facade.add(frontWall);

    // Puerta y ventanas en fachada
    const door = T.makeOutlinedMesh(new THREE.BoxGeometry(1.2, 1.8, 0.12), 0x78350f, 1.05, false);
    door.position.set(0, 0.95, 2.15);
    facade.add(door);

    [-2.5, 2.5].forEach((wx) => {
      [1.6, 4.5].forEach((wy) => {
        const win = T.makeOutlinedMesh(new THREE.BoxGeometry(1.5, 1.1, 0.12), 0x38bdf8, 1.04, false);
        win.position.set(wx, wy, 2.15);
        facade.add(win);
      });
    });

    g.add(facade);
    g.userData.facade = facade;
    return g;
  }

  return { createTree, createDeskPC, createRouter, createEnvelope, createBuilding };
})();
