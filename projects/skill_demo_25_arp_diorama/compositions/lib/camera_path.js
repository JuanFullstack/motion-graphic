/**
 * Interpolación determinista de cámara y estados por keyframes de tiempo t.
 */
window.CamLib = (function () {
  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function lerp(a, b, alpha) {
    return a + (b - a) * alpha;
  }

  function evalCamera(camera, keyframes, t) {
    if (!keyframes.length) return;
    if (t <= keyframes[0].t) {
      camera.position.set(...keyframes[0].pos);
      camera.lookAt(...keyframes[0].look);
      return;
    }
    const last = keyframes[keyframes.length - 1];
    if (t >= last.t) {
      camera.position.set(...last.pos);
      camera.lookAt(...last.look);
      return;
    }
    for (let i = 0; i < keyframes.length - 1; i++) {
      const a = keyframes[i];
      const b = keyframes[i + 1];
      if (t >= a.t && t <= b.t) {
        const k = smoothstep(a.t, b.t, t);
        camera.position.set(
          lerp(a.pos[0], b.pos[0], k),
          lerp(a.pos[1], b.pos[1], k),
          lerp(a.pos[2], b.pos[2], k)
        );
        camera.lookAt(
          lerp(a.look[0], b.look[0], k),
          lerp(a.look[1], b.look[1], k),
          lerp(a.look[2], b.look[2], k)
        );
        return;
      }
    }
  }

  function setupSceneRenderer(container, onReady) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdbeafe);

    const camera = new THREE.PerspectiveCamera(42, 1280 / 720, 0.1, 100);
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setSize(1280, 720);
    renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x94a3b8, 1.15);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfffbeb, 1.25);
    key.position.set(9, 14, 11);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    scene.add(key);

    onReady({ scene, camera, renderer });
    return { scene, camera, renderer };
  }

  return { smoothstep, lerp, evalCamera, setupSceneRenderer };
})();
