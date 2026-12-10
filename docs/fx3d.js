/* Efectos 3D con Three.js: balotas de bingo.
   - lobby(el): balotas que flotan y siguen el mouse/dedo; al tocarlas giran.
   - ball(): una balota que cae y gira cada vez que se canta una palabra.
   Si el navegador no soporta WebGL, window.FX queda sin definir y la app usa la versión 2D. */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const COLORS = ['#FFC93C', '#E63946', '#0FA36B', '#3A86FF', '#FF5D8F', '#7D4FD1'];
const INK = '#1B1840';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function supportsWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

// Textura equirectangular: color de la balota + círculo blanco con el texto
function ballTexture(color, big, small) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = color; g.fillRect(0, 0, 1024, 512);
  // franjas como una balota real
  g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, 70, 1024, 18); g.fillRect(0, 424, 1024, 18);
  for (const cx of [256, 768]) {   // dos caras con etiqueta
    g.beginPath(); g.arc(cx, 256, 150, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
    g.lineWidth = 10; g.strokeStyle = INK; g.stroke();
    g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (small) {
      g.font = '120px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
      g.fillText(big, cx, 220);
      let size = 46; g.font = `800 ${size}px "Bricolage Grotesque", sans-serif`;
      while (g.measureText(small).width > 250 && size > 22) { size -= 2; g.font = `800 ${size}px "Bricolage Grotesque", sans-serif`; }
      g.fillText(small, cx, 330);
    } else {
      g.font = '170px "Bagel Fat One", sans-serif'; g.fillText(big, cx, 270);
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function makeBall(color, big, small, radius = 1) {
  const mat = new THREE.MeshStandardMaterial({ map: ballTexture(color, big, small), roughness: .32, metalness: .05 });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 32), mat);
  return mesh;
}
// en SphereGeometry la etiqueta u=0.25 ya mira hacia +z (la cámara) con rotation.y = 0
const FACE = 0;

function setup(el, fov = 35) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, .1, 100);
  scene.add(new THREE.HemisphereLight('#ffffff', '#2A3590', 1.6));
  const key = new THREE.DirectionalLight('#ffffff', 2.2); key.position.set(3, 4, 5); scene.add(key);
  const resize = () => {
    const w = el.clientWidth || 1, h = el.clientHeight || 1;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(el); resize();
  return { renderer, scene, camera };
}

// ---------- LOBBY ----------
function lobby(el) {
  const { renderer, scene, camera } = setup(el);
  camera.position.set(0, 0, 9);
  const group = new THREE.Group(); scene.add(group);
  const letters = ['¡', 'E', 'S', 'P', 'A', 'Ñ', 'O', 'L', '!'];
  const spots = [[-3.6, 1.2, 0], [-2.1, -1.1, .6], [-.6, 1.4, -.4], [.9, -.9, .4], [2.4, 1.1, 0], [3.8, -.7, -.6], [-4.4, -1.4, -1.2], [4.6, 1.6, -1.4], [0.2, .1, 1.2]];
  const balls = letters.map((L, i) => {
    const b = makeBall(COLORS[i % COLORS.length], L, null, i === 8 ? .9 : .75);
    b.position.set(...spots[i]); b.rotation.y = FACE; b.userData = { base: spots[i], phase: i * .7, spin: 0 };
    group.add(b); return b;
  });
  const target = { x: 0, y: 0 };
  const onMove = (e) => {
    const r = el.getBoundingClientRect(); const p = e.touches ? e.touches[0] : e;
    target.x = ((p.clientX - r.left) / r.width - .5) * .6; target.y = ((p.clientY - r.top) / r.height - .5) * .4;
  };
  el.addEventListener('pointermove', onMove);
  const ray = new THREE.Raycaster(); const v = new THREE.Vector2();
  el.addEventListener('pointerdown', (e) => {
    const r = el.getBoundingClientRect();
    v.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v, camera);
    const hit = ray.intersectObjects(balls)[0];
    if (hit) hit.object.userData.spin = Math.PI * 4;
  });
  const clock = new THREE.Clock();
  (function loop() {
    if (!el.isConnected) { renderer.dispose(); return; }
    const t = clock.getElapsedTime(); const dt = Math.min(clock.getDelta(), .05);
    group.rotation.y += (target.x - group.rotation.y) * .05;
    group.rotation.x += (target.y - group.rotation.x) * .05;
    for (const b of balls) {
      const u = b.userData;
      if (!reduced) b.position.y = u.base[1] + Math.sin(t * 1.1 + u.phase) * .18;
      if (u.spin > 0) { const s = Math.min(u.spin, .35); b.rotation.y += s; u.spin -= s; }
      else b.rotation.y += ((FACE + Math.sin(t * .6 + u.phase) * .35) - b.rotation.y) * .04;
    }
    if (el.offsetParent !== null) renderer.render(scene, camera);
    requestAnimationFrame(loop);
  })();
}

// ---------- BALOTA DEL BINGO ----------
function ball() {
  const el = document.createElement('div'); el.className = 'ball3d';
  const { renderer, scene, camera } = setup(el, 30);
  camera.position.set(0, 0, 7.6);
  let mesh = null, anim = null, idle = 0;
  const clock = new THREE.Clock();
  function show(word, emoji, i) {
    if (mesh) { scene.remove(mesh); mesh.material.map.dispose(); mesh.material.dispose(); mesh.geometry.dispose(); }
    mesh = makeBall(COLORS[i % COLORS.length], emoji, word, 1.45);
    scene.add(mesh);
    anim = reduced ? null : { t: 0 };
    if (!anim) { mesh.position.set(0, 0, 0); mesh.rotation.set(0, FACE, 0); }
  }
  (function loop() {
    const dt = Math.min(clock.getDelta(), .05);
    if (mesh) {
      if (anim) {
        anim.t += dt; const t = Math.min(anim.t / 1.1, 1);
        // cae desde arriba con rebote y gira hasta mostrar la etiqueta
        const bounce = 1 - Math.abs(Math.cos(t * Math.PI * 2.5)) * (1 - t);
        mesh.position.y = 4 * (1 - bounce);
        mesh.rotation.y = FACE + (1 - t) ** 2 * Math.PI * 6;
        mesh.rotation.x = (1 - t) * 1.5;
        if (t >= 1) anim = null;
      } else if (!reduced) {
        idle += dt; mesh.rotation.y = FACE + Math.sin(idle * .9) * .18; mesh.position.y = Math.sin(idle * 1.4) * .05;
      }
    }
    if (el.isConnected) renderer.render(scene, camera);
    requestAnimationFrame(loop);
  })();
  return { el, show };
}

if (supportsWebGL()) {
  window.FX = { lobby, ball };
  window.dispatchEvent(new Event('fx-ready'));
}
