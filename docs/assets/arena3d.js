/* CodeGuru — 3D arena hero scene (Three.js), matching the promo video:
   the arena floor is raw memory (hex rows), survivors are glowing rings with
   coloured trails, camera drifts low over the grid toward the horizon. */
import * as THREE from "./vendor/three.module.min.js";

const NAMES = ["VIPER", "CARPET", "STRIDER", "ZOMBIE", "SNIPER", "NECRO"];
const COLORS = ["#ff2b3d", "#ffa02b", "#3dff9e", "#39d7ff", "#b07bff", "#ff6070"];
const SIZE = 1400;              // arena plane size in scene units
const GRID = 64;                // visible grid divisions

function hexRowsTexture() {
  const c = document.createElement("canvas");
  c.width = 2048; c.height = 2048;
  const g = c.getContext("2d");
  g.fillStyle = "#05050a";
  g.fillRect(0, 0, c.width, c.height);

  // grid
  g.strokeStyle = "rgba(120,160,220,0.20)";
  g.lineWidth = 2;
  const step = c.width / GRID;
  for (let i = 0; i <= GRID; i++) {
    g.beginPath(); g.moveTo(i * step, 0); g.lineTo(i * step, c.height); g.stroke();
    g.beginPath(); g.moveTo(0, i * step); g.lineTo(c.width, i * step); g.stroke();
  }

  // memory text rows: addresses + hex bytes, fading with distance
  g.font = "bold 13px ui-monospace, monospace";
  g.textBaseline = "top";
  const rows = 128;
  for (let r = 0; r < rows; r++) {
    const y = (r / rows) * c.height;
    const alpha = 0.10 + (r / rows) * 0.32;
    g.fillStyle = `rgba(150,175,205,${alpha.toFixed(3)})`;
    const addr = (r * 256).toString(16).toUpperCase().padStart(4, "0");
    g.fillText(addr + ":", 8, y);
    let x = 78;
    for (let k = 0; k < 60; k++) {
      const b = Math.floor(Math.random() * 256).toString(16).toUpperCase().padStart(2, "0");
      g.fillStyle = `rgba(150,175,205,${(alpha * 0.75).toFixed(3)})`;
      g.fillText(b, x, y);
      x += 26;
      if (x > c.width - 40) break;
    }
  }

  // written cells: red dashes and survivor patches
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * c.width;
    const y = Math.random() * c.height;
    const w = 26 + Math.random() * 90;
    const col = Math.random() < 0.72 ? "#ff2b3d" : COLORS[Math.floor(Math.random() * COLORS.length)];
    g.globalAlpha = 0.25 + Math.random() * 0.65;
    g.fillStyle = col;
    g.fillRect(x, y, w, 6);
  }
  g.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function labelSprite(text, color) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 64;
  const g = c.getContext("2d");
  g.font = "bold 30px ui-monospace, monospace";
  g.fillStyle = color;
  g.textBaseline = "middle";
  g.shadowColor = color;
  g.shadowBlur = 14;
  g.fillText(text, 8, 34);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const s = new THREE.Sprite(mat);
  s.scale.set(190, 48, 1);
  return s;
}

