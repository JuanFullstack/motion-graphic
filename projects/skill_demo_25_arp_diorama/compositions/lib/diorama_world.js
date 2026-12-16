/**
 * Arma el mundo persistente 3D (diorama + edificio + Bit + Byte + Router + sobre + onda ARP).
 */
window.DioramaWorld = (function () {
  function buildWorld(scene) {
    const T = window.ToonLib;
    const C = window.CharLib;
    const P = window.PropsLib;

    const world = new THREE.Group();
    scene.add(world);

    // Base circular tipo maqueta
    world.add(T.createDioramaBase(12.5));

    // Árboles low-poly alrededor del edificio
    const treePositions = [
      [-6.8, 2.2, 1.1],
      [-5.9, -3.4, 0.9],
      [6.4, 2.6, 1.05],
      [6.2, -3.2, 0.85]
    ];
    treePositions.forEach(([x, z, s]) => {
      const tr = P.createTree(s);
      tr.position.set(x, 0, z);
      world.add(tr);
    });

    // Edificio TECH CORP en el centro
    const building = P.createBuilding();
    world.add(building);

    // Piso 1 (Ventas - y = 0.24): Escritorio + PC de Bit + Bit
    const desk1 = P.createDeskPC("#38bdf8", ".10.10");
    desk1.position.set(-2.4, 0.24, -0.4);
    world.add(desk1);

    const bit = C.createToonCharacter({ shirtColor: 0x2563eb, hairColor: "#451a03" });
    bit.position.set(-0.9, 0.24, 0.45);
    world.add(bit);

    // Piso 2 (Ingeniería - y = 3.19): Escritorio + PC de Byte + Byte
    const desk2 = P.createDeskPC("#4ade80", ".20.20");
    desk2.position.set(2.3, 3.19, -0.4);
    world.add(desk2);

    const byte = C.createToonCharacter({ shirtColor: 0x7c3aed, hairColor: "#9ca3af" });
    byte.position.set(0.8, 3.19, 0.45);
    world.add(byte);

    // Rack técnico bajo en Piso 1 + Router completo arriba bien visible
    const rackBase = T.makeOutlinedMesh(new THREE.BoxGeometry(1.7, 1.0, 1.1), 0x334155, 1.03);
    rackBase.position.set(2.4, 0.74, -0.2);
    world.add(rackBase);

    const router = P.createRouter();
    router.position.set(2.4, 1.48, -0.2);
    world.add(router);

    const routerTop = P.createRouter();
    routerTop.position.set(-2.2, 3.45, -0.2);
    world.add(routerTop);

    // Tubo/cable vertical luminoso conectando los dos pisos a través de la losa
    const cableMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8), cableMat);
    cable.position.set(0, 1.85, -1.2);
    world.add(cable);

    // Sobre 3D con IP y etiqueta MAC intercambiable
    const envelope = P.createEnvelope();
    envelope.position.set(-0.2, 1.4, 0.9);
    envelope.visible = false;
    world.add(envelope);

    // Onda ARP Broadcast (anillo expansivo)
    const waveMat = new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide
    });
    const waveRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.68, 28), waveMat);
    waveRing.rotation.x = -Math.PI / 2;
    waveRing.position.set(-0.9, 1.35, 0.45);
    waveRing.visible = false;
    world.add(waveRing);

    // Señal de bloqueo (X roja 3D)
    const blockGroup = new THREE.Group();
    const barGeo = new THREE.BoxGeometry(1.1, 0.2, 0.16);
    const bar1 = T.makeOutlinedMesh(barGeo, 0xef4444, 1.08, false);
    bar1.rotation.z = Math.PI / 4;
    const bar2 = T.makeOutlinedMesh(barGeo, 0xef4444, 1.08, false);
    bar2.rotation.z = -Math.PI / 4;
    blockGroup.add(bar1, bar2);
    blockGroup.position.set(0, 2.7, 0.8);
    blockGroup.visible = false;
    world.add(blockGroup);

    // Etiqueta de respuesta ARP con texto legible "MAC: R1:11"
    const repCanvas = document.createElement("canvas");
    repCanvas.width = 256;
    repCanvas.height = 96;
    const rCtx = repCanvas.getContext("2d");
    rCtx.fillStyle = "#22c55e";
    rCtx.fillRect(0, 0, 256, 96);
    rCtx.strokeStyle = "#111827";
    rCtx.lineWidth = 8;
    rCtx.strokeRect(4, 4, 248, 88);
    rCtx.fillStyle = "#052e16";
    rCtx.font = "bold 36px monospace";
    rCtx.textAlign = "center";
    rCtx.textBaseline = "middle";
    rCtx.fillText("MAC: R1:11", 128, 48);
    const repTex = new THREE.CanvasTexture(repCanvas);
    repTex.colorSpace = THREE.SRGBColorSpace;
    const replyBadge = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.56, 0.14),
      new THREE.MeshBasicMaterial({ map: repTex })
    );
    T.addOutline(replyBadge, 1.06);
    replyBadge.position.set(1.2, 2.25, 0.6);
    replyBadge.visible = false;
    world.add(replyBadge);

    return {
      world,
      building,
      facade: building.userData.facade,
      bit,
      byte,
      router,
      routerTop,
      envelope,
      waveRing,
      waveMat,
      blockGroup,
      replyBadge,
      cableMat
    };
  }

  function applyIdleLife(charGroup, t, phaseOffset) {
    const C = window.CharLib;
    const rig = charGroup.userData.rig;
    const cy = (t + (phaseOffset || 0)) % 3.4;
    if (cy > 3.18 && cy < 3.34) {
      C.setExpression(charGroup, "blink");
    }
    rig.torso.position.y = 0.72 + Math.sin((t + (phaseOffset || 0)) * 2.4) * 0.015;
  }

  return { buildWorld, applyIdleLife };
})();
