/**
 * Fábrica de muñequitos 3D toon estilo referencia (cabeza grande, botones, extremidades articuladas).
 */
window.CharLib = (function () {
  function drawFace(ctx, expr) {
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = "#fde68a";
    ctx.fillRect(0, 0, 256, 256);

    // Pelo superior (flequillo redondeado)
    ctx.fillStyle = ctx._hairColor || "#451a03";
    ctx.beginPath();
    ctx.arc(128, 86, 110, Math.PI, 0, false);
    ctx.fill();

    // Ojos y cejas
    ctx.strokeStyle = "#111827";
    ctx.fillStyle = "#111827";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";

    if (expr === "blink") {
      ctx.beginPath();
      ctx.moveTo(82, 132);
      ctx.lineTo(106, 132);
      ctx.moveTo(150, 132);
      ctx.lineTo(174, 132);
      ctx.stroke();
    } else if (expr === "happy") {
      // Ojos > < felices como la referencia
      ctx.beginPath();
      ctx.moveTo(80, 122);
      ctx.lineTo(102, 132);
      ctx.lineTo(80, 142);
      ctx.moveTo(176, 122);
      ctx.lineTo(154, 132);
      ctx.lineTo(176, 142);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(94, 132, 9, 0, Math.PI * 2);
      ctx.arc(162, 132, 9, 0, Math.PI * 2);
      ctx.fill();
      if (expr === "wow") {
        ctx.beginPath();
        ctx.moveTo(78, 112);
        ctx.lineTo(108, 108);
        ctx.moveTo(148, 108);
        ctx.lineTo(178, 112);
        ctx.stroke();
      }
    }

    // Boca
    ctx.beginPath();
    if (expr === "wow" || expr === "shout") {
      ctx.fillStyle = "#991b1b";
      ctx.ellipse(128, 174, expr === "shout" ? 18 : 11, expr === "shout" ? 20 : 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (expr === "happy") {
      ctx.fillStyle = "#991b1b";
      ctx.arc(128, 162, 22, 0, Math.PI, false);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.arc(128, 166, 16, 0.15 * Math.PI, 0.85 * Math.PI, false);
      ctx.stroke();
    }
  }

  function createToonCharacter(opts) {
    const T = window.ToonLib;
    const shirtColor = opts.shirtColor || 0x2563eb;
    const hairColor = opts.hairColor || "#451a03";
    const group = new THREE.Group();

    // Canvas facial
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx._hairColor = hairColor;
    drawFace(ctx, "normal");
    const faceTex = new THREE.CanvasTexture(canvas);
    faceTex.colorSpace = THREE.SRGBColorSpace;

    // Piernas (pivote en cadera y = 0.72)
    const legGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.72, 10);
    legGeo.translate(0, -0.36, 0);
    const footGeo = new THREE.BoxGeometry(0.18, 0.07, 0.26);

    const legL = new THREE.Group();
    legL.position.set(-0.16, 0.72, 0);
    legL.add(T.makeOutlinedMesh(legGeo, 0x1e293b, 1.12));
    const footL = T.makeOutlinedMesh(footGeo, 0x1e293b, 1.1);
    footL.position.set(0, -0.7, 0.05);
    legL.add(footL);
    group.add(legL);

    const legR = new THREE.Group();
    legR.position.set(0.16, 0.72, 0);
    legR.add(T.makeOutlinedMesh(legGeo, 0x1e293b, 1.12));
    const footR = T.makeOutlinedMesh(footGeo, 0x1e293b, 1.1);
    footR.position.set(0, -0.7, 0.05);
    legR.add(footR);
    group.add(legR);

    // Torso cápsula
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 0.72, 0);
    const body = T.makeOutlinedMesh(new THREE.CapsuleGeometry(0.32, 0.44, 8, 16), shirtColor, 1.07);
    body.position.y = 0.46;
    torsoGroup.add(body);

    // 3 botones al frente
    const btnGeo = new THREE.SphereGeometry(0.035, 8, 8);
    [0.32, 0.48, 0.64].forEach((by) => {
      const btn = T.makeOutlinedMesh(btnGeo, 0x1e293b, 1.15, false);
      btn.position.set(0, by, 0.31);
      torsoGroup.add(btn);
    });

    // Brazos articulados desde hombros
    const armGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.62, 10);
    armGeo.translate(0, -0.31, 0);
    const handGeo = new THREE.SphereGeometry(0.08, 10, 10);

    const armL = new THREE.Group();
    armL.position.set(-0.36, 0.76, 0);
    armL.add(T.makeOutlinedMesh(armGeo, shirtColor, 1.14));
    const handL = T.makeOutlinedMesh(handGeo, 0xfde68a, 1.15);
    handL.position.y = -0.62;
    armL.add(handL);
    torsoGroup.add(armL);

    const armR = new THREE.Group();
    armR.position.set(0.36, 0.76, 0);
    armR.add(T.makeOutlinedMesh(armGeo, shirtColor, 1.14));
    const handR = T.makeOutlinedMesh(handGeo, 0xfde68a, 1.15);
    handR.position.y = -0.62;
    armR.add(handR);
    torsoGroup.add(armR);

    // Cabeza esférica grande con textura facial al frente
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.94, 0);

    const headMat = new THREE.MeshToonMaterial({ map: faceTex });
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.44, 24, 24), headMat);
    headMesh.castShadow = true;
    headMesh.rotation.y = -Math.PI / 2;
    T.addOutline(headMesh, 1.055);
    headMesh.position.y = 0.44;
    headPivot.add(headMesh);
    torsoGroup.add(headPivot);

    group.add(torsoGroup);

    group.userData.rig = {
      torso: torsoGroup,
      head: headPivot,
      armL,
      armR,
      legL,
      legR,
      _ctx: ctx,
      _tex: faceTex,
      _lastExpr: "normal"
    };
    return group;
  }

  function setExpression(charGroup, expr) {
    const rig = charGroup.userData.rig;
    if (!rig || rig._lastExpr === expr) return;
    drawFace(rig._ctx, expr);
    rig._tex.needsUpdate = true;
    rig._lastExpr = expr;
  }

  return { createToonCharacter, setExpression };
})();