export function initArena3D(canvas, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setClearColor(0x05050a, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x05050a, 520, 1600);

  // Cheap bloom: draw the scene into a small target, then add it back on top.
  const glowTarget = new THREE.WebGLRenderTarget(256, 256, { depthBuffer: false });
  const glowScene = new THREE.Scene();
  const glowCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const glowQuad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial({
      map: glowTarget.texture,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.65,
      depthTest: false,
      depthWrite: false
    })
  );
  glowScene.add(glowQuad);

  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 1, 3000);
  camera.position.set(0, 74, 300);
  camera.lookAt(0, 0, -430);

  // floor
  const tex = hexRowsTexture();
  tex.repeat.set(3, 3);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(SIZE, SIZE),
    new THREE.MeshBasicMaterial({ map: tex, transparent: false })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0;
  scene.add(floor);

  // horizon glow
  const glowGeo = new THREE.PlaneGeometry(2600, 700);
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0x1b2340, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false
  });
  const glow = new THREE.Mesh(glowGeo, glowMat);
  glow.position.set(0, 260, -1180);
  scene.add(glow);

  // horizon streaks (the diagonal light bands from the promo)
  const streakMat = new THREE.MeshBasicMaterial({ color: 0xff2b3d, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending });
  for (let i = 0; i < 5; i++) {
    const streak = new THREE.Mesh(new THREE.PlaneGeometry(900 + i * 120, 2.4), streakMat.clone());
    streak.material.opacity = 0.12 + i * 0.06;
    streak.position.set((i - 2) * 90, 1.2, -560 - i * 60);
    streak.rotation.x = -Math.PI / 2;
    scene.add(streak);
  }

  // survivors: ring + core + trail
  const survivors = NAMES.map((name, i) => {
    const color = new THREE.Color(COLORS[i]);
    const group = new THREE.Group();

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(22, 3, 12, 48),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 6;
    group.add(ring);

    const core = new THREE.Mesh(
      new THREE.CircleGeometry(34, 40),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending })
    );
    core.rotation.x = -Math.PI / 2;
    core.position.y = 1.5;
    group.add(core);

    const label = labelSprite(name, COLORS[i]);
    label.position.set(26, 30, 0);
    group.add(label);

    scene.add(group);

    const near = Math.random() < 0.45;
    const pos = new THREE.Vector3(
      (Math.random() - 0.5) * (near ? 520 : 900),
      0,
      near ? (-Math.random() * 220 - 40) : (-Math.random() * 520 - 260)
    );
    const dir = Math.random() * Math.PI * 2;
    return { name, color, group, ring, label, pos, dir, speed: 26 + Math.random() * 40, trail: [], colorHex: COLORS[i] };
  });

  // trails: one line per survivor
  const trailLen = 26;
  survivors.forEach((s) => {
    const geo = new THREE.BufferGeometry();
    const arr = new Float32Array(trailLen * 3);
    geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
    const mat = new THREE.LineBasicMaterial({
      color: new THREE.Color(s.colorHex), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending
    });
    const line = new THREE.Line(geo, mat);
    scene.add(line);
    s.line = line;
    s.arr = arr;
    for (let i = 0; i < trailLen; i++) s.trail.push(new THREE.Vector3(s.pos.x, 2, s.pos.z));
  });

  let t = 0;
  let raf = 0;
  let running = false;
  const clock = new THREE.Clock();

  function resize() {
    const w = canvas.clientWidth || 800;
    const h = canvas.clientHeight || 520;
    renderer.setSize(w, h, false);
    glowTarget.setSize(Math.max(64, Math.round(w / 4)), Math.max(64, Math.round(h / 4)));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function frame() {
    if (!running) return;
    const dt = Math.min(0.05, clock.getDelta());
    t += dt;

    survivors.forEach((s, i) => {
      // wander: gentle turns, occasional sharp change (bombing runs)
      s.dir += (Math.sin(t * 0.7 + i * 1.7) * 0.6 + (Math.random() - 0.5) * 0.9) * dt;
      s.pos.x += Math.cos(s.dir) * s.speed * dt;
      s.pos.z += Math.sin(s.dir) * s.speed * dt;
      // keep inside the visible arena
      if (s.pos.x > 680 || s.pos.x < -680) s.dir = Math.PI - s.dir;
      if (s.pos.z > 300 || s.pos.z < -900) s.dir = -s.dir;

      s.group.position.set(s.pos.x, 0, s.pos.z);
      s.ring.rotation.z += dt * 1.6;
      s.ring.scale.setScalar(1 + Math.sin(t * 3 + i) * 0.06);

      s.trail.push(new THREE.Vector3(s.pos.x, 2, s.pos.z));
      if (s.trail.length > trailLen) s.trail.shift();
      for (let k = 0; k < trailLen; k++) {
        const p = s.trail[Math.min(k, s.trail.length - 1)];
        s.arr[k * 3] = p.x; s.arr[k * 3 + 1] = p.y; s.arr[k * 3 + 2] = p.z;
      }
      s.line.geometry.attributes.position.needsUpdate = true;
      s.label.position.set(26, 34 + Math.sin(t * 2 + i) * 3, 0);
      const dist = camera.position.distanceTo(s.group.position);
      const sc = Math.max(0.55, Math.min(1.5, dist / 320));
      s.label.scale.set(190 * sc, 48 * sc, 1);
      s.label.material.opacity = dist < 150 ? 0.12 : Math.min(1, 0.35 + dist / 420);
    });

    // slow camera drift: low over the floor, looking down the arena
    camera.position.x = Math.sin(t * 0.08) * 60;
    camera.position.y = 74 + Math.sin(t * 0.17) * 6;
    camera.position.z = 300 - Math.sin(t * 0.05) * 26;
    camera.lookAt(Math.sin(t * 0.06) * 45, 0, -430);

    // texture creep: the memory keeps scrolling
    tex.offset.y = (t * 0.006) % 1;

    // pass 1: low-res copy for the glow
    renderer.setRenderTarget(glowTarget);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    // pass 2: the scene itself, then the glow added on top
    renderer.render(scene, camera);
    renderer.autoClear = false;
    renderer.render(glowScene, glowCamera);
    renderer.autoClear = true;

    raf = requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener("resize", resize);

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) {
    renderer.render(scene, camera);
    renderer.autoClear = false;
    renderer.render(glowScene, glowCamera);
    renderer.autoClear = true;
  } else if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting && !running) { running = true; clock.getDelta(); frame(); }
        else if (!en.isIntersecting && running) { running = false; cancelAnimationFrame(raf); }
      });
    }, { threshold: 0.05 });
    io.observe(canvas);
  } else {
    running = true; frame();
  }

  return { scene, camera, renderer };
}
