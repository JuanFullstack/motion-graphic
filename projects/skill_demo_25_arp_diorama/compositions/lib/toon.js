/**
 * Utilidades Three.js estilo maqueta / cel-shaded con contorno negro.
 */
window.ToonLib = (function () {
  let sharedGradient = null;

  function getGradientMap() {
    if (sharedGradient) return sharedGradient;
    const colors = new Uint8Array([95, 175, 255]);
    const tex = new THREE.DataTexture(colors, 3, 1, THREE.RedFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    sharedGradient = tex;
    return tex;
  }

  function makeToonMaterial(colorHex) {
    return new THREE.MeshToonMaterial({
      color: colorHex,
      gradientMap: getGradientMap()
    });
  }

  function addOutline(mesh, scaleFactor, outlineColor) {
    const mat = new THREE.MeshBasicMaterial({
      color: outlineColor || 0x111827,
      side: THREE.BackSide
    });
    const outline = new THREE.Mesh(mesh.geometry, mat);
    outline.scale.setScalar(scaleFactor || 1.06);
    mesh.add(outline);
    return outline;
  }

  function makeOutlinedMesh(geometry, colorHex, outlineScale, castShadow) {
    const mesh = new THREE.Mesh(geometry, makeToonMaterial(colorHex));
    if (castShadow !== false) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    addOutline(mesh, outlineScale || 1.06);
    return mesh;
  }

  function createDioramaBase(radius) {
    const group = new THREE.Group();
    const r = radius || 11;

    // Borde de madera / tierra
    const wood = makeOutlinedMesh(new THREE.CylinderGeometry(r, r * 0.98, 1.8, 36), 0x8b5a2b, 1.015, false);
    wood.position.y = -0.95;
    wood.receiveShadow = true;
    group.add(wood);

    // Disco de pasto verde
    const grass = makeOutlinedMesh(new THREE.CylinderGeometry(r * 0.99, r * 0.99, 0.28, 36), 0x65a30d, 1.01, false);
    grass.position.y = -0.05;
    grass.receiveShadow = true;
    group.add(grass);

    // Piedritas low-poly deterministas
    const stoneGeo = new THREE.DodecahedronGeometry(0.24, 0);
    const coords = [
      [-6.5, 4.2], [-4.1, 6.8], [5.8, 5.1], [7.2, -2.8], [-7.4, -3.5], [2.4, 7.6]
    ];
    coords.forEach(([x, z], idx) => {
      const s = makeOutlinedMesh(stoneGeo, 0x94a3b8, 1.12, true);
      s.position.set(x, 0.08, z);
      s.scale.set(1.1, 0.55, 0.9);
      s.rotation.y = idx * 0.9;
      group.add(s);
    });

    return group;
  }

  return { makeToonMaterial, addOutline, makeOutlinedMesh, createDioramaBase };
})();
