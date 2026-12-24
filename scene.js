import * as T from './vendor/three.min.js';

const still = matchMedia('(prefers-reduced-motion:reduce)');
const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;

function petalGeometry(width, length, cup = .32, arch = .28) {
  const across = 12, along = 18, pos = [], col = [], idx = [];
  for (let j = 0; j <= along; j++) {
    const v = j / along;
    const w = width * Math.pow(Math.sin(Math.PI * Math.pow(mix(.035, .985, v), .8)), .72);
    for (let i = 0; i <= across; i++) {
      const u = i / across * 2 - 1;
      const ripple = Math.sin(u * 5) * .018 * v;
      pos.push(u * w, cup * w * u * u + arch * length * (v - v * v * 1.25) + ripple, v * length);
      const shade = mix(.62, 1.06, Math.pow(v, .7)) - .13 * Math.exp(-u * u * 40) * (1 - v);
      col.push(shade, shade, shade);
    }
  }
  for (let j = 0; j < along; j++) for (let i = 0; i < across; i++) {
    const a = j * (across + 1) + i, b = a + across + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function stage(canvas, { fov, position, target, shadow }) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.NeutralToneMapping;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(fov, 1, .1, 60);
  camera.position.set(...position);
  camera.lookAt(...target);
  scene.add(new T.HemisphereLight(0xffffff, 0xffb3cf, 2.1));
  const key = new T.DirectionalLight(0xfff4e6, 2.5);
  key.position.set(3.5, 8, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 6;
  key.shadow.bias = -.0008;
  key.shadow.normalBias = .03;
  Object.assign(key.shadow.camera, { left: -shadow, right: shadow, top: shadow, bottom: -shadow, near: .5, far: 24 });
  const rim = new T.DirectionalLight(0xd9b8ff, 1.3);
  rim.position.set(-5, 3, -4);
  scene.add(key, rim);

  const root = new T.Group();
  scene.add(root);
  const s = { renderer, scene, camera, root, canvas, spin: 0, turn: 0, dirty: true, tick: () => false, tap: () => {} };

  let from = null;
  canvas.addEventListener('pointerdown', e => { from = { x: e.clientX, y: e.clientY, turn: s.turn, moved: false }; });
  addEventListener('pointermove', e => {
    if (!from) return;
    const dx = e.clientX - from.x;
    if (Math.abs(dx) > 6) from.moved = true;
    if (from.moved) { s.turn = from.turn + dx * .011; s.dirty = true; }
  });
  addEventListener('pointercancel', () => { from = null; });
  addEventListener('pointerup', e => {
    if (from && !from.moved && Math.abs(e.clientY - from.y) < 6 && e.target === canvas) {
      const r = canvas.getBoundingClientRect();
      const ray = new T.Raycaster();
      ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
      s.tap(ray);
    }
    from = null;
  });
  return s;
}

function render(s, time, dt) {
  const w = s.canvas.clientWidth, h = s.canvas.clientHeight;
  if (!w || !h) return;
  if (s.w !== w || s.h !== h) {
    s.w = w; s.h = h;
    s.renderer.setSize(w, h, false);
    s.camera.aspect = w / h;
    s.camera.updateProjectionMatrix();
    s.dirty = true;
  }
  const moving = s.tick(time, dt);
  if (still.matches && !moving && !s.dirty) return;
  s.dirty = false;
  s.renderer.render(s.scene, s.camera);
}

const ceramic = color => new T.MeshPhysicalMaterial({ color, roughness: .32, clearcoat: .7, clearcoatRoughness: .25 });
const matte = (color, extra) => new T.MeshStandardMaterial({ color, roughness: .6, side: T.DoubleSide, ...extra });

function flowerScene(canvas) {
  const s = stage(canvas, { fov: 30, position: [0, 4, 11.2], target: [0, 2.3, 0], shadow: 4 });
  const { root } = s;

  const pot = new T.Mesh(new T.LatheGeometry(
    [[0, 0], [.62, 0], [.7, .05], [.93, .92], [1.06, .95], [1.09, 1.02], [1.09, 1.2], [1.03, 1.26], [.94, 1.24], [.9, 1.1], [0, 1.1]]
      .map(([x, y]) => new T.Vector2(x, y)), 56), ceramic(0xff86b3));
  const band = new T.Mesh(new T.TorusGeometry(.845, .035, 10, 56), ceramic(0xfff0c4));
  band.rotation.x = Math.PI / 2;
  band.position.y = .58;
  const soil = new T.Mesh(new T.SphereGeometry(.93, 32, 12, 0, TAU, 0, Math.PI / 2), matte(0x7a4038));
  soil.scale.y = .13;
  soil.position.y = 1.1;
  const floor = new T.Mesh(new T.CircleGeometry(3.4, 48), new T.ShadowMaterial({ color: 0xa31458, opacity: .22 }));
  floor.rotation.x = -Math.PI / 2;
  root.add(pot, band, soil, floor);

  const plant = new T.Group();
  plant.position.y = 1.12;
  root.add(plant);
  const curve = new T.CatmullRomCurve3([[0, 0, 0], [.13, .75, .03], [-.07, 1.55, 0], [0, 2.3, .06]].map(p => new T.Vector3(...p)));
  const green = matte(0x3fa56c), leafGreen = matte(0x58bd80, { vertexColors: true });
  plant.add(new T.Mesh(new T.TubeGeometry(curve, 30, .062, 10), green));
  const leafShape = petalGeometry(.3, 1.25, .5, .5);
  [[.22, 1.45, -.5], [.42, -1.45, -.45]].forEach(([at, y, x]) => {
    const leaf = new T.Mesh(leafShape, leafGreen);
    leaf.position.copy(curve.getPoint(at));
    leaf.rotation.set(x, y, 0, 'YXZ');
    plant.add(leaf);
  });

  const head = new T.Group();
  head.position.copy(curve.getPoint(1));
  head.rotation.x = .82;
  plant.add(head);

  const heart = new T.Mesh(new T.SphereGeometry(.36, 32, 20), ceramic(0xffc23d));
  heart.scale.y = .55;
  heart.position.y = .13;
  head.add(heart);
  const SEEDS = 90, seeds = new T.InstancedMesh(new T.SphereGeometry(.036, 8, 6), ceramic(0xffffff), SEEDS);
  const m = new T.Matrix4(), c = new T.Color();
  for (let i = 0; i < SEEDS; i++) {
    const y = 1 - i / SEEDS * .85, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    m.makeTranslation(Math.cos(a) * r * .36, .13 + y * .2, Math.sin(a) * r * .36);
    seeds.setMatrixAt(i, m);
    seeds.setColorAt(i, c.set(i % 3 ? 0xffdb70 : 0xf09a1c));
  }
  head.add(seeds);

  const stars = new T.InstancedMesh(new T.OctahedronGeometry(.085), new T.MeshStandardMaterial({ color: 0xffc94d, emissive: 0xffa51f, emissiveIntensity: .55, roughness: .3 }), 16);
  stars.frustumCulled = false;
  plant.add(stars);

  const OFF = new T.Color(0xffd9e7), TONES = [new T.Color(0xff5c9d), new T.Color(0xdb1c6c)], INNER = new T.Color(0xffa3c7);
  let petals = [], inner = [], glow = 0, full = false, shape = 0;

  function build(n) {
    [...petals, ...inner].forEach(p => { head.remove(p.pivot); p.mesh.geometry.dispose(); p.mesh.material.dispose(); });
    const outerShape = petalGeometry(Math.min(.62, 1.3 * Math.tan(Math.PI / Math.max(n, 4)) * .74), 1.3);
    const innerShape = petalGeometry(.24, .74, .4, .3);
    const make = (geo, i, count, lift, offset) => {
      const pivot = new T.Group(), hinge = new T.Group();
      const mesh = new T.Mesh(geo, matte(0xffffff, { vertexColors: true, roughness: .5 }));
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.position.z = .2;
      pivot.rotation.y = (i + offset) / count * TAU + Math.PI;
      pivot.position.y = lift;
      hinge.add(mesh);
      pivot.add(hinge);
      head.add(pivot);
      return { pivot, hinge, mesh, open: 0, goal: 0, i };
    };
    petals = Array.from({ length: n }, (_, i) => make(outerShape, i, n, i % 2 * .025, 0));
    inner = Array.from({ length: 8 }, (_, i) => make(innerShape, i, 8, .09, .5));
    shape = n;
  }

  s.set = list => {
    if (list.length !== shape) build(list.length);
    petals.forEach((p, i) => { p.goal = list[i] ? 1 : 0; });
    const done = list.filter(Boolean).length / list.length;
    inner.forEach((p, i) => { p.goal = done >= 1 ? 1 : Math.max(0, Math.min(1, done * 8 - i)) * .8; });
    full = done >= 1;
    s.dirty = true;
  };

  s.tick = (time, dt) => {
    const k = still.matches ? 1 : 1 - Math.exp(-dt * 4.5);
    let moving = false;
    const step = (p, shut, wide, color) => {
      if (Math.abs(p.goal - p.open) > .002) moving = true;
      p.open += (p.goal - p.open) * k;
      const breathe = still.matches ? 0 : Math.sin(time * 1.3 + p.i * .9) * .025;
      p.hinge.rotation.x = -mix(shut, wide, p.open) + breathe;
      p.mesh.scale.setScalar(mix(.84, 1, p.open));
      p.mesh.material.color.copy(OFF).lerp(color, p.open);
    };
    petals.forEach(p => step(p, .72, .06, TONES[p.i % 2]));
    inner.forEach(p => step(p, 1.2, .62, INNER));
    glow += ((full ? 1 : 0) - glow) * k;
    const t = still.matches ? 0 : time;
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * TAU + t * .35, r = 1.75 + Math.sin(i * 7.3) * .3, size = glow * (.55 + .45 * Math.sin(t * 2.4 + i * 1.7));
      m.makeRotationY(t + i).scale(new T.Vector3(size, size * 1.5, size));
      m.setPosition(Math.cos(a) * r, 1.75 + Math.sin(i * 2.1 + t * .8) * .95, Math.sin(a) * r * .8 + .3);
      stars.setMatrixAt(i, m);
    }
    stars.instanceMatrix.needsUpdate = true;
    root.rotation.y = s.turn + Math.sin(t * .45) * .16;
    plant.rotation.z = Math.sin(t * .9) * .025;
    return moving;
  };
  [pot, soil, plant].forEach(o => o.traverse(x => { if (x.isMesh && x !== stars) x.castShadow = x.receiveShadow = true; }));
  return s;
}

function gardenScene(canvas, pick) {
  const s = stage(canvas, { fov: 30, position: [0, 8.3, 11.6], target: [0, .2, .3], shadow: 7 });
  const { root } = s, MAX = 31, PETALS = 6;
  const slab = (w, d, h, r) => {
    const x = w / 2 - r, y = d / 2 - r, p = new T.Shape();
    p.absarc(x, y, r, 0, Math.PI / 2).absarc(-x, y, r, Math.PI / 2, Math.PI).absarc(-x, -y, r, Math.PI, Math.PI * 1.5).absarc(x, -y, r, Math.PI * 1.5, TAU);
    const g = new T.ExtrudeGeometry(p, { depth: h, bevelEnabled: true, bevelSize: .1, bevelThickness: .1, bevelSegments: 5, curveSegments: 14 });
    g.rotateX(-Math.PI / 2);
    return g;
  };
  const island = new T.Group();
  root.add(island);
  const lawn = matte(0xa9dfae, { side: T.FrontSide }), earth = ceramic(0xff93bb);
  const floor = new T.Mesh(new T.CircleGeometry(9, 48), new T.ShadowMaterial({ color: 0xa31458, opacity: .16 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -.95;
  floor.receiveShadow = true;
  root.add(floor);

  const inst = (geo, mat, n) => {
    const mesh = new T.InstancedMesh(geo, mat, n);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    root.add(mesh);
    return mesh;
  };
  const tile = slab(.86, .86, .05, .2);
  const tiles = inst(tile, matte(0xffffff, { side: T.FrontSide }), MAX);
  const stems = inst(new T.CylinderGeometry(.03, .042, 1, 8).translate(0, .5, 0), matte(0x3fa56c), MAX);
  const leaves = inst(petalGeometry(.1, .3, .5, .5), matte(0x58bd80, { vertexColors: true }), MAX * 2);
  const petals = inst(petalGeometry(.17, .37), matte(0xffffff, { vertexColors: true }), MAX * PETALS);
  const hearts = inst(new T.SphereGeometry(.1, 14, 10), ceramic(0xffffff), MAX);

  const o = new T.Object3D(), headO = new T.Object3D(), c = new T.Color(), m = new T.Matrix4();
  const LOW = new T.Color(0xffb9d3), HIGH = new T.Color(0xe01f70);
  let days = [], born = null, rows = 0, key = '', settled = false;

  s.set = (list, id) => {
    if (id !== key) { key = id; born = null; }
    settled = false;
    days = list;
    const r = Math.max(...list.map(d => d.row)) + 1;
    if (r !== rows) {
      rows = r;
      island.children.slice().forEach(x => { x.geometry.dispose(); island.remove(x); });
      const base = new T.Mesh(slab(7.5, r + .5, .5, .6), earth), top = new T.Mesh(slab(7.3, r + .3, .1, .55), lawn);
      base.position.y = -.85;
      top.position.y = -.22;
      [base, top].forEach(x => { x.castShadow = x.receiveShadow = true; });
      island.add(base, top);
    }
    s.dirty = true;
  };

  s.tick = (time, dt) => {
    if (born === null) born = time;
    const age = still.matches ? 9 : time - born, t = still.matches ? 0 : time;
    root.rotation.y = s.turn + Math.sin(t * .3) * .07;
    if (still.matches && settled) return false;
    settled = true;
    const zero = m.makeScale(0, 0, 0).clone();
    for (let i = 0; i < MAX; i++) {
      const d = days[i];
      const x = d ? d.col - 3 : 0, z = d ? d.row - (rows - 1) / 2 : 0;
      if (!d) {
        tiles.setMatrixAt(i, zero); stems.setMatrixAt(i, zero); hearts.setMatrixAt(i, zero);
        leaves.setMatrixAt(i * 2, zero); leaves.setMatrixAt(i * 2 + 1, zero);
        for (let j = 0; j < PETALS; j++) petals.setMatrixAt(i * PETALS + j, zero);
        continue;
      }
      const grown = Math.max(0, Math.min(1, (age - i * .035) / .7)), pop = 1 - Math.pow(1 - grown, 3);
      tiles.setMatrixAt(i, m.makeTranslation(x, 0, z));
      tiles.setColorAt(i, c.set(d.today ? 0xffd45e : d.off ? 0xb9e6bd : 0xfff1f6));
      const sprout = !d.off && !d.part, height = (d.off ? 0 : sprout ? .16 : .3 + d.part * .62) * pop;
      const lean = Math.sin(t * 1.4 + i * 1.1) * .06 * (d.part || 0);
      o.position.set(x, .13, z);
      o.rotation.set(0, 0, lean);
      o.scale.set(1, Math.max(height, .0001), 1);
      o.updateMatrix();
      stems.setMatrixAt(i, d.off ? zero : o.matrix);
      for (let j = 0; j < 2; j++) {
        o.position.set(x, .13 + height * (sprout ? .85 : .35), z);
        o.rotation.set(-.55, (j ? -1 : 1) * 1.4 + .3, 0, 'YXZ');
        o.scale.setScalar(d.off ? 0 : (sprout ? .62 : .9) * pop);
        o.updateMatrix();
        o.rotation.order = 'XYZ';
        leaves.setMatrixAt(i * 2 + j, o.matrix);
      }
      const size = d.part ? mix(.78, 1.32, d.part) * pop : 0;
      headO.position.set(x - Math.sin(lean) * height, .13 + height, z);
      headO.rotation.set(.62, 0, lean);
      headO.scale.setScalar(size);
      headO.updateMatrix();
      for (let j = 0; j < PETALS; j++) {
        o.position.set(0, 0, 0);
        o.rotation.set(-mix(.75, .12, d.part), j / PETALS * TAU, 0, 'YXZ');
        o.scale.setScalar(1);
        o.updateMatrix();
        o.rotation.order = 'XYZ';
        petals.setMatrixAt(i * PETALS + j, m.multiplyMatrices(headO.matrix, o.matrix));
        petals.setColorAt(i * PETALS + j, c.copy(LOW).lerp(HIGH, d.part).offsetHSL(0, 0, j % 2 * .05));
      }
      o.position.set(0, .06, 0);
      o.rotation.set(0, 0, 0);
      o.scale.set(1, .75, 1);
      o.updateMatrix();
      hearts.setMatrixAt(i, m.multiplyMatrices(headO.matrix, o.matrix));
      hearts.setColorAt(i, c.set(d.part >= 1 ? 0xffc02e : 0xffe7a3));
    }
    [tiles, stems, leaves, petals, hearts].forEach(x => {
      x.instanceMatrix.needsUpdate = true;
      if (x.instanceColor) x.instanceColor.needsUpdate = true;
    });
    return true;
  };

  s.tap = ray => {
    tiles.computeBoundingSphere();
    petals.computeBoundingSphere();
    const hit = ray.intersectObjects([tiles, petals], false)[0];
    if (!hit) return;
    const d = days[hit.object === petals ? Math.floor(hit.instanceId / PETALS) : hit.instanceId];
    if (d && !d.locked) pick(d.date);
  };
  return s;
}

export function start({ flower, garden, pick, lost }) {
  const scenes = [flowerScene(flower), gardenScene(garden, pick)];
  let last = performance.now(), dead = false, slow = 16, ratio = Math.min(devicePixelRatio || 1, 2);
  [flower, garden].forEach(x => x.addEventListener('webglcontextlost', () => { dead = true; lost(); }));
  const seen = new Set();
  const watch = new IntersectionObserver(list => list.forEach(e => {
    if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target);
    scenes.forEach(s => { s.dirty = true; });
  }));
  watch.observe(flower);
  watch.observe(garden);
  const loop = now => {
    if (dead) return;
    requestAnimationFrame(loop);
    const gap = now - last, dt = Math.min(.05, gap / 1000);
    last = now;
    if (gap < 400 && seen.size) {
      slow = mix(slow, gap, .06);
      if (slow > 34 && ratio > .8) {
        ratio *= .75;
        slow = 16;
        scenes.forEach(s => { s.renderer.setPixelRatio(ratio); s.w = 0; });
      }
    }
    for (const s of scenes) if (s.ready && seen.has(s.canvas)) render(s, now / 1000, dt);
  };
  requestAnimationFrame(loop);
  return {
    flower: list => { scenes[0].set(list); scenes[0].ready = true; },
    garden: (list, id) => { scenes[1].set(list, id); scenes[1].ready = true; }
  };
}
