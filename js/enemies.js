/* Vanguard Arena - enemies.js (Agent B)
 * Bumbler, Zoomkin, Kettle Gunner, Big Bagel + wave director + enemy projectiles.
 * Classic script, attaches VA.Enemies and VA.enemies.
 */
(function () {
  'use strict';
  var VA = window.VA;
  if (!VA) { console.error('enemies.js: VA missing'); return; }

  // ---------------------------------------------------------------- constants
  var ARENA_LIM = 37;
  var MAX_ALIVE = 16;
  var SPAWN_GAP = 0.35;
  var WAVE_PAUSE = 3.5;
  var FIRST_DELAY = 1.5;
  var TAU = Math.PI * 2;
  var DETOUR_C = Math.cos(1.2), DETOUR_S = Math.sin(1.2);

  var DEFS = {
    bumbler: { hp: 60, speed: 3.2, radius: 0.55, height: 1.7, points: 100, color: 0x3ea6ff },
    zoomkin: { hp: 30, speed: 7.0, radius: 0.5, height: 1.3, points: 150, color: 0xff8a1f },
    gunner:  { hp: 90, speed: 2.6, radius: 0.65, height: 1.8, points: 200, color: 0x19d3c5 },
    bagel:   { hp: 700, speed: 2.0, radius: 1.6, height: 4.5, points: 2000, color: 0xe0a458 },
    lampwick: { hp: 70, speed: 3.6, radius: 0.5, height: 2.3, points: 250, color: 0xffd86b },
    mortar:  { hp: 110, speed: 2.2, radius: 0.8, height: 1.7, points: 300, color: 0xc8433a },
    pigeon:  { hp: 80, speed: 6.0, radius: 0.75, height: 1.1, points: 300, color: 0x8fa0c8 },
    jelly:   { hp: 140, speed: 3.0, radius: 0.8, height: 1.5, points: 250, color: 0xff5fa2 },
    gauze:   { hp: 90, speed: 2.8, radius: 0.5, height: 2.0, points: 300, color: 0xf1ead2 },
    oven:    { hp: 320, speed: 2.4, radius: 0.9, height: 2.1, points: 600, color: 0x59607a },
    toaster: { hp: 1100, speed: 1.8, radius: 1.5, height: 4.4, points: 3000, color: 0xd5d9e6 },
    spindown: { hp: 1100, speed: 2.0, radius: 1.5, height: 4.2, points: 3200, color: 0xd5d9e6 },
    broil: { hp: 1200, speed: 1.8, radius: 1.5, height: 4.4, points: 3300, color: 0x59607a },
    freezerburn: { hp: 1300, speed: 1.7, radius: 1.5, height: 4.2, points: 3400, color: 0xb9e4f5 },
    kettlebell: { hp: 1000, speed: 2.4, radius: 1.2, height: 3.8, points: 3100, color: 0xf1ead2 },
    ding: { hp: 1150, speed: 2.0, radius: 1.5, height: 4.2, points: 3250, color: 0xd5d9e6 },
    gnocco:  { hp: 55, speed: 3.0, radius: 0.5, height: 1.1, points: 120, color: 0xf3e3b8 },
    cannolo: { hp: 85, speed: 2.4, radius: 0.5, height: 1.9, points: 220, color: 0xe0a458 },
    polpetta: { hp: 260, speed: 2.0, radius: 0.9, height: 2.0, points: 500, color: 0xd83a2e },
    mimic: { hp: 420, speed: 3.0, radius: 0.55, height: 1.9, points: 2500, color: 0x6a3cff }
  };
  var BOSS = { bagel: 1, toaster: 1, spindown: 1, broil: 1, freezerburn: 1, kettlebell: 1, ding: 1 };

  // Chibi-toon squash applied uniformly across the whole roster: a bit wider
  // and a bit shorter than each creature's hand-built proportions, for a
  // toyetic silhouette matching the stylised reference art, without touching
  // any of the many hand-placed part() offsets inside each builder. Bosses
  // get a lighter touch so they stay imposing. Collision radius/height (DEFS
  // above) are untouched - this only reshapes the visual mesh.
  var CHIBI_SQUASH = {
    bumbler: { x: 1.12, y: 0.85, z: 1.12 },
    zoomkin: { x: 1.1, y: 0.88, z: 1.1 },
    gunner: { x: 1.12, y: 0.85, z: 1.12 },
    bagel: { x: 1.08, y: 0.92, z: 1.08 },
    lampwick: { x: 1.12, y: 0.85, z: 1.12 },
    mortar: { x: 1.1, y: 0.88, z: 1.1 },
    pigeon: { x: 1.08, y: 0.92, z: 1.08 },
    jelly: { x: 1.05, y: 0.95, z: 1.05 },
    gauze: { x: 1.1, y: 0.88, z: 1.1 },
    oven: { x: 1.08, y: 0.9, z: 1.08 },
    toaster: { x: 1.06, y: 0.94, z: 1.06 },
    spindown: { x: 1.06, y: 0.94, z: 1.06 },
    broil: { x: 1.06, y: 0.94, z: 1.06 },
    freezerburn: { x: 1.06, y: 0.94, z: 1.06 },
    kettlebell: { x: 1.05, y: 0.95, z: 1.05 },
    ding: { x: 1.06, y: 0.94, z: 1.06 }
  };
  function applyChibiSquash(e) {
    var sq = CHIBI_SQUASH[e.kind];
    var node = e.parts && (e.parts.body || e.parts.jel);
    if (sq && node) node.scale.set(sq.x, sq.y, sq.z);
  }

  var E = VA.Enemies = {};
  VA.enemies = [];

  // ---------------------------------------------------------------- state
  var inited = false;
  var active = false;          // wave director running
  var mode = 'idle';           // idle | pause | spawn
  var modeTimer = 0;
  var waveNo = 0;
  var hpMult = 1;
  var queue = [];
  var qi = 0;
  var spawnTimer = 0;
  var T = 0;                   // local clock
  var lastLeft = -1;
  var dying = [];
  var G = {};                  // shared geometries
  var M = {};                  // shared basic materials
  var proj = [];               // projectile pool
  var spawnPt = { x: 0, z: 0 };
  var spawnGap = SPAWN_GAP, wavePause = WAVE_PAUSE, maxAlive = MAX_ALIVE;
  var wardenBudget = 0, wardenSpawned = 0; // elite enemies with a regenerating shield
  var scoreMult = 1, curMode = 'survival';
  var lobs = [];               // artillery shells / bombs with telegraphs
  var zones = [];              // fire zones
  var DIF1 = { dmg: 1, hp: 1, spawn: 1 };
  function dif() { try { return VA.diff ? VA.diff() : DIF1; } catch (err) { return DIF1; } }

  // ---------------------------------------------------------------- helpers
  function burst(x, y, z, hex, n) {
    try {
      if (VA.World && VA.World.spawnBurst) VA.World.spawnBurst(x, y, z, hex, n);
    } catch (e) { /* ignore */ }
  }
  function emit(name, a, b, c, d) { try { VA.bus.emit(name, a, b, c, d); } catch (e) { /* ignore */ } }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  // unlit material: sRGB-correct colour, ignores tone mapping so glows stay punchy
  function bmat(o) {
    var m = new THREE.MeshBasicMaterial(o);
    if (m.color && m.color.convertSRGBToLinear) m.color.convertSRGBToLinear();
    m.toneMapped = false;
    return m;
  }
  function setC(m, hex) {
    m.color.setHex(hex);
    if (m.color.convertSRGBToLinear) m.color.convertSRGBToLinear();
  }

  function geo(key, factory) { return G[key] || (G[key] = factory()); }

  function buildShared() {
    G.sphere = new THREE.SphereGeometry(1, 14, 10);
    G.sphereLo = new THREE.SphereGeometry(1, 10, 8);
    G.box = new THREE.BoxGeometry(1, 1, 1);
    G.cyl = new THREE.CylinderGeometry(1, 1, 1, 12);
    G.cylTaper = new THREE.CylinderGeometry(0.55, 1, 1, 12);
    G.cone = new THREE.ConeGeometry(1, 1, 8);
    G.halfCyl = new THREE.CylinderGeometry(1, 1, 1, 14, 1, false, 0, Math.PI);
    G.torusBagel = new THREE.TorusGeometry(1.3, 0.65, 14, 28);
    G.torusHandle = new THREE.TorusGeometry(0.42, 0.09, 8, 14, Math.PI);
    G.torusVine = new THREE.TorusGeometry(0.1, 0.022, 6, 10, Math.PI * 1.5);
    G.slamRing = new THREE.RingGeometry(6.55, 7.0, 48);
    G.slamDisc = new THREE.CircleGeometry(7.0, 40);
    G.star = new THREE.OctahedronGeometry(1, 0);
    G.circle1 = new THREE.CircleGeometry(1, 32);
    G.ring1 = new THREE.RingGeometry(0.88, 1, 32);
    G.healRing = new THREE.RingGeometry(0.9, 1, 48);
    G.teleRing = new THREE.RingGeometry(3.3, 3.5, 40);
    G.teleDisc = new THREE.CircleGeometry(3.5, 32);
    G.torusGog = new THREE.TorusGeometry(0.1, 0.03, 8, 14);
    M.halo = bmat({ color: 0xffe066, transparent: true, opacity: 0.22, depthWrite: false });
    M.beam = bmat({ color: 0xbff6ff });
    M.shell = bmat({ color: 0x2f2a4a });
    M.teleRing = bmat({ color: 0xff5d2e, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
    M.teleDisc = bmat({ color: 0xff5d2e, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
    M.star = bmat({ color: 0xffe066 });
    M.lineTele = bmat({ color: 0xff3b3b, transparent: true, opacity: 0.4, depthWrite: false });
    M.toastCrust = bmat({ color: 0xa8662c });
    M.toastIn = bmat({ color: 0xf0c27a });
    M.flame = bmat({ color: 0xff8a1f, transparent: true, opacity: 0.85, depthWrite: false });
    M.orb = bmat({ color: 0x6dffa0 });
    M.haloG = bmat({ color: 0x3be07a, transparent: true, opacity: 0.28, depthWrite: false });
    M.proj = bmat({ color: 0xfff1a8 });
    M.projGlow = bmat({ color: 0xff8a3d, transparent: true, opacity: 0.45, depthWrite: false });
    M.white = bmat({ color: 0xffffff });
    M.pupil = bmat({ color: 0x14102b });
    M.steam = bmat({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false });
    M.tipGlow = bmat({ color: 0xffe066 });
    M.fireDisc = bmat({ color: 0xff6a1f, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false });
    M.fireRing = bmat({ color: 0xffc23f, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false });
    M.zap = bmat({ color: 0xfff6b0 });
    M.green = bmat({ color: 0x6dffa0 });
    M.ember = bmat({ color: 0xff7a2a });
    M.glass = bmat({ color: 0xbfe9ff, transparent: true, opacity: 0.8 });
    M.lens = bmat({ color: 0x9fe6ff });
    M.fuse = bmat({ color: 0xffcf4a });
  }

  // part(): add a mesh to `parent`, register its material for hurt flash.
  // o: sx, sy, sz, rx, ry, rz, ol (outline thickness, 0 = none), cast (bool), em (hex), basic (shared material)
  function part(e, parent, g, color, x, y, z, o) {
    o = o || {};
    var mat;
    if (o.basic) {
      mat = o.basic;
    } else {
      var key = color + '|' + (o.em === undefined ? '' : o.em);
      mat = e.mc[key];
      if (!mat) {
        mat = e.mc[key] = VA.toon(color, o.em !== undefined ? { emissive: o.em, emissiveIntensity: 0.6 } : undefined);
        e.mats.push(mat);
        e.matEm.push(mat.emissive ? mat.emissive.getHex() : 0);
        e.matEI.push(mat.emissiveIntensity !== undefined ? mat.emissiveIntensity : 1);
        if (o.em !== undefined && mat.emissive) e.accI.push(e.mats.length - 1);
      }
    }
    var m = new THREE.Mesh(g, mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.scale.set(o.sx === undefined ? 1 : o.sx, o.sy === undefined ? 1 : o.sy, o.sz === undefined ? 1 : o.sz);
    if (o.rx || o.ry || o.rz) m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0);
    m.castShadow = o.cast !== false && !o.basic;
    parent.add(m);
    var ol = o.ol === undefined ? 0.04 : o.ol;
    if (ol > 0 && VA.addOutline && !o.basic) VA.addOutline(m, ol);
    return m;
  }

  function pivot(parent, x, y, z) {
    var g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }

  // googly eye: white ball + jiggling pupil
  function eye(e, parent, x, y, z, r) {
    var w = new THREE.Mesh(G.sphere, M.white);
    w.scale.set(r, r, r * 0.9);
    w.position.set(x, y, z);
    parent.add(w);
    if (VA.addOutline) VA.addOutline(w, 0.05);
    var p = new THREE.Mesh(G.sphereLo, M.pupil);
    var pr = r * 0.5;
    p.scale.set(pr, pr, pr * 0.6);
    p.position.set(x, y, z + r * 0.62);
    parent.add(p);
    var hl = new THREE.Mesh(G.sphereLo, M.white);
    hl.scale.set(0.3, 0.3, 0.3);
    hl.position.set(0.35, 0.42, 0.85);
    p.add(hl);
    e.pupils.push({ m: p, bx: x, by: y, bz: z + r * 0.6, r: r, ph: Math.random() * 6.28 });
  }

  // ------------------------------------------------------ draw-call batching
  // Each creature is built from ~100 tiny rigid parts, and every part is its
  // own mesh plus its own outline shell (and its own shadow draw). On a slow
  // GPU that many draw calls costs far more than the pixels. After a builder
  // runs, the parts hanging off each pivot group are baked into three buffers
  // (lit toon, unlit basic, ink outline) so one creature costs a handful of
  // draws. Pivot groups stay separate, so every walk / bob animation still
  // runs, and meshes that the animation moves or scales directly (stored in
  // e.parts or the pupils) are left untouched.
  var MERGED_BASIC = null;
  var _bv = new THREE.Vector3(), _bn = new THREE.Vector3(), _bm3 = new THREE.Matrix3();
  function mergedBasicMat() {
    if (!MERGED_BASIC) {
      MERGED_BASIC = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
      MERGED_BASIC.toneMapped = false;
    }
    return MERGED_BASIC;
  }
  function enemyShade(nx, ny, nz) {
    // Same 4-step toon banding + fill the lights gave, baked per vertex so the
    // creature can use the cheap unlit shader instead of MeshToonMaterial.
    var ndl = nx * 0.483 + ny * 0.805 + nz * 0.322;
    var u = ndl * 0.5 + 0.5;
    var band = u < 0.25 ? 0.42 : (u < 0.5 ? 0.6 : (u < 0.75 ? 0.78 : 0.96));
    var fill = 0.5 + 0.22 * (ny * 0.5 + 0.5);
    var s = fill + band * 0.5;
    return s > 1.15 ? 1.15 : s;
  }
  function bakeGeo(b, geom, mat4, color, lit) {
    var pos = geom.attributes.position;
    if (!pos) return;
    var nrm = geom.attributes.normal;
    _bm3.getNormalMatrix(mat4);
    var idx = geom.index, count = idx ? idx.count : pos.count, k, vi;
    for (k = 0; k < count; k++) {
      vi = idx ? idx.getX(k) : k;
      _bv.set(pos.getX(vi), pos.getY(vi), pos.getZ(vi)).applyMatrix4(mat4);
      b.p.push(_bv.x, _bv.y, _bv.z);
      if (nrm) _bn.set(nrm.getX(vi), nrm.getY(vi), nrm.getZ(vi)).applyMatrix3(_bm3).normalize();
      else _bn.set(0, 1, 0);
      if (b.c && color) {
        var sh = lit ? enemyShade(_bn.x, _bn.y, _bn.z) : 1;
        b.c.push(color.r * sh, color.g * sh, color.b * sh);
      }
      if (b.n) b.n.push(_bn.x, _bn.y, _bn.z);
    }
  }
  function batchGeo(b) {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
    if (b.n) g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
    if (b.c) g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
    g.computeBoundingSphere();
    return g;
  }
  function mergeEnemyVisual(e) {
    if (!VA.toon || !VA.outlineMat) return;
    var root = e.mesh;
    root.updateMatrixWorld(true);
    var keep = [];
    function mark(v) {
      if (!v) return;
      if (Array.isArray(v)) { for (var i = 0; i < v.length; i++) mark(v[i]); return; }
      if (v.isMesh) keep.push(v);
    }
    for (var pk in e.parts) mark(e.parts[pk]);
    for (var pi = 0; pi < e.pupils.length; pi++) keep.push(e.pupils[pi].m);

    var invG = new THREE.Matrix4(), m4 = new THREE.Matrix4();
    function bakeGroup(G) {
      invG.copy(G.matrixWorld).invert();
      var toonB = { p: [], n: [], c: [] }, basicB = { p: [], c: [] }, outB = { p: [], n: [] };
      var remove = [];
      function tryMesh(m) {
        var mat = Array.isArray(m.material) ? m.material[0] : m.material;
        if (!mat || m.userData.isOutline) return false;
        if (mat.isMeshToonMaterial && !mat.map && !mat.transparent && !(mat.emissive && (mat.emissive.r + mat.emissive.g + mat.emissive.b) > 0.01)) {
          m4.multiplyMatrices(invG, m.matrixWorld);
          bakeGeo(toonB, m.geometry, m4, mat.color, true);
          remove.push(m);
          return true;
        }
        if (mat.isMeshBasicMaterial && !mat.map && !mat.transparent && mat.blending === THREE.NormalBlending) {
          m4.multiplyMatrices(invG, m.matrixWorld);
          bakeGeo(basicB, m.geometry, m4, mat.color, false);
          remove.push(m);
          return true;
        }
        return false;
      }
      function tryOutline(m) {
        var mat = m.material;
        if (!mat || !m.userData.isOutline || !mat.isShaderMaterial) return;
        m4.multiplyMatrices(invG, m.matrixWorld);
        bakeGeo(outB, m.geometry, m4, null, false);
        remove.push(m);
      }
      var kids = G.children.slice();
      for (var ci = 0; ci < kids.length; ci++) {
        var ch = kids[ci];
        if (ch.isGroup) { bakeGroup(ch); continue; }
        if (!ch.isMesh) continue;
        if (keep.indexOf(ch) >= 0) continue; // moved or scaled by the animation
        var hasPivotChild = false;
        for (var gi = 0; gi < ch.children.length; gi++) if (ch.children[gi].isGroup) hasPivotChild = true;
        if (hasPivotChild) continue;
        if (!tryMesh(ch)) continue;
        var ck = ch.children.slice();
        for (var cj = 0; cj < ck.length; cj++) tryOutline(ck[cj]);
      }
      if (toonB.p.length) {
        var tg = batchGeo(toonB);
        // Unlit vertex-coloured material: one shared material instance per
        // enemy so hurt flash / Warden gold tint can still recolour it.
        if (!e.mergedMat) {
          var tm = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
          tm.toneMapped = false;
          e.mergedMat = tm;
          e.mats.push(tm);
          e.matEm.push(0); e.matEI.push(1);
        }
        var tmesh = new THREE.Mesh(tg, e.mergedMat);
        tmesh.castShadow = false; tmesh.receiveShadow = false; tmesh.frustumCulled = false;
        tmesh.userData.enemyMerged = 'toon';
        G.add(tmesh);
        e.mergedGeos.push(tg);
        e.mergedMeshes.push(tmesh);
      }
      if (basicB.p.length) {
        var bg = batchGeo(basicB);
        var bmesh = new THREE.Mesh(bg, mergedBasicMat());
        bmesh.frustumCulled = false;
        bmesh.userData.enemyMerged = 'basic';
        G.add(bmesh);
        e.mergedGeos.push(bg);
        e.mergedMeshes.push(bmesh);
      }
      if (outB.p.length) {
        var og = batchGeo(outB);
        var omesh = new THREE.Mesh(og, VA.outlineMat(0.04));
        omesh.frustumCulled = false;
        omesh.userData.enemyMerged = 'outline';
        G.add(omesh);
        e.mergedGeos.push(og);
        e.mergedMeshes.push(omesh);
      }
      for (var ri = 0; ri < remove.length; ri++) if (remove[ri].parent) remove[ri].parent.remove(remove[ri]);
    }
    bakeGroup(root);
    root.updateMatrixWorld(true);
  }

  // ------------------------------------------------------ instanced enemy bodies
  // Enemies of one kind share the same merged body slots. Draw them through
  // one InstancedMesh per slot instead of one mesh per enemy. The per-enemy
  // groups stay in place (hidden) so walk, bob and death animations still
  // build their world matrices, and those matrices are copied into the batch.
  var INST_CAP = 64;
  var instGroups = {};
  var INST_TOON = null, INST_OUTLINE = null;
  var _instWhite = new THREE.Color(1, 1, 1);
  function instToonMat() {
    if (!INST_TOON) {
      INST_TOON = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
      INST_TOON.toneMapped = false;
    }
    return INST_TOON;
  }
  function instOutlineMat() {
    if (!INST_OUTLINE) {
      INST_OUTLINE = new THREE.ShaderMaterial({
        uniforms: { uThick: { value: 0.04 }, uColor: { value: new THREE.Color(0x14102b) } },
        vertexShader: [
          'uniform float uThick;',
          'void main(){',
          '  mat4 M = modelMatrix;',
          '#ifdef USE_INSTANCING',
          '  M = modelMatrix * instanceMatrix;',
          '#endif',
          '  vec3 s = vec3(length(M[0].xyz), length(M[1].xyz), length(M[2].xyz));',
          '  vec3 off = normal * uThick / max(s, vec3(0.0001));',
          '  gl_Position = projectionMatrix * viewMatrix * M * vec4(position + off, 1.0);',
          '}'
        ].join('\n'),
        fragmentShader: 'uniform vec3 uColor; void main(){ gl_FragColor = vec4(uColor, 1.0); }',
        side: THREE.BackSide,
        fog: false
      });
    }
    return INST_OUTLINE;
  }
  function registerInstEnemy(e) {
    if (!VA.scene || !e.mergedMeshes || !e.mergedMeshes.length) return;
    if (e.kind === 'bagel') return; // sesame seed geometry is random per build
    var group = instGroups[e.kind];
    if (!group) {
      group = instGroups[e.kind] = { kind: e.kind, slots: [], members: [] };
      for (var i = 0; i < e.mergedMeshes.length; i++) {
        var mm = e.mergedMeshes[i], type = mm.userData.enemyMerged;
        if (!type) continue;
        var geo = mm.geometry.clone();
        var mat = type === 'toon' ? instToonMat() : (type === 'basic' ? mergedBasicMat() : instOutlineMat());
        var im = new THREE.InstancedMesh(geo, mat, INST_CAP);
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        im.frustumCulled = false;
        im.castShadow = false; im.receiveShadow = false;
        if (type === 'toon') {
          // r128 sizes instanceColor from im.count, so set colors before zeroing count.
          im.setColorAt(0, _instWhite);
          var ca = im.instanceColor.array;
          for (var ci = 0; ci < ca.length; ci += 3) { ca[ci] = 1; ca[ci + 1] = 1; ca[ci + 2] = 1; }
          im.instanceColor.needsUpdate = true;
        }
        im.count = 0;
        VA.scene.add(im);
        group.slots.push({ type: type, batch: im, color: type === 'toon' });
      }
      if (!group.slots.length) return;
    }
    if (e.mergedMeshes.length !== group.slots.length) return;
    for (var j = 0; j < e.mergedMeshes.length; j++) e.mergedMeshes[j].visible = false;
    e.instGroup = group;
    group.members.push(e);
  }
  function unregisterInstEnemy(e) {
    var g = e.instGroup;
    if (!g) return;
    e.instGroup = null;
    var i = g.members.indexOf(e);
    if (i >= 0) { g.members[i] = g.members[g.members.length - 1]; g.members.pop(); }
    if (!g.members.length) {
      for (var s = 0; s < g.slots.length; s++) g.slots[s].batch.count = 0;
    }
  }
  function updateInstancedEnemies() {
    for (var kind in instGroups) {
      var g = instGroups[kind];
      var n = 0;
      for (var mi = 0; mi < g.members.length && n < INST_CAP; mi++) {
        var e = g.members[mi];
        e.mesh.updateMatrixWorld(true);
        var ms = e.mergedMeshes;
        for (var si = 0; si < g.slots.length; si++) {
          var slot = g.slots[si];
          slot.batch.setMatrixAt(n, ms[si].matrixWorld);
          if (slot.color) slot.batch.setColorAt(n, e.mergedMat ? e.mergedMat.color : _instWhite);
        }
        n++;
      }
      for (var sj = 0; sj < g.slots.length; sj++) {
        var b = g.slots[sj].batch;
        b.count = n;
        b.instanceMatrix.needsUpdate = true;
        if (g.slots[sj].color && b.instanceColor) b.instanceColor.needsUpdate = true;
      }
    }
  }

  // ---------------------------------------------------------------- builders
  function newEnemy(kind, o) {
    o = o || {};
    var d = DEFS[kind];
    var sz = o.size || 1;
    var hp0 = o.hp !== undefined ? o.hp : d.hp * (o.hpm !== undefined ? o.hpm : hpMult) * dif().hp;
    var root = new THREE.Group();
    var e = {
      kind: kind,
      pos: new THREE.Vector3(),
      radius: d.radius * sz,
      height: d.height * sz,
      hp: hp0,
      maxHp: hp0,
      speed: d.speed * (o.speedMul || 1),
      points: o.points !== undefined ? o.points : d.points,
      dead: false,
      mesh: root,
      mats: [], matEm: [], matEI: [], mc: {},
      pupils: [],
      flashT: 0, flashOn: false,
      yaw: 0,
      mv: 0,
      cd: 0.4 + Math.random() * 0.4,
      atk: 0,
      ph: Math.random() * 6.28,
      spawnT: 0,
      pop: 0, stT: 0, lx: 0, lz: 0, detT: 0, detSide: 1,
      strafe: Math.random() < 0.5 ? 1 : -1, strafeT: 1 + Math.random() * 2,
      los: true, losT: 0,
      state: 0, stateT: 0,
      parts: {},
      barT: 0, bar: null, accI: [], accPh: Math.random() * 6.28,
      stun: 0, fly: false, gen: o.gen || 0, size: sz, own: [], cd2: 0, stars: null,
      mergedGeos: [], mergedMeshes: [], instGroup: null, mergedMat: null, mergedTint: null,
      takeDamage: null
    };
    e.takeDamage = function (amount, hitPoint) {
      if (e.kind === 'oven' && !e.dead && VA.Player && VA.Player.pos) {
        // lid shield: only 30% damage when the player is in front
        var px = VA.Player.pos.x - e.pos.x, pz = VA.Player.pos.z - e.pos.z;
        var pl = Math.sqrt(px * px + pz * pz) || 1;
        if ((px * Math.sin(e.yaw) + pz * Math.cos(e.yaw)) / pl > 0.35) {
          amount *= 0.3;
          if (hitPoint) burst(hitPoint.x, hitPoint.y, hitPoint.z, 0xffe9a0, 3);
        }
      }
      damageEnemy(e, amount, hitPoint);
    };
    return e;
  }

  function rivet(e, parent, x, y, z, r, color) {
    return part(e, parent, G.sphereLo, color === undefined ? 0xc9cdd8 : color, x, y, z, { sx: r, sy: r, sz: r, ol: 0, cast: false });
  }
  function brow(e, parent, x, y, z, w, rz, color) {
    return part(e, parent, G.box, color === undefined ? 0x14102b : color, x, y, z, { sx: w, sy: w * 0.26, sz: 0.06, rz: rz, ol: 0.015, cast: false });
  }

  function buildBumbler(e) {
    var P = e.parts, r = e.mesh, s, i;
    var body = P.body = pivot(r, 0, 0, 0);
    var blue = 0x3ea6ff, dark = 0x1f6fcf, navy = 0x2b3a67, gold = 0xffd23f, steel = 0xc9cdd8;
    // legs: shin, knee joint, cuff, shoe with toe cap and rivets
    P.legL = pivot(body, -0.22, 0.5, 0);
    P.legR = pivot(body, 0.22, 0.5, 0);
    for (s = -1; s <= 1; s += 2) {
      var lg = s < 0 ? P.legL : P.legR;
      part(e, lg, G.cyl, navy, 0, -0.22, 0, { sx: 0.13, sy: 0.44, sz: 0.13 });
      part(e, lg, G.sphere, steel, 0, -0.2, 0.02, { sx: 0.11, sy: 0.11, sz: 0.11, ol: 0.02 });
      part(e, lg, G.cyl, gold, 0, -0.37, 0, { sx: 0.17, sy: 0.06, sz: 0.17, ol: 0.02 });
      part(e, lg, G.box, gold, 0, -0.46, 0.08, { sx: 0.26, sy: 0.12, sz: 0.4 });
      part(e, lg, G.sphere, 0xffe98a, 0, -0.45, 0.28, { sx: 0.13, sy: 0.08, sz: 0.1, ol: 0.02 });
      rivet(e, lg, -0.14, -0.45, 0.02, 0.03); rivet(e, lg, 0.14, -0.45, 0.02, 0.03);
    }
    // mailbox torso with base trim, top trim and a rounded arch
    var torso = P.torso = pivot(body, 0, 0, 0);
    part(e, torso, G.box, blue, 0, 0.95, 0, { sx: 0.95, sy: 0.9, sz: 1.0 });
    part(e, torso, G.box, navy, 0, 0.53, 0, { sx: 1.02, sy: 0.1, sz: 1.06, ol: 0.025 });
    part(e, torso, G.box, gold, 0, 1.39, 0, { sx: 0.99, sy: 0.07, sz: 1.04, ol: 0.02 });
    var arch = part(e, torso, G.halfCyl, blue, 0, 1.4, 0, { sx: 0.475, sy: 1.0, sz: 0.475 });
    arch.rotation.order = 'ZXY';
    arch.rotation.set(Math.PI / 2, 0, Math.PI / 2);
    // door panel, rivets, nameplate
    part(e, torso, G.box, dark, 0, 0.88, 0.505, { sx: 0.78, sy: 0.64, sz: 0.04, ol: 0.02 });
    for (s = -1; s <= 1; s += 2) {
      rivet(e, torso, s * 0.33, 0.62, 0.535, 0.035); rivet(e, torso, s * 0.33, 1.14, 0.535, 0.035);
    }
    part(e, torso, G.box, 0xffffff, 0, 1.06, 0.535, { sx: 0.3, sy: 0.11, sz: 0.03, ol: 0.01, cast: false });
    for (i = -1; i <= 1; i++) part(e, torso, G.box, 0x14102b, i * 0.09, 1.06, 0.555, { sx: 0.05, sy: 0.06, sz: 0.01, ol: 0, cast: false });
    // mail slot mouth with teeth
    part(e, torso, G.box, 0x14102b, 0, 0.78, 0.535, { sx: 0.56, sy: 0.09, sz: 0.03, ol: 0, cast: false });
    for (i = 0; i < 4; i++) part(e, torso, G.box, 0xffffff, -0.21 + i * 0.14, 0.82, 0.55, { sx: 0.08, sy: 0.05, sz: 0.02, ol: 0, cast: false });
    for (i = 0; i < 3; i++) part(e, torso, G.box, 0xffffff, -0.14 + i * 0.14, 0.74, 0.55, { sx: 0.07, sy: 0.04, sz: 0.02, ol: 0, cast: false });
    // googly eyes and angry brows on the arch
    eye(e, torso, -0.2, 1.42, 0.43, 0.2);
    eye(e, torso, 0.2, 1.42, 0.43, 0.2);
    brow(e, torso, -0.2, 1.68, 0.52, 0.3, -0.38);
    brow(e, torso, 0.2, 1.68, 0.52, 0.3, 0.38);
    // antenna with pulsing bulb
    part(e, torso, G.cyl, steel, -0.18, 1.97, -0.05, { sx: 0.02, sy: 0.3, sz: 0.02, ol: 0.015 });
    P.bulb = part(e, torso, G.sphere, 0xff3b3b, -0.18, 2.16, -0.05, { sx: 0.08, sy: 0.08, sz: 0.08, em: 0xff3b3b, ol: 0.02 });
    // side panel rivets
    for (s = -1; s <= 1; s += 2) {
      for (i = 0; i < 4; i++) rivet(e, torso, s * 0.485, i < 2 ? 0.7 : 1.1, i % 2 ? 0.3 : -0.3, 0.03);
    }
    // shoulder pads
    part(e, torso, G.sphere, dark, -0.57, 1.22, 0, { sx: 0.17, sy: 0.12, sz: 0.19, ol: 0.025 });
    part(e, torso, G.sphere, dark, 0.57, 1.22, 0, { sx: 0.17, sy: 0.12, sz: 0.19, ol: 0.025 });
    // flag on the side
    part(e, torso, G.cyl, steel, 0.52, 1.25, -0.05, { sx: 0.035, sy: 0.7, sz: 0.035, ol: 0.02 });
    part(e, torso, G.sphere, gold, 0.52, 1.62, -0.05, { sx: 0.05, sy: 0.05, sz: 0.05, ol: 0.015 });
    P.flag = pivot(torso, 0.52, 1.5, -0.05);
    part(e, P.flag, G.box, 0xff3b3b, 0.0, 0.0, 0.17, { sx: 0.05, sy: 0.2, sz: 0.34, ol: 0.025 });
    part(e, P.flag, G.box, 0xffffff, 0.0, 0.0, 0.2, { sx: 0.07, sy: 0.06, sz: 0.2, ol: 0, cast: false });
    // arms with cuffs and gloved fists
    P.armL = pivot(torso, -0.55, 1.15, 0);
    P.armR = pivot(torso, 0.55, 1.15, 0);
    for (s = -1; s <= 1; s += 2) {
      var arm = s < 0 ? P.armL : P.armR;
      part(e, arm, G.cyl, navy, 0, -0.28, 0, { sx: 0.075, sy: 0.56, sz: 0.075, ol: 0.025 });
      part(e, arm, G.cyl, steel, 0, -0.48, 0, { sx: 0.11, sy: 0.07, sz: 0.11, ol: 0.02 });
      part(e, arm, G.sphere, gold, 0, -0.6, 0, { sx: 0.14, sy: 0.14, sz: 0.14, ol: 0.03 });
      part(e, arm, G.sphere, gold, s * 0.1, -0.56, 0.06, { sx: 0.06, sy: 0.06, sz: 0.06, ol: 0.02 });
    }
  }

  function buildZoomkin(e) {
    var P = e.parts, r = e.mesh, s, k, t;
    var body = P.body = pivot(r, 0, 0, 0);
    // skates: boot, cuff, laces, toe stopper, wheels with spokes
    var wheels = P.wheels = [];
    for (s = -1; s <= 1; s += 2) {
      part(e, body, G.box, 0xff3b6b, s * 0.26, 0.26, 0.02, { sx: 0.24, sy: 0.14, sz: 0.62 });
      part(e, body, G.box, 0xff6b8e, s * 0.26, 0.4, -0.06, { sx: 0.22, sy: 0.16, sz: 0.3 });
      for (k = 0; k < 3; k++) part(e, body, G.box, 0xffffff, s * 0.26, 0.345, 0.04 + k * 0.1, { sx: 0.14, sy: 0.02, sz: 0.035, ol: 0, cast: false });
      part(e, body, G.sphere, 0xffd23f, s * 0.26, 0.24, 0.35, { sx: 0.06, sy: 0.06, sz: 0.06, ol: 0.02, cast: false });
      for (k = 0; k < 2; k++) {
        var w = part(e, body, G.cyl, 0xffd23f, s * 0.26, 0.13, k === 0 ? -0.2 : 0.22,
          { sx: 0.13, sy: 0.07, sz: 0.13, rz: Math.PI / 2, ol: 0.025 });
        part(e, w, G.box, 0xffffff, 0, 0, 0, { sx: 1.7, sy: 1.3, sz: 0.3, ol: 0, cast: false });
        wheels.push(w);
      }
    }
    // pumpkin (squash/lean pivot)
    var pk = P.pk = pivot(body, 0, 0.82, 0);
    var orange = 0xff8a1f;
    part(e, pk, G.sphere, orange, 0, 0, 0, { sx: 0.5, sy: 0.43, sz: 0.5 });
    part(e, pk, G.sphere, 0xff7a0a, 0, 0, 0, { sx: 0.5, sy: 0.4, sz: 0.3, ol: 0 });
    part(e, pk, G.sphere, 0xff7a0a, 0, 0, 0, { sx: 0.3, sy: 0.4, sz: 0.5, ol: 0 });
    part(e, pk, G.sphere, 0xff9a33, 0, 0, 0, { sx: 0.43, sy: 0.4, sz: 0.43, ry: 0.78, ol: 0 });
    // stem, curly vine, two leaves
    P.stem = pivot(pk, 0, 0.4, 0);
    part(e, P.stem, G.cyl, 0x4fbf4a, 0, 0.08, 0, { sx: 0.08, sy: 0.22, sz: 0.08, ol: 0.03 });
    part(e, P.stem, G.sphere, 0x4fbf4a, 0.1, 0.16, 0, { sx: 0.14, sy: 0.03, sz: 0.08, rz: 0.4, ol: 0.02 });
    part(e, P.stem, G.sphere, 0x3a9f3a, -0.09, 0.1, 0.02, { sx: 0.11, sy: 0.025, sz: 0.07, rz: -0.5, ry: 0.5, ol: 0.015 });
    part(e, P.stem, G.torusVine, 0x4fbf4a, 0.0, 0.2, 0.06, { ry: 0.6, rz: 0.5, ol: 0 });
    // face: eyes, mischievous brows, cheeks, nose, grin with teeth and dimples
    eye(e, pk, -0.18, 0.12, 0.4, 0.14);
    eye(e, pk, 0.18, 0.12, 0.4, 0.14);
    brow(e, pk, -0.19, 0.31, 0.36, 0.2, -0.4);
    brow(e, pk, 0.19, 0.31, 0.36, 0.2, 0.4);
    part(e, pk, G.sphere, 0xff6f91, -0.32, -0.04, 0.35, { sx: 0.08, sy: 0.05, sz: 0.04, ry: -0.7, ol: 0, cast: false });
    part(e, pk, G.sphere, 0xff6f91, 0.32, -0.04, 0.35, { sx: 0.08, sy: 0.05, sz: 0.04, ry: 0.7, ol: 0, cast: false });
    part(e, pk, G.cone, 0xc2410c, 0, -0.01, 0.5, { sx: 0.05, sy: 0.08, sz: 0.04, rx: Math.PI / 2, ol: 0, cast: false });
    part(e, pk, G.box, 0x14102b, 0, -0.15, 0.43, { sx: 0.46, sy: 0.13, sz: 0.05, ol: 0, cast: false });
    part(e, pk, G.box, 0x14102b, -0.25, -0.1, 0.41, { sx: 0.04, sy: 0.1, sz: 0.03, rz: -0.4, ol: 0, cast: false });
    part(e, pk, G.box, 0x14102b, 0.25, -0.1, 0.41, { sx: 0.04, sy: 0.1, sz: 0.03, rz: 0.4, ol: 0, cast: false });
    for (t = -2; t <= 2; t++) {
      part(e, pk, G.box, 0xffffff, t * 0.09, t % 2 ? -0.11 : -0.2, 0.455, { sx: 0.06, sy: 0.06, sz: 0.03, ol: 0, cast: false });
    }
    // stubby swinging arms with gloves
    P.armL = pivot(pk, -0.49, 0, 0.04);
    P.armR = pivot(pk, 0.49, 0, 0.04);
    for (s = -1; s <= 1; s += 2) {
      var am = s < 0 ? P.armL : P.armR;
      part(e, am, G.cyl, 0xff7a0a, 0, -0.1, 0, { sx: 0.05, sy: 0.2, sz: 0.05, ol: 0.02 });
      part(e, am, G.sphere, 0xffd23f, 0, -0.23, 0, { sx: 0.09, sy: 0.09, sz: 0.09, ol: 0.025 });
    }
  }

  function buildGunner(e) {
    var P = e.parts, r = e.mesh, s, i;
    var body = P.body = pivot(r, 0, 0, 0);
    var teal = 0x19d3c5, gold = 0xffd23f, steel = 0xc9cdd8;
    P.legL = pivot(body, -0.25, 0.4, 0);
    P.legR = pivot(body, 0.25, 0.4, 0);
    for (s = -1; s <= 1; s += 2) {
      var lg = s < 0 ? P.legL : P.legR;
      part(e, lg, G.cyl, 0x14102b, 0, -0.2, 0, { sx: 0.12, sy: 0.4, sz: 0.12, ol: 0.025 });
      part(e, lg, G.cyl, teal, 0, -0.32, 0, { sx: 0.155, sy: 0.07, sz: 0.155, ol: 0.02 });
      part(e, lg, G.box, gold, 0, -0.4, 0.07, { sx: 0.25, sy: 0.1, sz: 0.36 });
      part(e, lg, G.sphere, 0xffe98a, 0, -0.39, 0.24, { sx: 0.12, sy: 0.07, sz: 0.09, ol: 0.02 });
    }
    var k = P.kettle = pivot(body, 0, 1.0, 0);
    part(e, k, G.sphere, teal, 0, 0, 0, { sx: 0.65, sy: 0.55, sz: 0.65 });
    // gloss patch
    part(e, k, G.sphere, 0x8ff7ee, -0.4, 0.3, 0.36, { sx: 0.09, sy: 0.16, sz: 0.04, rz: 0.5, ry: -0.7, ol: 0, cast: false });
    // belt with buckle and rivets (below the mouth)
    part(e, k, G.cyl, gold, 0, -0.3, 0, { sx: 0.585, sy: 0.08, sz: 0.585, ol: 0.02 });
    part(e, k, G.box, 0x14102b, 0, -0.3, 0.59, { sx: 0.17, sy: 0.13, sz: 0.05, ol: 0.02 });
    part(e, k, G.box, gold, 0, -0.3, 0.62, { sx: 0.09, sy: 0.07, sz: 0.02, ol: 0, cast: false });
    for (i = 1; i < 8; i++) {
      var ba = i * 0.785;
      rivet(e, k, Math.sin(ba) * 0.585, -0.3, Math.cos(ba) * 0.585, 0.03, steel);
    }
    // lid with hinge, knob and whistle
    P.lid = pivot(k, 0, 0.5, 0);
    part(e, P.lid, G.sphere, 0x12a89c, 0, 0, 0, { sx: 0.4, sy: 0.2, sz: 0.4 });
    part(e, P.lid, G.box, 0x14102b, 0, -0.04, -0.37, { sx: 0.16, sy: 0.1, sz: 0.08, ol: 0.02, cast: false });
    part(e, P.lid, G.sphere, gold, 0, 0.2, 0, { sx: 0.1, sy: 0.1, sz: 0.1, ol: 0.03 });
    part(e, P.lid, G.cyl, 0xff5d5d, 0.24, 0.14, 0.04, { sx: 0.045, sy: 0.14, sz: 0.045, ol: 0.02 });
    part(e, P.lid, G.sphere, 0xff5d5d, 0.24, 0.22, 0.04, { sx: 0.06, sy: 0.04, sz: 0.06, ol: 0.015 });
    // spout (left, tilted) with rim
    part(e, k, G.cylTaper, teal, -0.7, 0.18, 0, { sx: 0.18, sy: 0.5, sz: 0.18, rz: 0.95 });
    part(e, k, G.cyl, 0x14102b, -0.9, 0.33, 0, { sx: 0.115, sy: 0.04, sz: 0.115, rz: 0.95, ol: 0.015 });
    // handle on the back
    part(e, k, G.torusHandle, 0x14102b, 0, 0.15, -0.62, { sx: 1.1, sy: 1.1, sz: 1.1, ry: Math.PI / 2, ol: 0.02 });
    // face: eyes with highlights, angry brows, flushed cheeks, fanged mouth
    eye(e, k, -0.22, 0.2, 0.55, 0.17);
    eye(e, k, 0.22, 0.2, 0.55, 0.17);
    brow(e, k, -0.22, 0.4, 0.4, 0.26, -0.45);
    brow(e, k, 0.22, 0.4, 0.4, 0.26, 0.45);
    part(e, k, G.sphere, 0xff9a5a, -0.36, 0.02, 0.5, { sx: 0.08, sy: 0.05, sz: 0.03, ry: -0.6, ol: 0, cast: false });
    part(e, k, G.sphere, 0xff9a5a, 0.36, 0.02, 0.5, { sx: 0.08, sy: 0.05, sz: 0.03, ry: 0.6, ol: 0, cast: false });
    part(e, k, G.box, 0x14102b, 0, -0.1, 0.63, { sx: 0.34, sy: 0.08, sz: 0.04, ol: 0, cast: false });
    part(e, k, G.box, 0xffffff, -0.1, -0.06, 0.65, { sx: 0.05, sy: 0.07, sz: 0.02, ol: 0, cast: false });
    part(e, k, G.box, 0xffffff, 0.1, -0.06, 0.65, { sx: 0.05, sy: 0.07, sz: 0.02, ol: 0, cast: false });
    // arms: left hangs, right holds the blaster
    P.armL = pivot(k, -0.68, -0.1, 0.1);
    part(e, P.armL, G.cyl, 0x14102b, 0, -0.25, 0, { sx: 0.07, sy: 0.5, sz: 0.07, ol: 0.025 });
    part(e, P.armL, G.cyl, gold, 0, -0.42, 0, { sx: 0.1, sy: 0.06, sz: 0.1, ol: 0.02 });
    part(e, P.armL, G.sphere, gold, 0, -0.52, 0, { sx: 0.12, sy: 0.12, sz: 0.12, ol: 0.03 });
    P.armR = pivot(k, 0.66, -0.05, 0.1);
    part(e, P.armR, G.cyl, 0x14102b, 0, -0.1, 0.15, { sx: 0.07, sy: 0.4, sz: 0.07, rx: 1.2, ol: 0.025 });
    var gun = pivot(P.armR, 0.0, -0.1, 0.5);
    part(e, gun, G.box, 0x8a5cff, 0, 0, 0.1, { sx: 0.2, sy: 0.22, sz: 0.55 });
    part(e, gun, G.box, 0x2b2358, 0, 0.14, 0.2, { sx: 0.05, sy: 0.08, sz: 0.12, ol: 0.015, cast: false });
    part(e, gun, G.box, 0x2b2358, 0, -0.2, -0.05, { sx: 0.1, sy: 0.24, sz: 0.13, rx: 0.2, ol: 0.02 });
    part(e, gun, G.cyl, 0x2b2358, 0, 0, 0.5, { sx: 0.07, sy: 0.4, sz: 0.07, rx: Math.PI / 2, ol: 0.025 });
    part(e, gun, G.cyl, gold, 0, 0, 0.36, { sx: 0.11, sy: 0.04, sz: 0.11, rx: Math.PI / 2, ol: 0.015, cast: false });
    part(e, gun, G.cyl, gold, 0, 0, 0.5, { sx: 0.11, sy: 0.04, sz: 0.11, rx: Math.PI / 2, ol: 0.015, cast: false });
    P.tip = new THREE.Mesh(G.sphere, M.tipGlow);
    P.tip.position.set(0, 0, 0.72);
    P.tip.scale.set(0.09, 0.09, 0.09);
    gun.add(P.tip);
    // steam puffs: three from the spout, one from the whistle
    P.steam = [];
    for (i = 0; i < 4; i++) {
      var sm = new THREE.Mesh(G.sphereLo, M.steam);
      k.add(sm);
      P.steam.push(sm);
    }
  }

  function buildBagel(e) {
    var P = e.parts, r = e.mesh, i, s, a, b, rr;
    var dough = 0xe0a458, crust = 0xc27d36, brown = 0x7a4a24, dkBrown = 0x5b3718, gold = 0xffd23f;
    var body = P.body = pivot(r, 0, 0, 0);
    // legs with boots, straps and toe caps
    P.legL = pivot(body, -0.7, 0.75, 0);
    P.legR = pivot(body, 0.7, 0.75, 0);
    for (s = -1; s <= 1; s += 2) {
      var lg = s < 0 ? P.legL : P.legR;
      part(e, lg, G.cyl, brown, 0, -0.35, 0, { sx: 0.38, sy: 0.75, sz: 0.38, ol: 0.06 });
      part(e, lg, G.cyl, dkBrown, 0, -0.55, 0, { sx: 0.43, sy: 0.12, sz: 0.43, ol: 0.04 });
      part(e, lg, G.box, dkBrown, 0, -0.72, 0.18, { sx: 0.8, sy: 0.22, sz: 1.0, ol: 0.06 });
      part(e, lg, G.sphere, dough, 0, -0.68, 0.62, { sx: 0.34, sy: 0.17, sz: 0.2, ol: 0.04 });
      rivet(e, lg, -0.3, -0.55, 0.35, 0.06, gold); rivet(e, lg, 0.3, -0.55, 0.35, 0.06, gold);
    }
    // hip belt with buckle and studs
    part(e, body, G.box, dkBrown, 0, 0.95, 0, { sx: 1.5, sy: 0.22, sz: 1.4, ol: 0.04 });
    part(e, body, G.box, gold, 0, 0.95, 0.71, { sx: 0.38, sy: 0.3, sz: 0.06, ol: 0.03 });
    part(e, body, G.box, dkBrown, 0, 0.95, 0.75, { sx: 0.2, sy: 0.14, sz: 0.04, ol: 0, cast: false });
    for (i = -1; i <= 1; i += 2) { rivet(e, body, i * 0.5, 0.95, 0.71, 0.05, gold); rivet(e, body, i * 0.68, 0.95, 0.5, 0.05, gold); }
    // the bagel ring (axis +Z, faces the player)
    var ring = P.ring = pivot(body, 0, 2.5, 0);
    part(e, ring, G.torusBagel, dough, 0, 0, 0, { ol: 0.07 });
    part(e, ring, G.torusBagel, crust, 0, 0, -0.04, { sx: 1.0, sy: 1.0, sz: 0.7, ol: 0, cast: false });
    // toasted crust patches
    var patchA = [0.25, 0.8, 2.5, 3.05, 3.7, 4.0, 5.6, 6.1];
    for (i = 0; i < patchA.length; i++) {
      a = patchA[i];
      part(e, ring, G.sphereLo, crust, Math.cos(a) * 1.3, Math.sin(a) * 1.3, 0.63,
        { sx: 0.3, sy: 0.17, sz: 0.05, rz: a + 1.57, ol: 0, cast: false });
    }
    // sesame seeds with random placement, size and colour
    var arcs = [[0.0, 0.95], [2.25, 4.15], [5.3, 6.28]];
    var seedCol = [0xfff1c9, 0xf3dca0, 0xfff1c9, 0x5a3a1d];
    for (i = 0; i < 24; i++) {
      var arc = arcs[i % 3 === 1 ? 1 : (i % 3 === 0 ? 0 : (i % 2 ? 1 : 2))];
      a = arc[0] + Math.random() * (arc[1] - arc[0]);
      b = 0.55 + Math.random() * 0.95;
      rr = 1.3 + 0.65 * Math.cos(b);
      var sz = 0.07 + Math.random() * 0.06;
      part(e, ring, G.sphereLo, seedCol[i & 3], Math.cos(a) * rr, Math.sin(a) * rr, 0.65 * Math.sin(b),
        { sx: sz * 1.8, sy: sz, sz: sz, rz: a + 1.57 + (Math.random() - 0.5) * 0.8, ol: 0, cast: false });
    }
    // sesame crown with gems
    var crownY = 1.3 + 0.65 - 0.06;
    part(e, ring, G.cyl, gold, 0, crownY, 0.05, { sx: 0.62, sy: 0.12, sz: 0.4, ol: 0.04 });
    for (var c = -2; c <= 2; c++) {
      part(e, ring, G.cone, gold, c * 0.27, crownY + 0.26 + (2 - Math.abs(c)) * 0.04, 0.05,
        { sx: 0.14, sy: 0.4 + (2 - Math.abs(c)) * 0.08, sz: 0.14, rz: -c * 0.12, ol: 0.04 });
      part(e, ring, G.sphereLo, 0xfff1c9, c * 0.27 - c * 0.04, crownY + 0.5 + (2 - Math.abs(c)) * 0.1, 0.05,
        { sx: 0.06, sy: 0.06, sz: 0.06, ol: 0, cast: false });
    }
    part(e, ring, G.sphere, 0xff3b3b, 0, crownY, 0.45, { sx: 0.09, sy: 0.09, sz: 0.06, em: 0xff3b3b, ol: 0.02, cast: false });
    part(e, ring, G.sphere, 0x3ea6ff, -0.3, crownY, 0.43, { sx: 0.06, sy: 0.06, sz: 0.05, em: 0x3ea6ff, ol: 0.015, cast: false });
    part(e, ring, G.sphere, 0x3ea6ff, 0.3, crownY, 0.43, { sx: 0.06, sy: 0.06, sz: 0.05, em: 0x3ea6ff, ol: 0.015, cast: false });
    // face: big eyes with highlights, heavy brows, scar, cheeks, fanged mouth
    eye(e, ring, -0.38, 1.22, 0.62, 0.27);
    eye(e, ring, 0.38, 1.22, 0.62, 0.27);
    part(e, ring, G.box, 0x7a2d1c, -0.38, 1.55, 0.7, { sx: 0.44, sy: 0.11, sz: 0.1, rz: -0.35, ol: 0.02, cast: false });
    part(e, ring, G.box, 0x7a2d1c, 0.38, 1.55, 0.7, { sx: 0.44, sy: 0.11, sz: 0.1, rz: 0.35, ol: 0.02, cast: false });
    part(e, ring, G.box, 0xffe6e0, 0.46, 1.34, 0.8, { sx: 0.035, sy: 0.4, sz: 0.02, rz: 0.55, ol: 0, cast: false });
    part(e, ring, G.box, 0xffe6e0, 0.46, 1.38, 0.81, { sx: 0.14, sy: 0.03, sz: 0.02, rz: -0.6, ol: 0, cast: false });
    part(e, ring, G.sphere, 0xff8aa0, -0.78, 0.95, 0.58, { sx: 0.16, sy: 0.1, sz: 0.05, ry: -0.5, ol: 0, cast: false });
    part(e, ring, G.sphere, 0xff8aa0, 0.78, 0.95, 0.58, { sx: 0.16, sy: 0.1, sz: 0.05, ry: 0.5, ol: 0, cast: false });
    part(e, ring, G.box, 0x14102b, 0, -1.3, 0.66, { sx: 0.9, sy: 0.26, sz: 0.08, ol: 0, cast: false });
    part(e, ring, G.box, 0xff5d6c, 0.18, -1.37, 0.7, { sx: 0.3, sy: 0.1, sz: 0.03, ol: 0, cast: false });
    for (var t = -3; t <= 3; t++) {
      part(e, ring, G.box, 0xffffff, t * 0.12, -1.22, 0.71, { sx: 0.09, sy: 0.1, sz: 0.04, ol: 0, cast: false });
    }
    part(e, ring, G.cone, 0xffffff, -0.34, -1.16, 0.73, { sx: 0.07, sy: 0.17, sz: 0.05, rx: Math.PI, ol: 0, cast: false });
    part(e, ring, G.cone, 0xffffff, 0.34, -1.16, 0.73, { sx: 0.07, sy: 0.17, sz: 0.05, rx: Math.PI, ol: 0, cast: false });
    // arms: shoulder ball, spiked cuff, knuckled fist
    P.armL = pivot(body, -2.1, 3.0, 0.2);
    P.armR = pivot(body, 2.1, 3.0, 0.2);
    for (s = -1; s <= 1; s += 2) {
      var arm = s < 0 ? P.armL : P.armR;
      part(e, arm, G.sphere, dkBrown, 0, 0, 0, { sx: 0.36, sy: 0.36, sz: 0.36, ol: 0.05 });
      part(e, arm, G.cyl, brown, 0, -0.5, 0, { sx: 0.2, sy: 1.0, sz: 0.2, ol: 0.05 });
      part(e, arm, G.cyl, dkBrown, 0, -0.95, 0, { sx: 0.27, sy: 0.18, sz: 0.27, ol: 0.04 });
      part(e, arm, G.cone, gold, 0.34, -0.95, 0, { sx: 0.08, sy: 0.2, sz: 0.08, rz: -Math.PI / 2, ol: 0.02, cast: false });
      part(e, arm, G.cone, gold, -0.34, -0.95, 0, { sx: 0.08, sy: 0.2, sz: 0.08, rz: Math.PI / 2, ol: 0.02, cast: false });
      part(e, arm, G.cone, gold, 0, -0.95, 0.34, { sx: 0.08, sy: 0.2, sz: 0.08, rx: Math.PI / 2, ol: 0.02, cast: false });
      part(e, arm, G.cone, gold, 0, -0.95, -0.34, { sx: 0.08, sy: 0.2, sz: 0.08, rx: -Math.PI / 2, ol: 0.02, cast: false });
      part(e, arm, G.sphere, 0xe0a458, 0, -1.2, 0, { sx: 0.5, sy: 0.5, sz: 0.5, ol: 0.06 });
      for (i = -1; i <= 1; i++) part(e, arm, G.sphere, 0xf0b96e, i * 0.2, -1.1, 0.44, { sx: 0.11, sy: 0.11, sz: 0.11, ol: 0.03, cast: false });
    }

    // slam telegraph (ground ring + filling disc), not outlined, additive-ish
    P.ringMat = bmat({ color: 0xff3b3b, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
    P.discMat = bmat({ color: 0xff5d5d, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false });
    P.slamRing = new THREE.Mesh(G.slamRing, P.ringMat);
    P.slamDisc = new THREE.Mesh(G.slamDisc, P.discMat);
    P.slamRing.rotation.x = -Math.PI / 2; P.slamRing.position.y = 0.07;
    P.slamDisc.rotation.x = -Math.PI / 2; P.slamDisc.position.y = 0.06;
    P.slamRing.visible = false; P.slamDisc.visible = false;
    r.add(P.slamRing); r.add(P.slamDisc);
    e.cd = 3.0; // first slam a bit sooner
  }

  var BUILD = { bumbler: buildBumbler, zoomkin: buildZoomkin, gunner: buildGunner, bagel: buildBagel };
  var ANIM = {};
  // (new kinds register themselves below: BUILD.xxx = ..., AI.xxx = ..., ANIM.xxx = ...)

  // ---------------------------------------------------------------- collisions
  function resolveWalls(e) {
    var cols = VA.colliders;
    if (!cols) return;
    var pos = e.pos, r = e.radius, h = e.height;
    for (var i = 0; i < cols.length; i++) {
      var c = cols[i];
      if (c.maxY <= 0.3 || c.minY >= h - 0.1) continue;
      var cx = pos.x < c.minX ? c.minX : (pos.x > c.maxX ? c.maxX : pos.x);
      var cz = pos.z < c.minZ ? c.minZ : (pos.z > c.maxZ ? c.maxZ : pos.z);
      var dx = pos.x - cx, dz = pos.z - cz;
      var d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) {
        var d = Math.sqrt(d2), k = (r - d) / d;
        pos.x += dx * k; pos.z += dz * k;
      } else {
        var l = pos.x - c.minX, rt = c.maxX - pos.x, t = pos.z - c.minZ, b = c.maxZ - pos.z;
        var m = Math.min(l, rt, t, b);
        if (m === l) pos.x = c.minX - r;
        else if (m === rt) pos.x = c.maxX + r;
        else if (m === t) pos.z = c.minZ - r;
        else pos.z = c.maxZ + r;
      }
    }
    pos.x = clamp(pos.x, -ARENA_LIM, ARENA_LIM);
    pos.z = clamp(pos.z, -ARENA_LIM, ARENA_LIM);
  }

  function insideSolid(x, z, rad) {
    var cols = VA.colliders;
    if (!cols) return false;
    for (var i = 0; i < cols.length; i++) {
      var c = cols[i];
      if (c.maxY <= 0.3 || c.minY >= 1.5) continue;
      if (x > c.minX - rad && x < c.maxX + rad && z > c.minZ - rad && z < c.maxZ + rad) return true;
    }
    return false;
  }

  function separate() {
    var list = VA.enemies;
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      if (a.fly) continue;
      for (var j = i + 1; j < list.length; j++) {
        var b = list[j];
        if (b.fly) continue;
        var dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
        var min = (a.radius + b.radius) * 0.9;
        var d2 = dx * dx + dz * dz;
        if (d2 >= min * min) continue;
        var d = Math.sqrt(d2);
        if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
        var push = (min - d) * 0.5, nx = dx / d, nz = dz / d;
        var wa = b.radius / (a.radius + b.radius), wb = 1 - wa;
        a.pos.x -= nx * push * 2 * wa; a.pos.z -= nz * push * 2 * wa;
        b.pos.x += nx * push * 2 * wb; b.pos.z += nz * push * 2 * wb;
      }
    }
  }

  // move with detour handling. dx,dz is the (unit-ish) desired direction.
  function walk(e, dx, dz, spd, dt) {
    if (e.detT > 0) {
      var s = DETOUR_S * e.detSide;
      var rx = dx * DETOUR_C - dz * s, rz = dx * s + dz * DETOUR_C;
      dx = rx; dz = rz;
    }
    e.pos.x += dx * spd * dt;
    e.pos.z += dz * spd * dt;
  }

  function stuckCheck(e, dt, wanted) {
    if (e.detT > 0) e.detT -= dt;
    if (!wanted) { e.stT = 0; return; }
    e.stT += dt;
    if (e.stT >= 0.6) {
      var mx = e.pos.x - e.lx, mz = e.pos.z - e.lz;
      if (mx * mx + mz * mz < (e.speed * 0.6 * 0.2) * (e.speed * 0.6 * 0.2)) {
        e.detT = 1.2;
        e.detSide = Math.random() < 0.5 ? -1 : 1;
        e.strafe = -e.strafe;
      }
      e.lx = e.pos.x; e.lz = e.pos.z; e.stT = 0;
    }
  }

  function turn(e, target, rate, dt) {
    var d = target - e.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    var m = rate * dt;
    e.yaw += d > m ? m : (d < -m ? -m : d);
  }

  // ---------------------------------------------------------------- damage / death
  function flashOn(e, on) {
    if (e.flashOn === on) return;
    e.flashOn = on;
    for (var i = 0; i < e.mats.length; i++) {
      var m = e.mats[i];
      if (!m.emissive) continue;
      if (on) { m.emissive.setHex(0xffffff); m.emissiveIntensity = 0.85; }
      else { m.emissive.setHex(e.matEm[i]); m.emissiveIntensity = e.matEI[i]; }
    }
    if (e.mergedMat) {
      if (on) e.mergedMat.color.setRGB(2.6, 2.6, 2.6);
      else if (e.mergedTint) e.mergedMat.color.setRGB(e.mergedTint[0], e.mergedTint[1], e.mergedTint[2]);
      else e.mergedMat.color.setRGB(1, 1, 1);
    }
  }

  function removeFromList(e) {
    var i = VA.enemies.indexOf(e);
    if (i >= 0) VA.enemies.splice(i, 1);
  }

  function startDying(e, boom) {
    e.dead = true;
    releaseBar(e);
    removeFromList(e);
    if (e.parts.slamRing) { e.parts.slamRing.visible = false; e.parts.slamDisc.visible = false; }
    if (e.parts.pulseRing) e.parts.pulseRing.visible = false;
    if (e.stars) e.stars.g.visible = false;
    var big = !!BOSS[e.kind];
    dying.push({ e: e, t: 0, dur: big ? 0.7 : (boom ? 0.22 : 0.32), boom: !!boom });
    var col = DEFS[e.kind].color;
    var cx = e.pos.x, cy = e.pos.y + e.height * 0.5, cz = e.pos.z;
    if (boom) {
      burst(cx, cy, cz, 0xff8a1f, 22);
      burst(cx, cy, cz, 0xffe066, 14);
    } else {
      burst(cx, cy, cz, col, big ? 30 : 14);
      burst(cx, cy + 0.2, cz, 0xffffff, big ? 20 : 6);
      if (big) { burst(cx, cy + 1.2, cz, 0xffd23f, 30); burst(cx, cy - 0.8, cz, 0xe0a458, 30); }
    }
    deathFx(e, !!boom);
    flashOn(e, true);
    emit('left', leftCount());
  }

  function damageEnemy(e, amount, hitPoint) {
    if (e.dead || !(amount > 0)) return;
    if (e.shield > 0) {
      var absorbed = Math.min(e.shield, amount);
      e.shield -= absorbed; amount -= absorbed;
      e.shieldT = 0;
      e.flashT = 0.1; e.barT = 2;
      flashOn(e, true);
      if (hitPoint) sparks(hitPoint.x, hitPoint.y, hitPoint.z, 0xffd23f);
      if (e.shield <= 0) {
        e.stun = Math.max(e.stun || 0, 0.8); // shield break staggers the warden
        burst(e.pos.x, e.pos.y + e.height * 0.6, e.pos.z, 0xffd23f, 18);
        emit('toast', 'SHIELD BROKEN', 0xffd23f);
      }
      if (!(amount > 0)) { emit('hit', false); return; }
    }
    e.hp -= amount;
    e.flashT = 0.1;
    e.barT = 2;
    if (hitPoint) sparks(hitPoint.x, hitPoint.y, hitPoint.z, DEFS[e.kind].color);
    flashOn(e, true);
    if (e.hp <= 0) {
      emit('hit', true);
      var pts = e.points;
      startDying(e, false);
      emit('killed', e.pos.x, e.pos.y + e.height * 0.6, e.pos.z, pts);
      if (VA.addScore) VA.addScore(Math.round(pts * scoreMult));
      if (e.kind === 'jelly' && e.gen === 0 && E.split) E.split(e);
      if (e.kind === 'polpetta' && e.gen === 0 && E.splitMeat) E.splitMeat(e);
      if (e.kind === 'mimic') { mimicKills++; mimicCool = 18; VA.bus.emit('mimic', 'dead'); }
    } else {
      emit('hit', false);
    }
  }

  function waveCount() { var n = 0; for (var i = 0; i < VA.enemies.length; i++) if (!VA.enemies[i].noWave) n++; return n; }
  function leftCount() { return waveCount() + Math.max(0, queue.length - qi); }
  function emitLeft() {
    var n = leftCount();
    if (n !== lastLeft) { lastLeft = n; emit('left', n); }
  }

  // ---------------------------------------------------------------- spawning
  function pickSpawn() {
    var P = VA.Player && VA.Player.pos;
    var x = 0, z = 0;
    for (var k = 0; k < 10; k++) {
      var a = Math.random() * TAU, r = 28 + Math.random() * 6;
      x = clamp(Math.cos(a) * r, -ARENA_LIM, ARENA_LIM);
      z = clamp(Math.sin(a) * r, -ARENA_LIM, ARENA_LIM);
      if (P) {
        var dx = x - P.x, dz = z - P.z;
        if (dx * dx + dz * dz < 100) continue;
      }
      if (insideSolid(x, z, 0.9)) continue;
      break;
    }
    spawnPt.x = x; spawnPt.z = z;
  }

  function spawnEnemy(kind, o, px, pz) {
    if (!VA.scene || !BUILD[kind]) return null;
    o = o || {};
    if (curMode === 'bossrush' && BOSS[kind] && o.hp === undefined) {
      o.hp = DEFS[kind].hp * (1 + 0.15 * (waveNo - 1)) * dif().hp;
    }
    var     e = newEnemy(kind, o);
    BUILD[kind](e);
    try { mergeEnemyVisual(e); } catch (mergeErr) { if (window.console) console.warn('enemy merge skipped', mergeErr); }
    applyChibiSquash(e);
    try { registerInstEnemy(e); } catch (instErr) { if (window.console) console.warn('enemy instancing skipped', instErr); }
    // Warden: a rare gold elite from wave 4 on. It has a shield that absorbs
    // damage, regenerates after 3 s without hits, and stuns the enemy when broken.
    if (!o.gen && wardenBudget > 0 && !BOSS[kind] && kind !== 'oven' && kind !== 'jelly' && Math.random() < 0.35) {
      wardenBudget--; wardenSpawned++;
      e.warden = true;
      e.hp = e.maxHp = e.hp * 2.2;
      e.maxShield = e.shield = e.maxHp * 0.45;
      e.shieldT = 0;
      e.points = Math.round(e.points * 2.5);
      for (var wi = 0; wi < e.mats.length; wi++) {
        var wm = e.mats[wi];
        if (wm.emissive) { wm.emissive.setHex(0xffb020); wm.emissiveIntensity = 0.35; e.matEm[wi] = 0xffb020; e.matEI[wi] = 0.35; }
      }
      if (e.mergedMat) { e.mergedTint = [1.22, 0.95, 0.6]; e.mergedMat.color.setRGB(e.mergedTint[0], e.mergedTint[1], e.mergedTint[2]); }
      var wrm = bmat({ color: 0xffc23f, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
      var wr = new THREE.Mesh(G.ring1, wrm);
      wr.rotation.x = -Math.PI / 2;
      wr.position.y = 0.1;
      wr.renderOrder = 2;
      e.mesh.add(wr);
      e.wardenRing = wr;
      if (wardenSpawned === 1) emit('toast', 'WARDEN INBOUND - BREAK ITS SHIELD', 0xffc23f);
    }
    if (px === undefined) { pickSpawn(); px = spawnPt.x; pz = spawnPt.z; }
    e.pos.set(px, 0, pz);
    if (kind === 'pigeon') { e.fly = true; e.hov = 6.5 + Math.random(); e.pos.y = e.hov; e.ang = Math.random() * TAU; e.dirC = Math.random() < 0.5 ? 1 : -1; }
    e.lx = e.pos.x; e.lz = e.pos.z;
    var P = VA.Player && VA.Player.pos;
    e.yaw = P ? Math.atan2(P.x - e.pos.x, P.z - e.pos.z) : 0;
    e.mesh.position.copy(e.pos);
    e.mesh.rotation.y = e.yaw;
    e.mesh.scale.set(0.01, 0.01, 0.01);
    VA.scene.add(e.mesh);
    VA.enemies.push(e);
    burst(e.pos.x, e.pos.y + 0.6, e.pos.z, DEFS[kind].color, BOSS[kind] ? 24 : 8);
    return e;
  }

  function readMode() {
    var m = null;
    try { m = VA.MODES && VA.profile ? VA.MODES[VA.profile.mode] : null; } catch (err) { m = null; }
    curMode = m && m.id ? m.id : (VA.profile && VA.profile.mode) || 'survival';
    if (curMode !== 'blitz' && curMode !== 'bossrush' && curMode !== 'adventure' && curMode !== 'unplugged') curMode = 'survival';
    scoreMult = m && typeof m.scoreMult === 'number' ? m.scoreMult : 1;
    if (curMode === 'blitz') { spawnGap = 0.2; wavePause = 1.5; maxAlive = 22; }
    else { spawnGap = SPAWN_GAP; wavePause = WAVE_PAUSE; maxAlive = MAX_ALIVE; }
  }

  var UNLOCK = { bumbler: 1, zoomkin: 2, gnocco: 3, gunner: 3, cannolo: 6, polpetta: 8, lampwick: 4, mortar: 5, pigeon: 7, jelly: 8, gauze: 9, oven: 10 };
  var BASEW = { gnocco: 1.5, cannolo: 1.3, polpetta: 1.1, bumbler: 3, zoomkin: 2, gunner: 2, lampwick: 1.6, mortar: 1.6, pigeon: 1.4, jelly: 1.4, gauze: 1.2, oven: 1.2 };
  var TIER3 = ['pigeon', 'jelly', 'gauze', 'oven'];

  function pickWeighted(kinds, n) {
    var easy = n > 10 ? Math.max(0.15, Math.pow(0.5, Math.ceil((n - 10) / 5))) : 1;
    var ws = [], total = 0, i, k, w;
    for (i = 0; i < kinds.length; i++) {
      k = kinds[i];
      w = BASEW[k];
      if (k === 'bumbler' || k === 'zoomkin' || k === 'gnocco') w *= easy;
      if (k === 'zoomkin' && curMode === 'blitz') w *= 2;
      ws.push(w); total += w;
    }
    var r = Math.random() * total, acc = 0;
    for (i = 0; i < kinds.length; i++) { acc += ws[i]; if (r < acc) return kinds[i]; }
    return kinds[0];
  }

  function buildQueue(n) {
    queue.length = 0; qi = 0;
    var base = Math.min(4 + 2 * n, 26);
    var count, i, k;
    if (curMode === 'blitz') count = Math.min(34, Math.round(base * 1.5 * dif().spawn));
    else count = Math.min(26, Math.round(base * dif().spawn));
    var t12 = [], t3 = [];
    for (k in UNLOCK) {
      if (!BUILD[k] || n < UNLOCK[k]) continue;
      if (TIER3.indexOf(k) >= 0) t3.push(k); else t12.push(k);
    }
    var bosses = [];
    var num = count;
    if (curMode === 'bossrush') {
      var nb = Math.min(1 + Math.floor((n - 1) / 3), 3);
      for (i = 0; i < nb; i++) {
        var bk = (n >= 15 && nb > 1) ? ((i % 2) ? 'toaster' : 'bagel') : (((n + i) % 2) ? 'bagel' : 'toaster');
        if (!BUILD[bk]) bk = 'bagel';
        bosses.push(bk);
      }
      num = Math.min(n, 6);
    } else if (n % 5 === 0) {
      if (n >= 15) { bosses.push('bagel'); if (BUILD.toaster) bosses.push('toaster'); }
      else if ((n / 5) % 2 === 0 && BUILD.toaster) bosses.push('toaster');
      else bosses.push('bagel');
      num = Math.floor(count / 2);
    }
    if (curMode === 'adventure' && n >= 21 && n <= 25) {
      var nbs = ['spindown', 'broil', 'freezerburn', 'kettlebell', 'ding'];
      var nbk = nbs[n - 21];
      if (BUILD[nbk]) bosses.push(nbk);
    }
    for (i = 0; i < bosses.length; i++) queue.push(bosses[i]);
    for (i = 0; i < num; i++) {
      if (n >= 7 && t3.length && Math.random() < 1 / 6) queue.push(pickWeighted(t3, n));
      else queue.push(pickWeighted(t12, n));
    }
  }

  function beginWave(n) {
    waveNo = n;
    VA.state.wave = n;
    readMode();
    hpMult = 1 + 0.12 * (n - 1);
    buildQueue(n);
    mode = 'spawn';
    spawnTimer = 0.2;
    lastLeft = -1;
    wardenBudget = n >= 4 ? Math.min(2, 1 + Math.floor((n - 4) / 5)) : 0;
    wardenSpawned = 0;
    emit('wave', n);
    emitLeft();
  }

  function updateWaves(dt) {
    if (!active) return;
    if (mode === 'pause') {
      modeTimer -= dt;
      if (modeTimer <= 0) beginWave(waveNo + 1);
    } else if (mode === 'spawn') {
      if (qi < queue.length) {
        spawnTimer -= dt;
        if (spawnTimer <= 0 && waveCount() < maxAlive) {
          spawnEnemy(queue[qi++]);
          spawnTimer = spawnGap;
          emitLeft();
        }
      } else if (waveCount() === 0) {
        mode = 'pause';
        modeTimer = wavePause;
      }
    }
  }

  // ---------------------------------------------------------------- projectiles
  // Pooled projectile state plus shared InstancedMesh batches. Every live shot
  // draws in at most four calls (core, glow, toast crust, toast filling).
  var projCore = null, projGlow = null, projToastA = null, projToastB = null;
  var _pjM = new THREE.Matrix4(), _pjP = new THREE.Vector3(), _pjQ = new THREE.Quaternion(), _pjS = new THREE.Vector3(), _pjE = new THREE.Euler(), _pjQ2 = new THREE.Quaternion();
  function initProjectiles() {
    function batch(geo, mat) {
      var im = new THREE.InstancedMesh(geo, mat, 32);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.frustumCulled = false;
      im.castShadow = false; im.receiveShadow = false;
      im.count = 0;
      VA.scene.add(im);
      return im;
    }
    projCore = batch(G.sphereLo, M.proj);
    projGlow = batch(G.sphereLo, M.projGlow);
    projToastA = batch(G.box, M.toastCrust);
    projToastB = batch(G.box, M.toastIn);
    for (var i = 0; i < 24; i++) {
      proj.push({ on: false, x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0, spd: 12, life: 0, dmg: 14, isToast: false, tRotY: 0, tRotZ: 0 });
    }
  }

  function fireProjectile(x, y, z, tx, ty, tz, isToast) {
    var p = null;
    for (var i = 0; i < proj.length; i++) if (!proj[i].on) { p = proj[i]; break; }
    if (!p) return;
    var dx = tx - x, dy = ty - y, dz = tz - z;
    var l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    p.dx = dx / l; p.dy = dy / l; p.dz = dz / l;
    p.x = x; p.y = y; p.z = z;
    p.spd = isToast ? 13 : 12; p.life = 4; p.dmg = (isToast ? 16 : 14) * dif().dmg; p.on = true;
    p.isToast = !!isToast;
    p.tRotY = 0; p.tRotZ = 0;
  }

  function killProjectile(p, withBurst) {
    p.on = false;
    if (withBurst) burst(p.x, p.y, p.z, 0xffb347, 6);
  }

  function updateProjectiles(dt) {
    var P = VA.Player;
    var nBody = 0, nToast = 0;
    for (var i = 0; i < proj.length; i++) {
      var p = proj[i];
      if (!p.on) continue;
      p.life -= dt;
      if (p.life <= 0) { killProjectile(p, false); continue; }
      var len = p.spd * dt;
      if (VA.rayWorld) {
        var d = VA.rayWorld(p.x, p.y, p.z, p.dx, p.dy, p.dz, len + 0.2);
        if (d < len + 0.2) { killProjectile(p, true); continue; }
      }
      p.x += p.dx * len; p.y += p.dy * len; p.z += p.dz * len;
      if (p.y < 0.1) { killProjectile(p, true); continue; }
      if (P && P.pos && !P.dead) {
        var hx = p.x - P.pos.x, hz = p.z - P.pos.z;
        if (hx * hx + hz * hz < 0.55 * 0.55 && p.y > P.pos.y - 0.15 && p.y < P.pos.y + (P.height || 1.8) + 0.1) {   // crouching and sliding shrink the hit zone
          killProjectile(p, true);
          try { P.takeDamage(p.dmg, p.x - p.dx * 2, p.z - p.dz * 2); } catch (err) { /* ignore */ }
          continue;
        }
      }
      if (p.isToast) {
        p.tRotZ += dt * 9; p.tRotY += dt * 5;
        _pjQ2.setFromEuler(_pjE.set(0, p.tRotY, p.tRotZ));
        _pjP.set(p.x, p.y, p.z);
        _pjM.compose(_pjP, _pjQ2, _pjS.set(0.55, 0.6, 0.1));
        projToastA.setMatrixAt(nToast, _pjM);
        _pjM.compose(_pjP, _pjQ2, _pjS.set(0.42, 0.46, 0.11));
        projToastB.setMatrixAt(nToast, _pjM);
        nToast++;
      } else {
        var s = 1 + 0.2 * Math.sin(T * 25 + i);
        _pjP.set(p.x, p.y, p.z);
        _pjQ.identity();
        _pjM.compose(_pjP, _pjQ, _pjS.set(0.2, 0.2, 0.2));
        projCore.setMatrixAt(nBody, _pjM);
        _pjM.compose(_pjP, _pjQ, _pjS.set(0.42 * s, 0.42 * s, 0.42 * s));
        projGlow.setMatrixAt(nBody, _pjM);
        nBody++;
      }
    }
    projCore.count = nBody; projGlow.count = nBody;
    projToastA.count = nToast; projToastB.count = nToast;
    projCore.instanceMatrix.needsUpdate = true;
    projGlow.instanceMatrix.needsUpdate = true;
    projToastA.instanceMatrix.needsUpdate = true;
    projToastB.instanceMatrix.needsUpdate = true;
  }

  function clearProjectiles() {
    for (var i = 0; i < proj.length; i++) proj[i].on = false;
    if (projCore) { projCore.count = 0; projGlow.count = 0; projToastA.count = 0; projToastB.count = 0; }
  }

  // ---------------------------------------------------------------- grenade effects: stun stars, fire zones, blast
  function ensureStars(e) {
    if (e.stars) return e.stars;
    var g = new THREE.Group(), ms = [];
    for (var i = 0; i < 3; i++) {
      var m = new THREE.Mesh(G.star, M.star);
      m.scale.set(0.12, 0.2, 0.12);
      g.add(m); ms.push(m);
    }
    g.position.y = e.height + 0.35;
    g.visible = false;
    e.mesh.add(g);
    e.stars = { g: g, ms: ms };
    return e.stars;
  }

  function stunEnemy(e, secs) {
    if (e.dead) return;
    e.stun = Math.max(e.stun, BOSS[e.kind] ? Math.min(secs, 2) : secs);
    ensureStars(e).g.visible = true;
  }

  function updateStars(e, dt) {
    var s = e.stars;
    if (!s) return;
    if (e.stun > 0) {
      s.g.visible = true;
      s.g.rotation.y += dt * 6;
      for (var i = 0; i < 3; i++) {
        var a = i * 2.094;
        s.ms[i].position.set(Math.cos(a) * 0.55, Math.sin(T * 5 + i * 2) * 0.08, Math.sin(a) * 0.55);
        s.ms[i].rotation.y += dt * 8;
      }
    } else if (s.g.visible) s.g.visible = false;
  }

  function initZones() {
    for (var i = 0; i < 6; i++) {
      var g = new THREE.Group();
      var disc = new THREE.Mesh(G.circle1, M.fireDisc);
      disc.rotation.x = -Math.PI / 2; disc.position.y = 0.05;
      var ring = new THREE.Mesh(G.ring1, M.fireRing);
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06;
      g.add(disc); g.add(ring);
      var fl = [];
      for (var k = 0; k < 8; k++) {
        var f = new THREE.Mesh(G.cone, M.flame);
        g.add(f); fl.push({ m: f, x: 0, z: 0, ph: 0 });
      }
      g.visible = false;
      VA.scene.add(g);
      zones.push({ g: g, disc: disc, ring: ring, fl: fl, on: false, t: 0, r: 1, tick: 0, y: 0 });
    }
  }

  function addZone(x, y, z, r) {
    var zn = null, i;
    for (i = 0; i < zones.length; i++) if (!zones[i].on) { zn = zones[i]; break; }
    if (!zn) { zn = zones[0]; for (i = 1; i < zones.length; i++) if (zones[i].t < zn.t) zn = zones[i]; }
    zn.on = true; zn.t = 5; zn.r = r; zn.tick = 0.25; zn.y = Math.max(0, y);
    zn.g.position.set(x, zn.y, z);
    zn.disc.scale.set(r, r, r); zn.ring.scale.set(r, r, r);
    for (i = 0; i < zn.fl.length; i++) {
      var f = zn.fl[i], a = Math.random() * TAU, rr = Math.sqrt(Math.random()) * r * 0.85;
      f.x = Math.cos(a) * rr; f.z = Math.sin(a) * rr; f.ph = Math.random() * 6.28;
      f.m.position.set(f.x, 0.2, f.z);
    }
    zn.g.visible = true;
  }

  function updateZones(dt) {
    var any = false, list = VA.enemies, i, k, zn;
    for (i = 0; i < zones.length; i++) {
      zn = zones[i];
      if (!zn.on) continue;
      any = true;
      zn.t -= dt;
      if (zn.t <= 0) { zn.on = false; zn.g.visible = false; continue; }
      var fade = zn.t < 0.7 ? zn.t / 0.7 : 1;
      for (k = 0; k < zn.fl.length; k++) {
        var f = zn.fl[k];
        var h = (0.35 + 0.35 * Math.abs(Math.sin(T * 9 + f.ph)) + 0.12 * Math.sin(T * 21 + f.ph * 3)) * fade;
        f.m.scale.set(0.2 * fade, h, 0.2 * fade);
        f.m.position.y = 0.05 + h * 0.5;
      }
      zn.tick -= dt;
      if (zn.tick <= 0) {
        zn.tick = 0.25;
        var snap = list.slice();
        for (k = 0; k < snap.length; k++) {
          var e = snap[k];
          if (e.dead) continue;
          var dx = e.pos.x - zn.g.position.x, dz = e.pos.z - zn.g.position.z;
          var rr = zn.r + e.radius * 0.6;
          if (dx * dx + dz * dz < rr * rr && e.pos.y < zn.y + 2.5 && e.pos.y + e.height > zn.y - 0.5) {
            damageEnemy(e, 25 * 0.25);
            burst(e.pos.x, e.pos.y + 0.5, e.pos.z, 0xff8a1f, 2);
          }
        }
      }
    }
    if (any) {
      M.fireDisc.opacity = 0.34 + 0.1 * Math.sin(T * 23) + 0.05 * Math.sin(T * 37);
      M.fireRing.opacity = 0.7 + 0.2 * Math.sin(T * 17);
    }
  }

  // VA.Enemies.blast: kind 'frag' (linear falloff), 'stun' (freeze 4 s), 'fire' (burn zone 5 s, 25 dps)
  E.stun = function (e, secs) { if (e && !e.dead) stunEnemy(e, secs); };   // used by the player's slide tackle
  E.blast = function (x, y, z, radius, damage, kind) {
    if (!inited) return;
    kind = kind || 'frag';
    radius = radius || 4;
    if (kind === 'fire') {
      addZone(x, y, z, radius);
      burst(x, y + 0.3, z, 0xff8a1f, 16);
      burst(x, y + 0.6, z, 0xffe066, 8);
      return;
    }
    var snap = VA.enemies.slice();
    for (var i = 0; i < snap.length; i++) {
      var e = snap[i];
      if (e.dead) continue;
      var cy = clamp(y, e.pos.y, e.pos.y + e.height);
      var dx = e.pos.x - x, dy = cy - y, dz = e.pos.z - z;
      var d = Math.sqrt(dx * dx + dy * dy + dz * dz) - e.radius * 0.7;
      if (d < 0) d = 0;
      if (d >= radius) continue;
      if (kind === 'stun') {
        stunEnemy(e, 4);
        e.flashT = 0.1; flashOn(e, true);
        emit('hit', false);
      } else {
        damageEnemy(e, (damage || 0) * (1 - d / radius));   // explosives ignore frontal armour
      }
    }
    if (kind === 'stun') { burst(x, y + 0.4, z, 0xffe066, 14); burst(x, y + 0.4, z, 0xffffff, 8); }
  };

  // ---------------------------------------------------------------- AI
  function hurtPlayer(e, amount) {
    var P = VA.Player;
    try { P.takeDamage(amount * dif().dmg, e.pos.x, e.pos.z); } catch (err) { /* ignore */ }
  }

  function aiBumbler(e, dt, dx, dz, dist) {
    var P = VA.Player.pos;
    var reach = e.radius + 0.4 + 0.55;
    var wanted = dist > reach * 0.8;
    var spd = 0;
    if (wanted) {
      var ix = dx / (dist || 1), iz = dz / (dist || 1);
      spd = e.speed;
      walk(e, ix, iz, spd, dt);
    }
    e.cd -= dt;
    if (dist < reach && e.cd <= 0 && P.y < e.pos.y + e.height - 0.2) {
      e.cd = 0.8; e.atk = 1;
      hurtPlayer(e, 10);
    }
    e.atk = Math.max(0, e.atk - dt * 3.5);
    stuckCheck(e, dt, wanted);
    return spd;
  }

  function aiZoomkin(e, dt, dx, dz, dist) {
    var P = VA.Player.pos;
    var ix = dx / (dist || 1), iz = dz / (dist || 1);
    // weave: rotate heading slightly, less so when close
    var w = Math.sin(T * 3.2 + e.ph) * Math.min(0.5, dist * 0.04);
    var c = Math.cos(w), s = Math.sin(w);
    walk(e, ix * c - iz * s, ix * s + iz * c, e.speed, dt);
    stuckCheck(e, dt, true);
    e.armed = dist < 4.5;
    if (dist < 1.6 && P.y < e.pos.y + 1.5) { explodeZoomkin(e); }
    return e.speed;
  }

  function explodeZoomkin(e) {
    if (e.dead) return;
    var P = VA.Player.pos;
    var dx = P.x - e.pos.x, dy = (P.y + 0.9) - (e.pos.y + 0.6), dz = P.z - e.pos.z;
    if (dx * dx + dy * dy + dz * dz < 3.5 * 3.5) hurtPlayer(e, 28);
    startDying(e, true);   // no points, no 'killed' event
  }

  function aiGunner(e, dt, dx, dz, dist) {
    var P = VA.Player.pos;
    var ix = dx / (dist || 1), iz = dz / (dist || 1);
    e.losT -= dt;
    if (e.losT <= 0) {
      e.losT = 0.25;
      if (VA.rayWorld) {
        var ey = e.pos.y + 1.2, ty = P.y + 1.2;
        var ddx = P.x - e.pos.x, ddy = ty - ey, ddz = P.z - e.pos.z;
        var dl = Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz) || 1;
        e.los = VA.rayWorld(e.pos.x, ey, e.pos.z, ddx / dl, ddy / dl, ddz / dl, dl) >= dl - 0.3;
      } else e.los = true;
    }
    e.strafeT -= dt;
    if (e.strafeT <= 0) { e.strafe = -e.strafe; e.strafeT = 1.5 + Math.random() * 2.5; }
    var rad, str;
    if (!e.los) { rad = 1; str = 0.35; }
    else if (dist > 16) { rad = 1; str = 0.2; }
    else if (dist < 11) { rad = -1; str = 0.4; }
    else { rad = clamp((dist - 14) * 0.4, -1, 1); str = 0.8; }
    var vx = ix * rad - iz * str * e.strafe;
    var vz = iz * rad + ix * str * e.strafe;
    var vl = Math.sqrt(vx * vx + vz * vz) || 1;
    var f = Math.min(1, vl);
    walk(e, vx / vl * f, vz / vl * f, e.speed, dt);
    stuckCheck(e, dt, true);
    // shooting
    e.cd -= dt;
    if (e.cd <= 0 && e.los && dist < 26) {
      e.cd = 2.0;
      var cy = Math.cos(e.yaw), sy = Math.sin(e.yaw);
      // blaster tip in local space (0.78, 0.95, 1.3) -> world
      var lx = 0.78, lz = 1.3;
      var wx = e.pos.x + lx * cy + lz * sy;
      var wz = e.pos.z - lx * sy + lz * cy;
      fireProjectile(wx, e.pos.y + 1.05, wz, P.x, P.y + 1.15, P.z);
      e.atk = 1;
    } else if (e.cd <= 0) {
      e.cd = 0.3; // wait for line of sight
    }
    e.atk = Math.max(0, e.atk - dt * 3);
    return e.speed * f;
  }

  function aiBagel(e, dt, dx, dz, dist) {
    var P = VA.Player.pos;
    var pt = e.parts;
    var ix = dx / (dist || 1), iz = dz / (dist || 1);
    var spd = 0;
    if (e.state === 0) {
      var stop = e.radius + 0.5;
      var wanted = dist > stop;
      if (wanted) { spd = e.speed; walk(e, ix, iz, spd, dt); }
      stuckCheck(e, dt, wanted);
      e.cd -= dt;
      if (e.cd <= 0 && dist < 10) {
        e.state = 1; e.stateT = 0;
        pt.slamRing.visible = true; pt.slamDisc.visible = true;
        pt.slamRing.scale.set(1, 1, 1);
        pt.ringMat.opacity = 0.9; setC(pt.ringMat, 0xff3b3b);
        pt.discMat.opacity = 0.15;
      }
    } else if (e.state === 1) {
      e.stateT += dt;
      var u = Math.min(1, e.stateT / 0.9);
      pt.slamDisc.scale.set(u, u, u);
      pt.discMat.opacity = 0.12 + 0.3 * u;
      pt.ringMat.opacity = 0.6 + 0.4 * Math.abs(Math.sin(T * 18));
      if (e.stateT >= 0.9) {
        // impact
        e.state = 2; e.stateT = 0;
        pt.slamDisc.visible = false;
        setC(pt.ringMat, 0xffffff);
        var hx = P.x - e.pos.x, hz = P.z - e.pos.z;
        if (hx * hx + hz * hz < 49 && P.y <= 1.2) hurtPlayer(e, 30);
        burst(e.pos.x, 0.3, e.pos.z, 0xe0a458, 30);
        burst(e.pos.x + ix * 3, 0.3, e.pos.z + iz * 3, 0xffffff, 12);
        burst(e.pos.x - ix * 3, 0.3, e.pos.z - iz * 3, 0xffffff, 12);
      }
    } else {
      e.stateT += dt;
      var v = Math.min(1, e.stateT / 0.4);
      pt.slamRing.scale.set(0.3 + 0.85 * v, 0.3 + 0.85 * v, 1);
      pt.ringMat.opacity = 0.9 * (1 - v);
      if (e.stateT >= 0.6) {
        e.state = 0; e.cd = 5.0 - 1.5;  // 0.9 windup + 0.6 recovery included in the 5 s cycle
        pt.slamRing.visible = false;
      }
    }
    return spd;
  }

  // ---------------------------------------------------------------- animation
  function animate(e, dt, moving) {
    var P = e.parts, t = T * 1 + e.ph, mv = e.mv;
    var i, p;
    for (i = 0; i < e.pupils.length; i++) {
      p = e.pupils[i];
      p.m.position.x = p.bx + Math.sin(t * 5 + p.ph) * p.r * 0.22;
      p.m.position.y = p.by + Math.cos(t * 4.3 + p.ph * 2) * p.r * 0.2;
    }
    var k = e.kind;
    if (k === 'bumbler') {
      var sw = Math.sin(t * 9);
      P.legL.rotation.x = sw * 0.8 * mv;
      P.legR.rotation.x = -sw * 0.8 * mv;
      P.armL.rotation.x = -sw * 0.6 * mv - e.atk * 2.2;
      P.armR.rotation.x = sw * 0.6 * mv - e.atk * 2.2;
      P.torso.position.y = Math.abs(sw) * 0.09 * mv + Math.sin(t * 2) * 0.015;
      P.torso.rotation.z = Math.sin(t * 4.5) * 0.07 * mv;
      P.torso.rotation.x = e.atk * 0.3;
      P.flag.rotation.z = Math.sin(t * 7) * 0.25 + 0.2;
      var bp = 1 + 0.25 * Math.sin(T * 8 + e.ph);
      P.bulb.scale.set(0.08 * bp, 0.08 * bp, 0.08 * bp);
    } else if (k === 'zoomkin') {
      var spin = (moving ? e.speed : 0) * dt / 0.13;
      for (i = 0; i < P.wheels.length; i++) P.wheels[i].rotation.x += spin;
      P.pk.rotation.x = 0.28 * mv;
      P.pk.rotation.z = Math.sin(t * 3) * 0.05;
      var sq = 1 + Math.sin(t * 12) * 0.04 * mv;
      var arm = e.armed ? 1 + 0.12 * Math.sin(T * 34) : 1;
      P.pk.scale.set(arm / sq, arm * sq, arm / sq);
      P.pk.position.y = 0.82 + Math.sin(t * 14) * 0.02 * mv;
      P.stem.rotation.z = Math.sin(t * 6) * 0.2;
      var asw = 0.35 + Math.sin(t * 9) * 0.3 * mv;
      P.armL.rotation.z = -asw;
      P.armR.rotation.z = 0.35 + Math.sin(t * 9 + 3.1) * 0.3 * mv;
    } else if (k === 'gunner') {
      P.kettle.position.y = 1.0 + Math.sin(t * 2.2) * 0.05 + Math.abs(Math.sin(t * 5)) * 0.05 * mv;
      P.kettle.rotation.z = Math.sin(t * 3) * 0.05;
      var sw2 = Math.sin(t * 6);
      P.legL.rotation.x = sw2 * 0.6 * mv;
      P.legR.rotation.x = -sw2 * 0.6 * mv;
      P.armL.rotation.x = -sw2 * 0.4 * mv;
      P.armR.rotation.x = -0.4 - e.atk * 0.25;
      P.lid.rotation.z = Math.sin(t * 22) * 0.05;
      P.lid.position.y = 0.5 + Math.max(0, Math.sin(t * 22)) * 0.02;
      var charge = e.cd < 0.5 && e.cd > 0 && e.los ? 1 - e.cd / 0.5 : 0;
      var ts = 0.09 + charge * 0.12 + e.atk * 0.06;
      P.tip.scale.set(ts, ts, ts);
      for (i = 0; i < 3; i++) {
        var u = ((t * 0.7) + i / 3) % 1;
        var s = 0.08 + 0.16 * u;
        P.steam[i].position.set(-0.98 - u * 0.15, 0.55 + u * 0.9, 0);
        P.steam[i].scale.set(s, s, s);
      }
      var u4 = ((t * 0.9) + 0.5) % 1, s4 = 0.05 + 0.1 * u4;
      P.steam[3].position.set(0.24 + u4 * 0.1, 0.85 + u4 * 0.7, 0.04);
      P.steam[3].scale.set(s4, s4, s4);
    } else if (k === 'bagel') {
      var sw3 = Math.sin(t * 4);
      P.legL.rotation.x = sw3 * 0.5 * mv;
      P.legR.rotation.x = -sw3 * 0.5 * mv;
      var lift = 0, squash = 0;
      if (e.state === 1) {
        var u1 = Math.min(1, e.stateT / 0.9);
        lift = 0.9 * u1 * u1;
      } else if (e.state === 2) {
        var u2 = Math.min(1, e.stateT / 0.5);
        squash = (1 - u2) * 0.12;
      }
      var raise = e.state === 1 ? 1 : 0;
      P.armL.rotation.x = -sw3 * 0.4 * mv - raise * 2.6 + (e.state === 2 ? -0.3 : 0);
      P.armR.rotation.x = sw3 * 0.4 * mv - raise * 2.6 + (e.state === 2 ? -0.3 : 0);
      P.armL.position.y = 3.0 + lift;
      P.armR.position.y = 3.0 + lift;
      P.ring.position.y = 2.5 + lift + Math.abs(sw3) * 0.07 * mv + Math.sin(t * 1.7) * 0.04 - squash * 2.0;
      P.ring.rotation.z = Math.sin(t * 2.0) * 0.05 + sw3 * 0.03 * mv;
      P.ring.scale.set(1 + squash, 1 - squash, 1 + squash);
    } else if (ANIM[k]) ANIM[k](e, dt, t, mv);
  }

  // ---------------------------------------------------------------- lobbed shells and bombs (telegraphed splash)
  function initLobs() {
    for (var i = 0; i < 12; i++) {
      var g = new THREE.Group();
      var sh = new THREE.Mesh(G.sphereLo, M.shell);
      sh.scale.set(0.3, 0.3, 0.3);
      var sp = new THREE.Mesh(G.sphereLo, M.fuse);
      sp.scale.set(0.5, 0.5, 0.5); sp.position.set(0, 1.1, 0);
      sh.add(sp);
      g.add(sh);
      g.visible = false;
      var ring = new THREE.Mesh(G.teleRing, M.teleRing);
      var disc = new THREE.Mesh(G.teleDisc, M.teleDisc);
      ring.rotation.x = -Math.PI / 2; disc.rotation.x = -Math.PI / 2;
      ring.visible = false; disc.visible = false;
      VA.scene.add(g); VA.scene.add(ring); VA.scene.add(disc);
      lobs.push({ g: g, sh: sh, ring: ring, disc: disc, on: false, t: 0, dur: 1, x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0, r: 3, dmg: 20, type: 0 });
    }
  }

  function fireLob(x0, y0, z0, x1, y1, z1, dur, r, dmg, type) {
    var l = null, i;
    for (i = 0; i < lobs.length; i++) if (!lobs[i].on) { l = lobs[i]; break; }
    if (!l) return;
    l.on = true; l.t = 0; l.dur = dur; l.r = r; l.dmg = dmg; l.type = type;
    l.x0 = x0; l.y0 = y0; l.z0 = z0; l.x1 = x1; l.y1 = y1; l.z1 = z1;
    var s = r / 3.5;
    l.ring.position.set(x1, y1 + 0.07, z1); l.disc.position.set(x1, y1 + 0.06, z1);
    l.ring.scale.set(s, s, 1); l.disc.scale.set(0.01, 0.01, 1);
    l.ring.visible = true; l.disc.visible = true; l.g.visible = true;
    l.g.position.set(x0, y0, z0);
  }

  function updateLobs(dt) {
    var P = VA.Player;
    for (var i = 0; i < lobs.length; i++) {
      var l = lobs[i];
      if (!l.on) continue;
      l.t += dt;
      var u = l.t / l.dur;
      if (u >= 1) {
        l.on = false; l.g.visible = false; l.ring.visible = false; l.disc.visible = false;
        burst(l.x1, l.y1 + 0.3, l.z1, 0xff8a1f, 14);
        burst(l.x1, l.y1 + 0.5, l.z1, 0xffe066, 8);
        burst(l.x1, l.y1 + 0.2, l.z1, 0x8a7a6a, 6);
        if (P && P.pos && !P.dead) {
          var dx = P.pos.x - l.x1, dz = P.pos.z - l.z1;
          if (dx * dx + dz * dz < l.r * l.r && P.pos.y < l.y1 + 2.4 && P.pos.y > l.y1 - 2) {
            try { P.takeDamage(l.dmg * dif().dmg, l.x1 - dx * 2 - 0.01, l.z1 - dz * 2); } catch (err) { /* ignore */ }
          }
        }
        continue;
      }
      var y;
      if (l.type === 0) y = l.y0 + (l.y1 - l.y0) * u + 4 * 6.5 * u * (1 - u);
      else y = l.y0 + (l.y1 - l.y0) * u * u;
      l.g.position.set(l.x0 + (l.x1 - l.x0) * u, y, l.z0 + (l.z1 - l.z0) * u);
      l.sh.rotation.x += dt * 6; l.sh.rotation.z += dt * 4;
      var k = (l.r / 3.5) * (0.1 + 0.9 * u);
      l.disc.scale.set(k, k, 1);
    }
  }

  function clearLobs() {
    for (var i = 0; i < lobs.length; i++) { var l = lobs[i]; l.on = false; l.g.visible = false; l.ring.visible = false; l.disc.visible = false; }
  }

  // ---------------------------------------------------------------- Lampwick: blinking floor lamp
  function buildLampwick(e) {
    var P = e.parts, r = e.mesh, i, s;
    var brass = 0xd9a441, dkBrass = 0x8a5a1f, cream = 0xfff0c0, dark = 0x14102b, cord = 0x2b2358;
    var body = P.body = pivot(r, 0, 0, 0);
    for (i = 0; i < 3; i++) {
      var a = i * 2.094 + 0.5;
      part(e, body, G.sphere, dkBrass, Math.sin(a) * 0.36, 0.1, Math.cos(a) * 0.36, { sx: 0.13, sy: 0.1, sz: 0.19, ry: a });
    }
    part(e, body, G.cyl, brass, 0, 0.15, 0, { sx: 0.4, sy: 0.1, sz: 0.4 });
    part(e, body, G.sphere, dkBrass, 0, 0.18, 0, { sx: 0.25, sy: 0.17, sz: 0.25, ol: 0.03 });
    for (i = 0; i < 6; i++) rivet(e, body, Math.sin(i * 1.047) * 0.4, 0.2, Math.cos(i * 1.047) * 0.4, 0.03, 0xfff0c0);
    part(e, body, G.cyl, brass, 0, 0.95, 0, { sx: 0.05, sy: 1.7, sz: 0.05, ol: 0.03 });
    for (i = 0; i < 3; i++) part(e, body, G.cyl, 0xffd23f, 0, 0.5 + i * 0.45, 0, { sx: 0.09, sy: 0.06, sz: 0.09, ol: 0.025 });
    // switch plate with dial on the pole
    part(e, body, G.box, dark, 0, 0.75, 0.07, { sx: 0.12, sy: 0.18, sz: 0.03, ol: 0.015, cast: false });
    part(e, body, G.sphere, 0xff5d5d, 0, 0.78, 0.1, { sx: 0.035, sy: 0.035, sz: 0.035, ol: 0, cast: false });
    // head: glowing bulb face under a lampshade hat
    var head = P.head = pivot(body, 0, 1.85, 0);
    P.bulb = part(e, head, G.sphere, 0xffe066, 0, 0, 0, { sx: 0.3, sy: 0.3, sz: 0.3, em: 0xffd23f, ol: 0.03 });
    P.halo = new THREE.Mesh(G.sphere, M.halo);
    P.halo.scale.set(0.62, 0.62, 0.62);
    head.add(P.halo);
    part(e, head, G.cyl, 0xb08030, 0, 0.27, 0, { sx: 0.16, sy: 0.1, sz: 0.16, ol: 0.02 });
    part(e, head, G.cylTaper, cream, 0, 0.5, 0, { sx: 0.5, sy: 0.4, sz: 0.5, em: 0xffe9a0, ol: 0.035 });
    part(e, head, G.cyl, 0xff6b6b, 0, 0.31, 0, { sx: 0.51, sy: 0.04, sz: 0.51, ol: 0.015, cast: false });
    for (i = 0; i < 8; i++) {
      var ta = i * 0.785;
      part(e, head, G.sphere, 0xffd23f, Math.sin(ta) * 0.5, 0.29, Math.cos(ta) * 0.5, { sx: 0.035, sy: 0.05, sz: 0.035, ol: 0, cast: false });
      part(e, head, G.box, 0xfff7dc, Math.sin(ta + 0.39) * 0.37, 0.5, Math.cos(ta + 0.39) * 0.37, { sx: 0.015, sy: 0.34, sz: 0.015, ry: ta + 0.39, ol: 0, cast: false });
    }
    part(e, head, G.sphere, 0xd9a441, 0, 0.74, 0, { sx: 0.07, sy: 0.07, sz: 0.07, ol: 0.02 });
    eye(e, head, -0.11, 0.04, 0.22, 0.095);
    eye(e, head, 0.11, 0.04, 0.22, 0.095);
    brow(e, head, -0.12, 0.17, 0.26, 0.15, -0.4);
    brow(e, head, 0.12, 0.17, 0.26, 0.15, 0.4);
    part(e, head, G.box, dark, 0, -0.1, 0.27, { sx: 0.16, sy: 0.05, sz: 0.03, ol: 0, cast: false });
    // pull chain with bead
    part(e, head, G.cyl, 0xc9cdd8, 0.38, 0.1, 0, { sx: 0.012, sy: 0.4, sz: 0.012, ol: 0, cast: false });
    part(e, head, G.sphere, 0xffd23f, 0.38, -0.12, 0, { sx: 0.04, sy: 0.04, sz: 0.04, ol: 0.01, cast: false });
    // cord arms ending in plugs
    P.armL = pivot(body, -0.06, 1.4, 0);
    P.armR = pivot(body, 0.06, 1.4, 0);
    for (s = -1; s <= 1; s += 2) {
      var arm = s < 0 ? P.armL : P.armR;
      part(e, arm, G.cyl, cord, s * 0.08, -0.24, 0, { sx: 0.03, sy: 0.5, sz: 0.03, rz: s * 0.3, ol: 0.02 });
      part(e, arm, G.box, 0xf1ead2, s * 0.17, -0.5, 0, { sx: 0.1, sy: 0.12, sz: 0.07, ol: 0.02 });
      part(e, arm, G.box, 0xffd23f, s * 0.15, -0.58, 0.02, { sx: 0.015, sy: 0.07, sz: 0.01, ol: 0, cast: false });
      part(e, arm, G.box, 0xffd23f, s * 0.19, -0.58, 0.02, { sx: 0.015, sy: 0.07, sz: 0.01, ol: 0, cast: false });
    }
    // trailing power cord with a plug
    for (i = 0; i < 6; i++) {
      part(e, body, G.sphereLo, cord, Math.sin(i * 0.9) * 0.12, 0.1 + (i % 2) * 0.03, -0.3 - i * 0.12, { sx: 0.035, sy: 0.035, sz: 0.06, ol: 0.015, cast: false });
    }
    part(e, body, G.box, 0xf1ead2, 0.0, 0.1, -1.08, { sx: 0.1, sy: 0.07, sz: 0.12, ol: 0.02, cast: false });
    // zap beam
    P.beam = pivot(head, 0, 0, 0.2);
    P.beamM = new THREE.Mesh(G.box, M.zap);
    P.beamM.scale.set(0.07, 0.07, 1);
    P.beam.add(P.beamM);
    P.beam.visible = false;
    P.flash = new THREE.Mesh(G.sphere, M.halo);
    P.flash.visible = false;
    r.add(P.flash);
    P.flash.position.y = 1.1;
    e.cd = 1.2; e.cd2 = 3.5 + Math.random() * 2;
  }

  function behindPlayer(e) {
    var P = VA.Player, pp = P.pos, yw = P.yaw || 0;
    var tries = [0, 0.7, -0.7, 1.4, -1.4], i;
    for (i = 0; i < tries.length; i++) {
      var a = yw + tries[i];
      var x = clamp(pp.x + Math.sin(a) * 3, -ARENA_LIM + 1, ARENA_LIM - 1);
      var z = clamp(pp.z + Math.cos(a) * 3, -ARENA_LIM + 1, ARENA_LIM - 1);
      if (!insideSolid(x, z, 0.55)) { spawnPt.x = x; spawnPt.z = z; return true; }
    }
    return false;
  }

  function aiLampwick(e, dt, dx, dz, dist) {
    var P = VA.Player.pos, pt = e.parts, spd = 0;
    var ix = dx / (dist || 1), iz = dz / (dist || 1);
    e.cd -= dt;
    if (e.state === 0) {
      var wanted = dist > 1.9;
      if (wanted) { spd = e.speed; walk(e, ix, iz, spd, dt); }
      stuckCheck(e, dt, wanted);
      e.cd2 -= dt;
      if (e.cd2 <= 0) { e.state = 1; e.stateT = 0; }
    } else {
      e.stateT += dt;
      if (e.stateT >= 0.55) {
        e.state = 0; e.cd2 = 5;
        if (behindPlayer(e)) {
          burst(e.pos.x, 1.2, e.pos.z, 0xffe066, 12); burst(e.pos.x, 1.2, e.pos.z, 0xffffff, 6);
          e.pos.x = spawnPt.x; e.pos.z = spawnPt.z;
          e.lx = e.pos.x; e.lz = e.pos.z; e.stT = 0; e.detT = 0;
          e.yaw = Math.atan2(P.x - e.pos.x, P.z - e.pos.z);
          burst(e.pos.x, 1.2, e.pos.z, 0xffe066, 12); burst(e.pos.x, 1.2, e.pos.z, 0xffffff, 6);
          e.blinkT = 0.3;
          e.cd = Math.max(e.cd, 0.35);
        } else e.cd2 = 1;
      }
    }
    if (dist < 3.3 && e.cd <= 0 && e.state === 0 && P.y < e.pos.y + 2.2) {
      e.cd = 1.0; e.beamT = 0.16;
      var dy = 1.85 - (P.y + 1.1), len = Math.sqrt(dist * dist + dy * dy);
      pt.beam.rotation.x = Math.atan2(dy, dist);
      pt.beamM.scale.z = len; pt.beamM.position.z = len / 2;
      hurtPlayer(e, 12);
    }
    return spd;
  }

  function animLampwick(e, dt, t, mv) {
    var P = e.parts;
    var sw = Math.sin(t * 8);
    P.body.position.y = Math.abs(sw) * 0.14 * mv;
    P.body.rotation.z = Math.sin(t * 4) * 0.06 * mv;
    P.body.rotation.x = 0.1 * mv;
    P.armL.rotation.z = 0.35 + Math.sin(t * 3) * 0.15 + sw * 0.3 * mv;
    P.armR.rotation.z = -0.35 - Math.sin(t * 3 + 1) * 0.15 - sw * 0.3 * mv;
    P.head.rotation.z = Math.sin(t * 2.3) * 0.08;
    var w = e.state === 1 ? Math.min(1, e.stateT / 0.55) : 0;
    var fl = 1 + 0.07 * Math.sin(T * 31 + e.ph) + w * 0.2 * Math.sin(T * 70);
    var bs = 0.3 * (1 + 0.3 * w) * fl;
    P.bulb.scale.set(bs, bs, bs);
    var hs = (0.62 + 0.9 * w) * fl;
    P.halo.scale.set(hs, hs, hs);
    if (e.beamT > 0) { e.beamT -= dt; P.beam.visible = e.beamT > 0; }
    if (e.blinkT > 0) {
      e.blinkT -= dt;
      P.flash.visible = e.blinkT > 0;
      var fs = 0.4 + (1 - e.blinkT / 0.3) * 1.8;
      P.flash.scale.set(fs, fs * 1.4, fs);
    }
  }

  // ---------------------------------------------------------------- Mortar Pot: lobs telegraphed shells
  function buildMortar(e) {
    var P = e.parts, r = e.mesh, i, s;
    var red = 0xc8433a, dk = 0x8f2a24, iron = 0x2f2a4a, gold = 0xffd23f;
    var body = P.body = pivot(r, 0, 0, 0);
    P.legL = pivot(body, -0.36, 0.42, 0.05);
    P.legR = pivot(body, 0.36, 0.42, 0.05);
    for (s = -1; s <= 1; s += 2) {
      var lg = s < 0 ? P.legL : P.legR;
      part(e, lg, G.cyl, dk, 0, -0.16, 0, { sx: 0.15, sy: 0.32, sz: 0.15 });
      part(e, lg, G.box, iron, 0, -0.34, 0.08, { sx: 0.3, sy: 0.14, sz: 0.46 });
      part(e, lg, G.sphere, gold, 0, -0.32, 0.31, { sx: 0.14, sy: 0.09, sz: 0.1, ol: 0.02 });
    }
    var pot = P.pot = pivot(body, 0, 0.98, 0);
    part(e, pot, G.sphere, red, 0, 0, 0, { sx: 0.8, sy: 0.62, sz: 0.8 });
    part(e, pot, G.sphere, dk, 0, -0.2, 0, { sx: 0.7, sy: 0.4, sz: 0.7, ol: 0, cast: false });
    part(e, pot, G.cyl, gold, 0, -0.12, 0, { sx: 0.8, sy: 0.07, sz: 0.8, ol: 0.02 });
    for (i = 0; i < 10; i++) rivet(e, pot, Math.sin(i * 0.628) * 0.8, -0.12, Math.cos(i * 0.628) * 0.8, 0.032, 0xfff0c0);
    part(e, pot, G.cyl, dk, 0, 0.56, 0, { sx: 0.62, sy: 0.12, sz: 0.62, ol: 0.03 });
    part(e, pot, G.cyl, 0x14102b, 0, 0.63, 0, { sx: 0.53, sy: 0.02, sz: 0.53, ol: 0, cast: false });
    for (s = -1; s <= 1; s += 2) {
      part(e, pot, G.torusHandle, iron, s * 0.78, 0.12, 0, { sx: 1.0, sy: 1.0, sz: 1.0, rz: -s * Math.PI / 2, ol: 0.025 });
    }
    // mortar tube with bands, sticks out of the pot, spark at the muzzle
    P.tube = pivot(pot, 0, 0.55, -0.1);
    P.tube.rotation.x = 0.4;
    part(e, P.tube, G.cyl, iron, 0, 0.45, 0, { sx: 0.2, sy: 0.9, sz: 0.2, ol: 0.035 });
    part(e, P.tube, G.cyl, gold, 0, 0.15, 0, { sx: 0.235, sy: 0.06, sz: 0.235, ol: 0.02 });
    part(e, P.tube, G.cyl, gold, 0, 0.62, 0, { sx: 0.235, sy: 0.06, sz: 0.235, ol: 0.02 });
    part(e, P.tube, G.cyl, 0x14102b, 0, 0.9, 0, { sx: 0.17, sy: 0.04, sz: 0.17, ol: 0.015, cast: false });
    P.spark = new THREE.Mesh(G.sphereLo, M.fuse);
    P.spark.position.set(0, 0.97, 0);
    P.spark.scale.set(0.1, 0.1, 0.1);
    P.tube.add(P.spark);
    // open lid hinged at the back
    P.lid = pivot(pot, 0, 0.6, -0.62);
    P.lid.rotation.x = -1.9;
    part(e, P.lid, G.sphere, dk, 0, 0, 0.55, { sx: 0.62, sy: 0.12, sz: 0.62, ol: 0.03 });
    part(e, P.lid, G.sphere, gold, 0, 0.12, 0.55, { sx: 0.1, sy: 0.1, sz: 0.1, ol: 0.025 });
    // face
    eye(e, pot, -0.27, 0.14, 0.66, 0.19);
    eye(e, pot, 0.27, 0.14, 0.66, 0.19);
    brow(e, pot, -0.27, 0.4, 0.68, 0.3, -0.4);
    brow(e, pot, 0.27, 0.4, 0.68, 0.3, 0.4);
    part(e, pot, G.sphere, 0xff8a7a, -0.5, -0.06, 0.58, { sx: 0.1, sy: 0.06, sz: 0.04, ry: -0.7, ol: 0, cast: false });
    part(e, pot, G.sphere, 0xff8a7a, 0.5, -0.06, 0.58, { sx: 0.1, sy: 0.06, sz: 0.04, ry: 0.7, ol: 0, cast: false });
    part(e, pot, G.box, 0x14102b, 0, -0.14, 0.77, { sx: 0.52, sy: 0.13, sz: 0.04, ol: 0, cast: false });
    for (i = -2; i <= 2; i++) part(e, pot, G.box, 0xffffff, i * 0.1, -0.1, 0.8, { sx: 0.07, sy: 0.07, sz: 0.02, ol: 0, cast: false });
    // soot smudges
    part(e, pot, G.sphere, 0x3b2a30, 0.3, 0.42, 0.55, { sx: 0.12, sy: 0.05, sz: 0.04, ry: 0.5, ol: 0, cast: false });
    part(e, pot, G.sphere, 0x3b2a30, -0.2, 0.46, 0.5, { sx: 0.09, sy: 0.04, sz: 0.04, ry: -0.4, ol: 0, cast: false });
    // arms: oven mitt and ladle
    P.armL = pivot(pot, -0.85, -0.05, 0.1);
    part(e, P.armL, G.cyl, iron, -0.05, -0.2, 0, { sx: 0.06, sy: 0.4, sz: 0.06, ol: 0.02 });
    part(e, P.armL, G.sphere, 0xff9a33, -0.05, -0.43, 0, { sx: 0.14, sy: 0.15, sz: 0.12, ol: 0.03 });
    P.armR = pivot(pot, 0.85, -0.05, 0.1);
    part(e, P.armR, G.cyl, iron, 0.05, -0.2, 0, { sx: 0.06, sy: 0.4, sz: 0.06, ol: 0.02 });
    part(e, P.armR, G.cyl, 0xc9cdd8, 0.05, -0.62, 0.05, { sx: 0.03, sy: 0.5, sz: 0.03, rx: 0.3, ol: 0.015 });
    part(e, P.armR, G.sphere, 0xc9cdd8, 0.05, -0.88, 0.12, { sx: 0.12, sy: 0.07, sz: 0.12, ol: 0.02 });
    e.cd = 1.5 + Math.random();
  }

  function aiMortar(e, dt, dx, dz, dist) {
    var P = VA.Player.pos;
    var ix = dx / (dist || 1), iz = dz / (dist || 1);
    e.strafeT -= dt;
    if (e.strafeT <= 0) { e.strafe = -e.strafe; e.strafeT = 2 + Math.random() * 2.5; }
    var rad, str;
    if (dist > 19) { rad = 1; str = 0.15; }
    else if (dist < 13) { rad = -1; str = 0.3; }
    else { rad = clamp((dist - 16) * 0.3, -1, 1); str = 0.5; }
    var vx = ix * rad - iz * str * e.strafe, vz = iz * rad + ix * str * e.strafe;
    var vl = Math.sqrt(vx * vx + vz * vz) || 1, f = Math.min(1, vl);
    walk(e, vx / vl * f, vz / vl * f, e.speed, dt);
    stuckCheck(e, dt, true);
    e.cd -= dt;
    if (e.cd <= 0 && dist < 34) {
      e.cd = 3.0; e.atk = 1;
      var cy = Math.cos(e.yaw), sy = Math.sin(e.yaw);
      fireLob(e.pos.x + sy * 0.5, e.pos.y + 2.2, e.pos.z + cy * 0.5, P.x, P.y, P.z, 1.15, 3.5, 20, 0);
      burst(e.pos.x + sy * 0.5, e.pos.y + 2.3, e.pos.z + cy * 0.5, 0xffb347, 5);
    }
    e.atk = Math.max(0, e.atk - dt * 2.5);
    return e.speed * f;
  }

  function animMortar(e, dt, t, mv) {
    var P = e.parts, sw = Math.sin(t * 6);
    P.legL.rotation.x = sw * 0.6 * mv;
    P.legR.rotation.x = -sw * 0.6 * mv;
    P.pot.position.y = 0.98 + Math.abs(sw) * 0.06 * mv + Math.sin(t * 2) * 0.02;
    var a = e.atk;
    P.pot.scale.set(1 + a * 0.08, 1 - a * 0.14, 1 + a * 0.08);
    P.tube.rotation.x = 0.4 - a * 0.12;
    P.lid.rotation.x = -1.9 + a * 0.5 + Math.sin(t * 9) * 0.04 * mv;
    P.armL.rotation.x = -sw * 0.4 * mv;
    P.armR.rotation.x = sw * 0.4 * mv - a * 0.5;
    var sp = 0.1 * (1 + 0.4 * Math.sin(T * 30 + e.ph)) * (1 + a * 0.8);
    P.spark.scale.set(sp, sp, sp);
  }

  // ---------------------------------------------------------------- Pigeon Bomber: flying, drops bombs
  function buildPigeon(e) {
    var P = e.parts, r = e.mesh, i, s;
    var col = 0x8fa0c8, lite = 0xdfe6f5, dkc = 0x5c6c96, orange = 0xff9a33, brass = 0xd9a441, leather = 0x5a3a1d;
    var body = P.body = pivot(r, 0, 0.55, 0);
    part(e, body, G.sphere, col, 0, 0, 0, { sx: 0.5, sy: 0.45, sz: 0.68 });
    part(e, body, G.sphere, lite, 0, -0.12, 0.12, { sx: 0.42, sy: 0.34, sz: 0.52, ol: 0, cast: false });
    part(e, body, G.sphere, lite, 0, 0.02, 0.52, { sx: 0.3, sy: 0.3, sz: 0.24, ol: 0.02 });
    part(e, body, G.sphere, 0x4fd6a8, 0, 0.3, 0.42, { sx: 0.27, sy: 0.12, sz: 0.2, ol: 0, cast: false });
    part(e, body, G.sphere, 0xa55bff, 0, 0.26, 0.5, { sx: 0.2, sy: 0.08, sz: 0.14, ol: 0, cast: false });
    // bandolier across the chest
    part(e, body, G.box, leather, 0, 0.0, 0.3, { sx: 0.62, sy: 0.07, sz: 0.5, rz: 0.5, ol: 0.02, cast: false });
    for (i = 0; i < 3; i++) part(e, body, G.sphere, 0x14102b, -0.14 + i * 0.14, -0.06 + i * 0.07, 0.56, { sx: 0.045, sy: 0.045, sz: 0.045, ol: 0.01, cast: false });
    // head with goggles, beak and crest
    var head = P.head = pivot(body, 0, 0.42, 0.5);
    part(e, head, G.sphere, col, 0, 0, 0, { sx: 0.27, sy: 0.26, sz: 0.28 });
    part(e, head, G.cone, orange, 0, -0.03, 0.32, { sx: 0.09, sy: 0.22, sz: 0.09, rx: Math.PI / 2, ol: 0.02 });
    part(e, head, G.cone, 0xe27a14, 0, -0.08, 0.28, { sx: 0.07, sy: 0.15, sz: 0.06, rx: Math.PI / 2, ol: 0, cast: false });
    part(e, head, G.cyl, leather, 0, 0.06, 0, { sx: 0.285, sy: 0.07, sz: 0.295, ol: 0.015, cast: false });
    for (s = -1; s <= 1; s += 2) {
      eye(e, head, s * 0.125, 0.08, 0.2, 0.075);
      part(e, head, G.torusGog, brass, s * 0.125, 0.08, 0.255, { sx: 1.9, sy: 1.9, sz: 1.9, ol: 0.015, cast: false });
      var ln = new THREE.Mesh(G.sphereLo, M.lens);
      ln.position.set(s * 0.125, 0.08, 0.265);
      ln.scale.set(0.15, 0.15, 0.04);
      head.add(ln);
      brow(e, head, s * 0.125, 0.24, 0.22, 0.17, s * 0.35);
    }
    part(e, head, G.cone, lite, 0, 0.3, -0.05, { sx: 0.06, sy: 0.2, sz: 0.06, rx: -0.5, ol: 0.015, cast: false });
    // scarf
    part(e, head, G.cyl, 0xff5d6c, 0, -0.2, -0.02, { sx: 0.25, sy: 0.1, sz: 0.24, ol: 0.02 });
    P.scarf = pivot(head, 0, -0.2, -0.22);
    part(e, P.scarf, G.box, 0xff5d6c, 0, 0, -0.2, { sx: 0.1, sy: 0.03, sz: 0.4, ol: 0.015, cast: false });
    // wings: three feather layers and finger feathers
    P.wingL = pivot(body, -0.4, 0.12, 0);
    P.wingR = pivot(body, 0.4, 0.12, 0);
    for (s = -1; s <= 1; s += 2) {
      var w = s < 0 ? P.wingL : P.wingR;
      part(e, w, G.sphere, dkc, s * 0.5, 0, -0.05, { sx: 0.58, sy: 0.06, sz: 0.3, ol: 0.03 });
      part(e, w, G.sphere, col, s * 0.58, 0.04, 0.0, { sx: 0.48, sy: 0.05, sz: 0.2, ol: 0, cast: false });
      for (i = 0; i < 4; i++) part(e, w, G.box, dkc, s * (0.95 + i * 0.1), 0, -0.1 - i * 0.07, { sx: 0.2, sy: 0.03, sz: 0.1, ry: s * 0.25, ol: 0.015, cast: false });
    }
    // tail fan
    for (i = -1; i <= 1; i++) part(e, body, G.box, dkc, i * 0.12, 0.0, -0.85, { sx: 0.13, sy: 0.04, sz: 0.5, ry: i * 0.3, ol: 0.02, cast: false });
    // dangling legs with toes
    for (s = -1; s <= 1; s += 2) {
      part(e, body, G.cyl, orange, s * 0.13, -0.42, 0.02, { sx: 0.03, sy: 0.22, sz: 0.03, ol: 0.01, cast: false });
      for (i = -1; i <= 1; i++) part(e, body, G.box, orange, s * 0.13 + i * 0.04, -0.54, 0.08, { sx: 0.025, sy: 0.02, sz: 0.1, ry: i * 0.3, ol: 0, cast: false });
    }
    // bomb under the belly
    P.bomb = pivot(body, 0, -0.5, 0.12);
    part(e, P.bomb, G.sphere, 0x2f2a4a, 0, 0, 0, { sx: 0.17, sy: 0.17, sz: 0.17, ol: 0.025 });
    part(e, P.bomb, G.cyl, brass, 0, 0.16, 0, { sx: 0.06, sy: 0.06, sz: 0.06, ol: 0.01, cast: false });
    var fz = new THREE.Mesh(G.sphereLo, M.fuse);
    fz.position.set(0, 0.24, 0); fz.scale.set(0.045, 0.045, 0.045);
    P.bomb.add(fz);
    e.cd = 1.5 + Math.random();
  }

  function aiPigeon(e, dt, dx, dz, dist) {
    var P = VA.Player.pos;
    e.ang += dt * 0.55 * e.dirC;
    var tx = clamp(P.x + Math.sin(e.ang) * 8, -ARENA_LIM + 1, ARENA_LIM - 1);
    var tz = clamp(P.z + Math.cos(e.ang) * 8, -ARENA_LIM + 1, ARENA_LIM - 1);
    var ddx = tx - e.pos.x, ddz = tz - e.pos.z, dd = Math.sqrt(ddx * ddx + ddz * ddz);
    var spd = dd > 14 ? e.speed * 1.5 : e.speed;
    if (dd > 0.2) {
      var m = Math.min(dd, spd * dt);
      e.pos.x += ddx / dd * m; e.pos.z += ddz / dd * m;
    }
    e.pos.y = e.hov + Math.sin(T * 1.7 + e.ph) * 0.5;
    e.cd -= dt;
    if (e.cd <= 0 && dist < 20) {
      e.cd = 2.5; e.bombT = 0.7;
      fireLob(e.pos.x, e.pos.y + 0.1, e.pos.z, P.x, P.y, P.z, 1.1, 3, 22, 1);
    }
    return e.speed * Math.min(1, dd / 3);
  }

  function animPigeon(e, dt, t, mv) {
    var P = e.parts;
    var f = Math.sin(T * 13 + e.ph) * 0.65;
    P.wingL.rotation.z = f; P.wingR.rotation.z = -f;
    P.body.position.y = 0.55 + Math.sin(T * 13 + e.ph) * 0.04;
    P.body.rotation.x = 0.12 + mv * 0.15;
    P.body.rotation.z = Math.sin(e.ang || 0) * 0.0 + (e.dirC || 1) * 0.18;
    P.head.rotation.x = -0.1 - mv * 0.1;
    P.scarf.rotation.x = Math.sin(T * 9 + e.ph) * 0.25 + 0.2;
    if (e.bombT > 0) e.bombT -= dt;
    P.bomb.visible = !(e.bombT > 0);
  }

  // ---------------------------------------------------------------- Jelly Splitter: splits once
  function glassy(m, op) { m.material.transparent = true; m.material.opacity = op; m.material.depthWrite = false; return m; }

  function buildJelly(e) {
    var P = e.parts, r = e.mesh, i, s;
    var pink = 0xff5fa2, lite = 0xff8ec0;
    var jel = P.jel = pivot(r, 0, 0, 0);
    jel.scale.set(e.size, e.size, e.size);
    part(e, jel, G.cyl, 0xffffff, 0, 0.05, 0, { sx: 0.98, sy: 0.07, sz: 0.98 });
    part(e, jel, G.cyl, 0xdfe6ff, 0, 0.1, 0, { sx: 0.88, sy: 0.04, sz: 0.88, ol: 0, cast: false });
    part(e, jel, G.cyl, 0x6fb7ff, 0, 0.065, 0, { sx: 0.99, sy: 0.02, sz: 0.99, ol: 0, cast: false });
    var blob = P.blob = pivot(jel, 0, 0.08, 0);
    glassy(part(e, blob, G.box, pink, 0, 0.5, 0, { sx: 1.15, sy: 1.0, sz: 1.15, ol: 0.045 }), 0.86);
    glassy(part(e, blob, G.sphere, lite, 0, 0.95, 0, { sx: 0.56, sy: 0.22, sz: 0.56, ol: 0, cast: false }), 0.9);
    // things floating inside: core gem and bubbles
    part(e, blob, G.sphere, 0xff2d6f, 0.0, 0.42, -0.2, { sx: 0.24, sy: 0.24, sz: 0.24, em: 0xff2d6f, ol: 0, cast: false });
    for (i = 0; i < 5; i++) {
      var bs = 0.05 + (i % 3) * 0.02;
      part(e, blob, G.sphereLo, 0xffe0ee, Math.sin(i * 2.1) * 0.38, 0.25 + i * 0.13, Math.cos(i * 2.1) * 0.38, { sx: bs, sy: bs, sz: bs, ol: 0, cast: false });
    }
    // gloss
    part(e, blob, G.box, 0xffffff, -0.42, 0.78, 0.58, { sx: 0.09, sy: 0.4, sz: 0.02, rz: 0.1, ol: 0, cast: false });
    part(e, blob, G.sphere, 0xffffff, -0.42, 0.45, 0.58, { sx: 0.045, sy: 0.045, sz: 0.02, ol: 0, cast: false });
    // face
    eye(e, blob, -0.25, 0.62, 0.58, 0.17);
    eye(e, blob, 0.25, 0.62, 0.58, 0.17);
    brow(e, blob, -0.25, 0.86, 0.62, 0.26, -0.3);
    brow(e, blob, 0.25, 0.86, 0.62, 0.26, 0.3);
    part(e, blob, G.sphere, 0xff2d6f, -0.45, 0.4, 0.58, { sx: 0.1, sy: 0.06, sz: 0.03, ol: 0, cast: false });
    part(e, blob, G.sphere, 0xff2d6f, 0.45, 0.4, 0.58, { sx: 0.1, sy: 0.06, sz: 0.03, ol: 0, cast: false });
    part(e, blob, G.box, 0x14102b, 0, 0.3, 0.59, { sx: 0.4, sy: 0.1, sz: 0.03, ol: 0, cast: false });
    part(e, blob, G.sphere, 0xff6b8e, 0.1, 0.24, 0.61, { sx: 0.09, sy: 0.07, sz: 0.03, ol: 0, cast: false });
    // cherry on top
    part(e, blob, G.sphere, 0xd1103a, 0.12, 1.14, 0.0, { sx: 0.14, sy: 0.14, sz: 0.14, ol: 0.025 });
    part(e, blob, G.cyl, 0x4fbf4a, 0.17, 1.3, 0.0, { sx: 0.012, sy: 0.18, sz: 0.012, rz: -0.35, ol: 0.01, cast: false });
    part(e, blob, G.sphere, 0x4fbf4a, 0.26, 1.36, 0.0, { sx: 0.1, sy: 0.02, sz: 0.05, rz: 0.3, ol: 0.01, cast: false });
    // drips down the sides
    for (s = -1; s <= 1; s += 2) glassy(part(e, blob, G.sphere, pink, s * 0.58, 0.18, 0.2, { sx: 0.1, sy: 0.22, sz: 0.12, ol: 0.02, cast: false }), 0.9);
    e.cd = 0.6;
  }

  function aiJelly(e, dt, dx, dz, dist) {
    var P = VA.Player.pos;
    var ix = dx / (dist || 1), iz = dz / (dist || 1);
    var reach = e.radius + 0.4 + 0.35;
    var hop = Math.max(0, Math.sin(T * 5 + e.ph));
    var wanted = dist > reach * 0.8, spd = 0;
    if (wanted) { spd = e.speed * (0.25 + 1.1 * hop); walk(e, ix, iz, spd, dt); }
    e.cd -= dt;
    if (dist < reach && e.cd <= 0 && P.y < e.pos.y + e.height) {
      e.cd = 0.9; e.atk = 1;
      hurtPlayer(e, e.gen ? 7 : 10);
    }
    e.atk = Math.max(0, e.atk - dt * 3);
    stuckCheck(e, dt, wanted);
    return wanted ? e.speed * 0.8 : 0;
  }

  function animJelly(e, dt, t, mv) {
    var P = e.parts;
    var hop = Math.max(0, Math.sin(T * 5 + e.ph));
    var w = Math.sin(T * 9 + e.ph) * 0.05 + (e.stun > 0 ? 0 : hop * 0.12 * (0.3 + mv));
    var sz = e.size;
    P.blob.scale.set(sz * (1 - w * 0.7 + e.atk * 0.1), sz * (1 + w + 0.04 * Math.sin(T * 3 + e.ph) - e.atk * 0.15), sz * (1 - w * 0.7 + e.atk * 0.1));
    P.blob.position.y = 0.08 * sz + hop * 0.22 * mv * sz;
    P.blob.rotation.z = Math.sin(T * 4 + e.ph) * 0.05 * mv;
  }

  E.spawn = spawnEnemy;
  E.split = function (e) {
    var cx = Math.cos(e.yaw), cz = -Math.sin(e.yaw);
    for (var s = -1; s <= 1; s += 2) {
      var x = e.pos.x + cx * s * 0.8, z = e.pos.z + cz * s * 0.8;
      if (insideSolid(x, z, 0.4)) { x = e.pos.x; z = e.pos.z; }
      var c = spawnEnemy('jelly', { size: 0.55, gen: 1, hp: e.maxHp * 0.4, speedMul: 1.45, points: 100 }, x, z);
      if (c) { c.yaw = e.yaw; c.spawnT = 0.15; c.cd = 0.5; }
    }
    burst(e.pos.x, e.pos.y + 0.7, e.pos.z, 0xff8ec0, 14);
  };

  // ---------------------------------------------------------------- Gauze: bandaged medic, heal ring
  function buildGauze(e) {
    var P = e.parts, r = e.mesh, i, s;
    var wrap = 0xf1ead2, wrap2 = 0xd9cfae, green = 0x3be07a, dk = 0x14102b;
    var body = P.body = pivot(r, 0, 0, 0);
    P.legL = pivot(body, -0.17, 0.68, 0);
    P.legR = pivot(body, 0.17, 0.68, 0);
    for (s = -1; s <= 1; s += 2) {
      var lg = s < 0 ? P.legL : P.legR;
      part(e, lg, G.cyl, wrap, 0, -0.32, 0, { sx: 0.14, sy: 0.64 , sz: 0.14 });
      for (i = 0; i < 3; i++) part(e, lg, G.cyl, wrap2, 0, -0.14 - i * 0.17, 0, { sx: 0.155, sy: 0.04, sz: 0.155, rz: i % 2 ? 0.15 : -0.15, ol: 0.015, cast: false });
      part(e, lg, G.box, wrap, 0, -0.64, 0.07, { sx: 0.2, sy: 0.11, sz: 0.34 });
      part(e, lg, G.box, wrap2, 0, -0.62, -0.2, { sx: 0.07, sy: 0.02, sz: 0.34, rx: 0.3, ol: 0, cast: false });
    }
    var torso = P.torso = pivot(body, 0, 0, 0);
    part(e, torso, G.cyl, wrap, 0, 1.05, 0, { sx: 0.34, sy: 0.8, sz: 0.28 });
    for (i = 0; i < 5; i++) part(e, torso, G.cyl, wrap2, 0, 0.72 + i * 0.16, 0, { sx: 0.355, sy: 0.04, sz: 0.3, rz: i % 2 ? 0.18 : -0.18, ol: 0.015, cast: false });
    part(e, torso, G.box, 0x7a4a24, 0, 1.05, 0.15, { sx: 0.1, sy: 0.9, sz: 0.03, rz: 0.5, ol: 0.015, cast: false });
    part(e, torso, G.box, 0xffffff, -0.42, 0.85, 0.05, { sx: 0.2, sy: 0.24, sz: 0.28, ol: 0.025 });
    part(e, torso, G.box, green, -0.53, 0.85, 0.05, { sx: 0.02, sy: 0.13, sz: 0.04, em: green, ol: 0, cast: false });
    part(e, torso, G.box, green, -0.53, 0.85, 0.05, { sx: 0.02, sy: 0.04, sz: 0.13, em: green, ol: 0, cast: false });
    // head
    var head = P.head = pivot(torso, 0, 1.68, 0);
    part(e, head, G.sphere, wrap, 0, 0, 0, { sx: 0.27, sy: 0.3, sz: 0.27 });
    for (i = 0; i < 3; i++) part(e, head, G.cyl, wrap2, 0, -0.1 + i * 0.12, 0, { sx: 0.275 - Math.abs(i - 1) * 0.02, sy: 0.04, sz: 0.275 - Math.abs(i - 1) * 0.02, rz: i % 2 ? 0.2 : -0.2, ol: 0.012, cast: false });
    eye(e, head, 0.1, 0.06, 0.22, 0.085);
    part(e, head, G.box, wrap, -0.1, 0.06, 0.25, { sx: 0.17, sy: 0.15, sz: 0.04, rz: 0.2, ol: 0.015, cast: false });
    part(e, head, G.box, green, -0.1, 0.06, 0.275, { sx: 0.02, sy: 0.1, sz: 0.01, em: green, ol: 0, cast: false });
    part(e, head, G.box, green, -0.1, 0.06, 0.275, { sx: 0.1, sy: 0.02, sz: 0.01, em: green, ol: 0, cast: false });
    brow(e, head, 0.1, 0.2, 0.24, 0.14, 0.3);
    part(e, head, G.box, dk, 0.0, -0.1, 0.26, { sx: 0.1, sy: 0.03, sz: 0.02, ol: 0, cast: false });
    // nurse cap with cross
    part(e, head, G.box, 0xffffff, 0, 0.33, 0.0, { sx: 0.36, sy: 0.12, sz: 0.22, ol: 0.025 });
    part(e, head, G.box, green, 0, 0.33, 0.115, { sx: 0.12, sy: 0.035, sz: 0.01, em: green, ol: 0, cast: false });
    part(e, head, G.box, green, 0, 0.33, 0.115, { sx: 0.035, sy: 0.12, sz: 0.01, em: green, ol: 0, cast: false });
    P.tails = [];
    for (i = 0; i < 2; i++) {
      var tl = pivot(head, (i ? 0.1 : -0.1), 0.1, -0.24);
      part(e, tl, G.box, wrap2, 0, 0, -0.25, { sx: 0.06, sy: 0.02, sz: 0.5, ol: 0, cast: false });
      P.tails.push(tl);
    }
    // arms: left wrapped, right holds the healing staff
    P.armL = pivot(torso, -0.42, 1.3, 0);
    P.armR = pivot(torso, 0.42, 1.3, 0);
    for (s = -1; s <= 1; s += 2) {
      var arm = s < 0 ? P.armL : P.armR;
      part(e, arm, G.cyl, wrap, 0, -0.3, 0, { sx: 0.09, sy: 0.6, sz: 0.09 });
      for (i = 0; i < 3; i++) part(e, arm, G.cyl, wrap2, 0, -0.14 - i * 0.14, 0, { sx: 0.1, sy: 0.035, sz: 0.1, rz: i % 2 ? 0.2 : -0.2, ol: 0.012, cast: false });
      part(e, arm, G.sphere, wrap, 0, -0.63, 0, { sx: 0.1, sy: 0.1, sz: 0.1, ol: 0.025 });
      part(e, arm, G.box, wrap2, s * 0.05, -0.6, -0.22, { sx: 0.04, sy: 0.02, sz: 0.35, rx: 0.2, ol: 0, cast: false });
    }
    part(e, P.armR, G.cyl, 0x8a5a1f, 0, -0.15, 0.16, { sx: 0.03, sy: 1.6, sz: 0.03, ol: 0.02 });
    part(e, P.armR, G.torusGog, 0xffd23f, 0, 0.55, 0.16, { sx: 2.2, sy: 2.2, sz: 2.2, ol: 0.015, cast: false });
    P.orb = new THREE.Mesh(G.sphere, M.orb);
    P.orb.position.set(0, 0.7, 0.16); P.orb.scale.set(0.13, 0.13, 0.13);
    P.armR.add(P.orb);
    P.orbHalo = new THREE.Mesh(G.sphere, M.haloG);
    P.orbHalo.position.set(0, 0.7, 0.16); P.orbHalo.scale.set(0.3, 0.3, 0.3);
    P.armR.add(P.orbHalo);
    // heal pulse ring + disc (own materials so opacity can animate)
    P.ringMat = bmat({ color: 0x6dffa0, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false });
    P.discMat = bmat({ color: 0x3be07a, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false });
    P.pulseRing = new THREE.Mesh(G.healRing, P.ringMat);
    P.pulseDisc = new THREE.Mesh(G.circle1, P.discMat);
    P.pulseRing.rotation.x = -Math.PI / 2; P.pulseDisc.rotation.x = -Math.PI / 2;
    P.pulseRing.position.y = 0.09; P.pulseDisc.position.y = 0.08;
    P.pulseRing.visible = false; P.pulseDisc.visible = false;
    r.add(P.pulseRing); r.add(P.pulseDisc);
    e.pulseT = -1;
    e.cd2 = 1.5 + Math.random() * 1.5;
    e.cd = 1;
  }

  function aiGauze(e, dt, dx, dz, dist) {
    var list = VA.enemies, best = null, bd = 1e9, i, o;
    for (i = 0; i < list.length; i++) {
      o = list[i];
      if (o === e || o.dead || o.kind === 'gauze') continue;
      var ax = o.pos.x - e.pos.x, az = o.pos.z - e.pos.z, d2 = ax * ax + az * az;
      if (d2 < bd) { bd = d2; best = o; }
    }
    var spd = 0;
    var P = VA.Player.pos;
    if (best) {
      // stand behind the nearest ally, on the side facing away from the player
      var px = best.pos.x - P.x, pz = best.pos.z - P.z, pl = Math.sqrt(px * px + pz * pz) || 1;
      var off = best.radius + 2.2;
      var tx = best.pos.x + px / pl * off, tz = best.pos.z + pz / pl * off;
      var mx = tx - e.pos.x, mz = tz - e.pos.z, ml = Math.sqrt(mx * mx + mz * mz);
      if (ml > 0.7) { spd = e.speed * (ml > 4 ? 1.35 : 1); walk(e, mx / ml, mz / ml, spd, dt); }
      stuckCheck(e, dt, ml > 0.7);
    } else {
      var reach = e.radius + 0.4 + 0.5;
      if (dist > reach * 0.8) { spd = e.speed; walk(e, dx / (dist || 1), dz / (dist || 1), spd, dt); }
      stuckCheck(e, dt, dist > reach * 0.8);
      e.cd -= dt;
      if (dist < reach && e.cd <= 0 && P.y < e.pos.y + e.height) { e.cd = 1.0; e.atk = 1; hurtPlayer(e, 6); }
    }
    e.atk = Math.max(0, e.atk - dt * 3);
    e.cd2 -= dt;
    if (e.cd2 <= 0) {
      e.cd2 = 3; e.pulseT = 0;
      for (i = 0; i < list.length; i++) {
        o = list[i];
        if (o === e || o.dead || o.hp >= o.maxHp) continue;
        var hx = o.pos.x - e.pos.x, hz = o.pos.z - e.pos.z;
        if (hx * hx + hz * hz < 6.2 * 6.2) {
          o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.15);
          burst(o.pos.x, o.pos.y + o.height * 0.6, o.pos.z, 0x6dffa0, 5);
        }
      }
    }
    return spd;
  }

  function animGauze(e, dt, t, mv) {
    var P = e.parts, sw = Math.sin(t * 7), i;
    P.legL.rotation.x = sw * 0.5 * mv;
    P.legR.rotation.x = -sw * 0.5 * mv;
    P.torso.position.y = Math.abs(sw) * 0.05 * mv + Math.sin(t * 2) * 0.02;
    P.torso.rotation.x = 0.1 * mv + e.atk * 0.3;
    P.armL.rotation.x = -sw * 0.4 * mv - 0.3;
    P.armR.rotation.x = -0.15 - Math.sin(t * 2) * 0.05 - e.atk * 1.2;
    for (i = 0; i < 2; i++) P.tails[i].rotation.x = 0.25 + Math.sin(t * 6 + i * 2) * 0.25 * (0.4 + mv);
    var gl = 1 + 0.25 * Math.sin(T * 6 + e.ph) + (e.pulseT >= 0 && e.pulseT < 0.3 ? 0.6 : 0);
    P.orb.scale.set(0.13 * gl, 0.13 * gl, 0.13 * gl);
    P.orbHalo.scale.set(0.3 * gl, 0.3 * gl, 0.3 * gl);
    if (e.pulseT >= 0) {
      e.pulseT += dt;
      var u = e.pulseT / 0.7;
      if (u >= 1) { e.pulseT = -1; P.pulseRing.visible = false; P.pulseDisc.visible = false; }
      else {
        var rr = 0.5 + 5.7 * u;
        P.pulseRing.visible = true; P.pulseDisc.visible = true;
        P.pulseRing.scale.set(rr, rr, 1); P.pulseDisc.scale.set(rr, rr, 1);
        P.ringMat.opacity = 0.85 * (1 - u); P.discMat.opacity = 0.2 * (1 - u);
      }
    }
  }

  // ---------------------------------------------------------------- Dutch Oven: lid shield, charges
  function buildOven(e) {
    var P = e.parts, r = e.mesh, i, s;
    var iron = 0x3b4157, ironL = 0x59607a, dk = 0x1f2335, gold = 0xc9a35a, orange = 0xff8a1f;
    var body = P.body = pivot(r, 0, 0, 0);
    P.legL = pivot(body, -0.4, 0.6, 0);
    P.legR = pivot(body, 0.4, 0.6, 0);
    for (s = -1; s <= 1; s += 2) {
      var lg = s < 0 ? P.legL : P.legR;
      part(e, lg, G.cyl, iron, 0, -0.28, 0, { sx: 0.24, sy: 0.56, sz: 0.24 });
      part(e, lg, G.cyl, gold, 0, -0.15, 0, { sx: 0.27, sy: 0.05, sz: 0.27, ol: 0.02, cast: false });
      part(e, lg, G.box, dk, 0, -0.55, 0.1, { sx: 0.46, sy: 0.22, sz: 0.68 });
      part(e, lg, G.sphere, ironL, 0, -0.5, 0.42, { sx: 0.2, sy: 0.14, sz: 0.14, ol: 0.025 });
      rivet(e, lg, -0.2, -0.5, 0.0, 0.035, gold); rivet(e, lg, 0.2, -0.5, 0.0, 0.035, gold);
    }
    var torso = P.torso = pivot(body, 0, 0, 0);
    part(e, torso, G.sphere, iron, 0, 1.15, 0, { sx: 0.85, sy: 0.62, sz: 0.8 });
    part(e, torso, G.cyl, ironL, 0, 1.0, 0, { sx: 0.845, sy: 0.08, sz: 0.795, ol: 0.02, cast: false });
    part(e, torso, G.cyl, dk, 0, 1.68, 0, { sx: 0.7, sy: 0.1, sz: 0.66, ol: 0.03 });
    for (i = 0; i < 12; i++) rivet(e, torso, Math.sin(i * 0.5236) * 0.86, 1.0, Math.cos(i * 0.5236) * 0.8, 0.035, gold);
    for (s = -1; s <= 1; s += 2) part(e, torso, G.torusHandle, dk, s * 0.84, 1.25, 0, { sx: 1.0, sy: 1.0, sz: 1.0, rz: -s * Math.PI / 2, ol: 0.025 });
    // helm
    var head = P.head = pivot(torso, 0, 1.85, 0);
    part(e, head, G.sphere, ironL, 0, 0, 0, { sx: 0.4, sy: 0.36, sz: 0.4 });
    part(e, head, G.cyl, gold, 0, 0.12, 0, { sx: 0.405, sy: 0.04, sz: 0.405, ol: 0.012, cast: false });
    part(e, head, G.box, dk, 0, -0.04, 0.33, { sx: 0.5, sy: 0.14, sz: 0.1, ol: 0.02 });
    part(e, head, G.box, orange, -0.12, -0.04, 0.39, { sx: 0.13, sy: 0.05, sz: 0.03, rz: -0.2, em: orange, ol: 0, cast: false });
    part(e, head, G.box, orange, 0.12, -0.04, 0.39, { sx: 0.13, sy: 0.05, sz: 0.03, rz: 0.2, em: orange, ol: 0, cast: false });
    for (i = -2; i <= 2; i++) part(e, head, G.box, dk, i * 0.07, -0.22, 0.34, { sx: 0.025, sy: 0.08, sz: 0.03, ol: 0, cast: false });
    part(e, head, G.sphere, gold, 0, 0.38, 0, { sx: 0.08, sy: 0.08, sz: 0.08, ol: 0.025 });
    part(e, head, G.cone, 0xff3b3b, 0, 0.5, -0.12, { sx: 0.08, sy: 0.32, sz: 0.08, rx: -0.5, ol: 0.02 });
    P.steam = [];
    for (i = 0; i < 2; i++) { var sm = new THREE.Mesh(G.sphereLo, M.steam); head.add(sm); P.steam.push(sm); }
    // lid shield held in front
    var sh = P.shield = pivot(torso, 0, 1.1, 0.82);
    part(e, sh, G.cyl, ironL, 0, 0, 0, { sx: 0.85, sy: 0.12, sz: 0.85, rx: Math.PI / 2, ol: 0.045 });
    part(e, sh, G.cyl, gold, 0, 0, 0.04, { sx: 0.9, sy: 0.05, sz: 0.9, rx: Math.PI / 2, ol: 0.02 });
    part(e, sh, G.cyl, dk, 0, 0, 0.07, { sx: 0.55, sy: 0.03, sz: 0.55, rx: Math.PI / 2, ol: 0, cast: false });
    part(e, sh, G.sphere, gold, 0, 0, 0.12, { sx: 0.2, sy: 0.2, sz: 0.12, ol: 0.03 });
    for (i = 0; i < 8; i++) rivet(e, sh, Math.sin(i * 0.785) * 0.74, Math.cos(i * 0.785) * 0.74, 0.09, 0.04, gold);
    part(e, sh, G.box, dk, -0.3, 0.35, 0.09, { sx: 0.04, sy: 0.3, sz: 0.02, rz: 0.4, ol: 0, cast: false });
    // arms: shield arm (behind) and spiked ladle mace
    P.armR = pivot(torso, 0.88, 1.45, 0);
    part(e, P.armR, G.cyl, dk, 0, -0.3, 0, { sx: 0.12, sy: 0.6, sz: 0.12, ol: 0.03 });
    part(e, P.armR, G.cyl, ironL, 0, -0.62, 0.12, { sx: 0.045, sy: 0.7, sz: 0.045, rx: 0.3, ol: 0.02 });
    part(e, P.armR, G.sphere, ironL, 0, -1.0, 0.25, { sx: 0.2, sy: 0.2, sz: 0.2, ol: 0.035 });
    for (i = 0; i < 6; i++) {
      var sa = i * 1.047;
      part(e, P.armR, G.cone, gold, Math.sin(sa) * 0.22, -1.0 + Math.cos(sa) * 0.22, 0.25, { sx: 0.05, sy: 0.12, sz: 0.05, rz: -sa, ol: 0, cast: false });
    }
    P.armL = pivot(torso, -0.88, 1.45, 0);
    part(e, P.armL, G.cyl, dk, 0, -0.3, 0, { sx: 0.12, sy: 0.6, sz: 0.12, ol: 0.03 });
    part(e, P.armL, G.sphere, ironL, 0.05, -0.62, 0.2, { sx: 0.14, sy: 0.14, sz: 0.14, ol: 0.03 });
    // charge lane telegraph
    P.line = new THREE.Mesh(G.box, M.lineTele);
    P.line.scale.set(1.5, 0.02, 14);
    P.line.position.set(0, 0.07, 8);
    P.line.visible = false;
    r.add(P.line);
    e.cd = 3 + Math.random() * 2;
  }

  function aiOven(e, dt, dx, dz, dist) {
    var P = VA.Player.pos, pt = e.parts, spd = 0;
    var ix = dx / (dist || 1), iz = dz / (dist || 1);
    if (e.state === 0) {
      var reach = e.radius + 0.4 + 0.6, wanted = dist > reach * 0.8;
      if (wanted) { spd = e.speed; walk(e, ix, iz, spd, dt); }
      stuckCheck(e, dt, wanted);
      e.cd -= dt; e.cd2 -= dt;
      if (dist < reach && e.cd2 <= 0 && P.y < e.pos.y + e.height) { e.cd2 = 1.3; e.atk = 1; hurtPlayer(e, 12); }
      if (e.cd <= 0 && dist > 5 && dist < 22) { e.state = 1; e.stateT = 0; }
    } else if (e.state === 1) {
      e.stateT += dt;
      if (e.stateT >= 0.85) { e.state = 2; e.stateT = 0; e.hitDone = false; e.px = e.pos.x; e.pz = e.pos.z; }
    } else if (e.state === 2) {
      e.stateT += dt;
      var moved = Math.sqrt((e.pos.x - e.px) * (e.pos.x - e.px) + (e.pos.z - e.pz) * (e.pos.z - e.pz));
      e.px = e.pos.x; e.pz = e.pos.z;
      var cs = 15;
      e.pos.x += Math.sin(e.yaw) * cs * dt;
      e.pos.z += Math.cos(e.yaw) * cs * dt;
      spd = e.speed;
      if (!e.hitDone && dist < e.radius + 0.4 + 0.5 && P.y < e.pos.y + e.height) {
        e.hitDone = true; hurtPlayer(e, 25);
        burst(P.x, P.y + 1, P.z, 0xffe9a0, 8);
      }
      if (e.stateT > 0.2 && moved < cs * dt * 0.35) {
        e.state = 3; e.stateT = 0; burst(e.pos.x, 1.0, e.pos.z, 0xc9cdd8, 12);
      } else if (e.stateT > 1.05) { e.state = 3; e.stateT = 0; }
    } else {
      e.stateT += dt;
      if (e.stateT >= 0.9) { e.state = 0; e.cd = 6; }
    }
    e.atk = Math.max(0, e.atk - dt * 3);
    pt.line.visible = e.state === 1;
    return spd;
  }

  function animOven(e, dt, t, mv) {
    var P = e.parts, st = e.state;
    var sw = Math.sin(t * (st === 2 ? 22 : 5));
    var m = st === 2 ? 1 : mv;
    P.legL.rotation.x = sw * 0.6 * m;
    P.legR.rotation.x = -sw * 0.6 * m;
    P.torso.position.y = Math.abs(sw) * 0.07 * m;
    P.torso.rotation.x = st === 2 ? 0.38 : (st === 1 ? -0.1 : 0.05 * mv);
    P.torso.rotation.z = st === 3 ? Math.sin(T * 12) * 0.12 : Math.sin(t * 3) * 0.03 * mv;
    P.shield.rotation.x = st === 1 ? -0.25 + Math.sin(T * 30) * 0.05 : 0;
    P.armR.rotation.x = -sw * 0.4 * mv - e.atk * 2.2;
    P.armL.rotation.x = sw * 0.3 * mv;
    P.head.rotation.z = st === 3 ? Math.sin(T * 9) * 0.25 : 0;
    for (var i = 0; i < 2; i++) {
      var u = ((t * (st === 1 ? 2.5 : 0.8)) + i * 0.5) % 1, s = 0.05 + 0.12 * u;
      P.steam[i].position.set((i ? 0.3 : -0.3), 0.3 + u * 0.6, -0.1);
      P.steam[i].scale.set(s, s, s);
    }
    if (st === 1) P.line.scale.x = 1.4 + 0.3 * Math.sin(T * 25);
  }

  // ---------------------------------------------------------------- Toaster Titan (boss)
  function buildToaster(e) {
    var P = e.parts, r = e.mesh, i, s;
    var chrome = 0xd5d9e6, chromeD = 0x9aa3bd, dk = 0x2b2358, coil = 0xff5a1f, orange = 0xff8a1f, gold = 0xffd23f;
    var body = P.body = pivot(r, 0, 0, 0);
    P.legL = pivot(body, -0.8, 1.2, 0);
    P.legR = pivot(body, 0.8, 1.2, 0);
    for (s = -1; s <= 1; s += 2) {
      var lg = s < 0 ? P.legL : P.legR;
      part(e, lg, G.cyl, dk, 0, -0.5, 0, { sx: 0.36, sy: 1.0, sz: 0.36, ol: 0.06 });
      part(e, lg, G.cyl, chromeD, 0, -0.3, 0.0, { sx: 0.42, sy: 0.12, sz: 0.42, ol: 0.04 });
      part(e, lg, G.box, chromeD, 0, -1.03, 0.22, { sx: 0.95, sy: 0.3, sz: 1.35, ol: 0.06 });
      part(e, lg, G.sphere, chrome, 0, -0.98, 0.78, { sx: 0.4, sy: 0.2, sz: 0.25, ol: 0.04 });
      rivet(e, lg, -0.38, -0.95, 0.0, 0.07, gold); rivet(e, lg, 0.38, -0.95, 0.0, 0.07, gold);
    }
    var torso = P.torso = pivot(body, 0, 0, 0);
    part(e, torso, G.box, chrome, 0, 2.3, 0, { sx: 2.5, sy: 2.1, sz: 1.7, ol: 0.07 });
    for (i = 0; i < 4; i++) part(e, torso, G.cyl, chromeD, (i & 1 ? 1 : -1) * 1.25, 2.3, (i & 2 ? 1 : -1) * 0.85, { sx: 0.12, sy: 2.12, sz: 0.12, ol: 0.03, cast: false });
    part(e, torso, G.box, chromeD, 0, 3.4, 0, { sx: 2.6, sy: 0.14, sz: 1.8, ol: 0.05 });
    part(e, torso, G.box, dk, 0, 1.28, 0, { sx: 2.6, sy: 0.2, sz: 1.8, ol: 0.05 });
    // slots with glowing coils, toast pops out
    for (s = -1; s <= 1; s += 2) {
      part(e, torso, G.box, 0x14102b, s * 0.55, 3.48, 0, { sx: 0.78, sy: 0.04, sz: 1.25, ol: 0, cast: false });
      part(e, torso, G.box, coil, s * 0.55, 3.5, 0, { sx: 0.52, sy: 0.02, sz: 1.0, em: coil, ol: 0, cast: false });
    }
    P.toastL = pivot(torso, -0.55, 3.0, 0);
    P.toastR = pivot(torso, 0.55, 3.0, 0);
    for (s = 0; s < 2; s++) {
      var tp = s ? P.toastR : P.toastL;
      part(e, tp, G.box, 0xa8662c, 0, 0.3, 0, { sx: 0.66, sy: 0.72, sz: 0.14, ol: 0.03 });
      part(e, tp, G.box, 0xf0c27a, 0, 0.3, 0.08, { sx: 0.5, sy: 0.56, sz: 0.02, ol: 0, cast: false });
    }
    // face panel
    part(e, torso, G.box, dk, 0, 2.75, 0.86, { sx: 1.8, sy: 0.9, sz: 0.06, ol: 0.03 });
    eye(e, torso, -0.45, 2.78, 0.92, 0.3);
    eye(e, torso, 0.45, 2.78, 0.92, 0.3);
    part(e, torso, G.box, 0x14102b, -0.45, 3.14, 0.95, { sx: 0.6, sy: 0.12, sz: 0.1, rz: -0.35, ol: 0.02, cast: false });
    part(e, torso, G.box, 0x14102b, 0.45, 3.14, 0.95, { sx: 0.6, sy: 0.12, sz: 0.1, rz: 0.35, ol: 0.02, cast: false });
    // glowing coil grille mouth
    part(e, torso, G.box, 0x14102b, 0, 2.2, 0.88, { sx: 1.5, sy: 0.4, sz: 0.06, ol: 0.03 });
    for (i = -3; i <= 3; i++) part(e, torso, G.box, coil, i * 0.2, 2.2, 0.93, { sx: 0.07, sy: 0.3, sz: 0.03, em: coil, ol: 0, cast: false });
    // dials
    for (i = -1; i <= 1; i++) {
      part(e, torso, G.cyl, dk, i * 0.7, 1.7, 0.88, { sx: 0.24, sy: 0.06, sz: 0.24, rx: Math.PI / 2, ol: 0.03 });
      part(e, torso, G.cyl, orange, i * 0.7, 1.7, 0.95, { sx: 0.18, sy: 0.1, sz: 0.18, rx: Math.PI / 2, ol: 0.03 });
      part(e, torso, G.box, 0xff3b3b, i * 0.7, 1.78, 1.01, { sx: 0.03, sy: 0.1, sz: 0.02, rz: i * 0.5, ol: 0, cast: false });
    }
    // gloss and rivets
    part(e, torso, G.box, 0xffffff, -1.05, 2.5, 0.87, { sx: 0.09, sy: 1.3, sz: 0.02, ol: 0, cast: false });
    for (i = -4; i <= 4; i++) { rivet(e, torso, i * 0.28, 3.3, 0.9, 0.04, gold); rivet(e, torso, i * 0.28, 1.4, 0.9, 0.04, gold); }
    // side lever
    part(e, torso, G.box, dk, 1.28, 2.0, 0, { sx: 0.1, sy: 1.2, sz: 0.2, ol: 0.03 });
    P.lever = pivot(torso, 1.36, 2.0, 0);
    part(e, P.lever, G.cyl, 0xff3b3b, 0.12, 0, 0, { sx: 0.17, sy: 0.3, sz: 0.17, rz: Math.PI / 2, ol: 0.04 });
    // power cord with plug
    for (i = 0; i < 8; i++) part(e, torso, G.sphereLo, 0x14102b, Math.sin(i * 0.8) * 0.3, 0.55 + (i % 2) * 0.08, -1.0 - i * 0.22, { sx: 0.09, sy: 0.09, sz: 0.14, ol: 0.02, cast: false });
    part(e, torso, G.box, 0xf1ead2, 0, 0.6, -2.85, { sx: 0.3, sy: 0.2, sz: 0.3, ol: 0.03, cast: false });
    // arms with glowing coil rings and spiked fists
    P.armL = pivot(body, -1.7, 2.95, 0);
    P.armR = pivot(body, 1.7, 2.95, 0);
    for (s = -1; s <= 1; s += 2) {
      var arm = s < 0 ? P.armL : P.armR;
      part(e, arm, G.sphere, dk, 0, 0, 0, { sx: 0.48, sy: 0.48, sz: 0.48, ol: 0.05 });
      part(e, arm, G.cyl, chromeD, 0, -0.6, 0, { sx: 0.27, sy: 1.1, sz: 0.27, ol: 0.05 });
      for (i = 0; i < 3; i++) part(e, arm, G.cyl, coil, 0, -0.3 - i * 0.28, 0, { sx: 0.3, sy: 0.06, sz: 0.3, em: coil, ol: 0, cast: false });
      part(e, arm, G.box, dk, 0, -1.4, 0, { sx: 0.7, sy: 0.6, sz: 0.7, ol: 0.05 });
      for (i = -1; i <= 1; i += 2) part(e, arm, G.cone, gold, i * 0.2, -1.4, 0.38, { sx: 0.1, sy: 0.25, sz: 0.1, rx: Math.PI / 2, ol: 0.02, cast: false });
    }
    // steam puffs from the slots
    P.puffs = [];
    for (i = 0; i < 3; i++) { var pm = new THREE.Mesh(G.sphereLo, M.steam); torso.add(pm); P.puffs.push(pm); }
    // stomp telegraph (reuses slam meshes, radius 9)
    P.ringMat = bmat({ color: 0xff3b3b, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
    P.discMat = bmat({ color: 0xff5d5d, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false });
    P.slamRing = new THREE.Mesh(G.slamRing, P.ringMat);
    P.slamDisc = new THREE.Mesh(G.slamDisc, P.discMat);
    P.slamRing.rotation.x = -Math.PI / 2; P.slamRing.position.y = 0.07; P.slamRing.scale.set(1.286, 1.286, 1);
    P.slamDisc.rotation.x = -Math.PI / 2; P.slamDisc.position.y = 0.06;
    P.slamRing.visible = false; P.slamDisc.visible = false;
    r.add(P.slamRing); r.add(P.slamDisc);
    e.cd = 2.5; e.cd2 = 8;
  }

  function aiToaster(e, dt, dx, dz, dist) {
    var P = VA.Player.pos, pt = e.parts, spd = 0;
    var ix = dx / (dist || 1), iz = dz / (dist || 1);
    if (e.state === 0) {
      var wanted = dist > 8;
      if (wanted) { spd = e.speed; walk(e, ix, iz, spd, dt); }
      stuckCheck(e, dt, wanted);
      e.cd -= dt; e.cd2 -= dt;
      if (e.cd <= 0 && dist < 36 && dist > 2.5) {
        e.cd = 3.0; e.pop = 1;
        var cy = Math.cos(e.yaw), sy = Math.sin(e.yaw);
        var ox = e.pos.x + sy * 1.2, oz = e.pos.z + cy * 1.2, oy = e.pos.y + 2.6;
        var ax = P.x - ox, az = P.z - oz;
        for (var k = -1; k <= 1; k++) {
          var a = k * 0.3, c = Math.cos(a), s = Math.sin(a);
          fireProjectile(ox, oy, oz, ox + ax * c - az * s, P.y + 1.15, oz + ax * s + az * c, true);
        }
      }
      if (e.cd2 <= 0 && dist < 12) {
        e.state = 1; e.stateT = 0;
        pt.slamRing.visible = true; pt.slamDisc.visible = true;
        pt.slamRing.scale.set(1.286, 1.286, 1);
        pt.ringMat.opacity = 0.9; setC(pt.ringMat, 0xff3b3b);
        pt.discMat.opacity = 0.15;
      }
    } else if (e.state === 1) {
      e.stateT += dt;
      var u = Math.min(1, e.stateT / 0.85);
      pt.slamDisc.scale.set(u * 1.286, u * 1.286, 1);
      pt.discMat.opacity = 0.12 + 0.3 * u;
      pt.ringMat.opacity = 0.6 + 0.4 * Math.abs(Math.sin(T * 18));
      if (e.stateT >= 0.85) {
        e.state = 2; e.stateT = 0;
        pt.slamDisc.visible = false;
        setC(pt.ringMat, 0xffffff);
        e.waveHit = false;
        burst(e.pos.x, 0.3, e.pos.z, 0xd5d9e6, 26);
        burst(e.pos.x, 0.3, e.pos.z, 0xff8a1f, 14);
      }
    } else {
      e.stateT += dt;
      var v = Math.min(1, e.stateT / 0.5);
      var rr = 9 * v;
      pt.slamRing.scale.set(0.3 + 1.0 * v, 0.3 + 1.0 * v, 1);
      pt.ringMat.opacity = 0.9 * (1 - v);
      var hx = P.x - e.pos.x, hz = P.z - e.pos.z, hd = Math.sqrt(hx * hx + hz * hz);
      if (!e.waveHit && hd < rr + 0.6 && hd > rr - 2.2) {
        e.waveHit = true;
        if (P.y <= 1.2) hurtPlayer(e, 28);
      }
      if (e.stateT >= 0.7) { e.state = 0; e.cd2 = 7.5; pt.slamRing.visible = false; }
    }
    return spd;
  }

  function animToaster(e, dt, t, mv) {
    var P = e.parts, st = e.state;
    var sw = Math.sin(t * 3.5);
    P.legL.rotation.x = sw * 0.45 * mv;
    P.legR.rotation.x = -sw * 0.45 * mv;
    var lift = 0, squash = 0;
    if (st === 1) { var u1 = Math.min(1, e.stateT / 0.85); lift = 0.7 * u1 * u1; }
    else if (st === 2) squash = (1 - Math.min(1, e.stateT / 0.5)) * 0.1;
    P.torso.position.y = lift + Math.abs(sw) * 0.06 * mv - squash * 1.5;
    P.torso.rotation.z = Math.sin(t * 1.9) * 0.03 + sw * 0.025 * mv;
    P.torso.scale.set(1 + squash, 1 - squash, 1 + squash);
    var raise = st === 1 ? 1 : 0;
    P.armL.rotation.x = -sw * 0.35 * mv - raise * 2.6;
    P.armR.rotation.x = sw * 0.35 * mv - raise * 2.6;
    P.armL.position.y = 2.95 + lift; P.armR.position.y = 2.95 + lift;
    if (e.pop > 0) e.pop = Math.max(0, e.pop - dt * 2.5);
    var ty = 3.0 + e.pop * 0.5 + Math.sin(T * 2 + e.ph) * 0.03;
    P.toastL.position.y = ty; P.toastR.position.y = ty + (e.pop > 0 ? 0.0 : 0);
    P.toastL.rotation.z = e.pop * 0.12; P.toastR.rotation.z = -e.pop * 0.12;
    P.lever.rotation.z = e.pop * 0.5;
    for (var i = 0; i < 3; i++) {
      var u = ((t * 0.6) + i / 3) % 1, s = 0.1 + 0.28 * u;
      P.puffs[i].position.set((i - 1) * 0.55, 3.6 + u * 1.2, 0);
      P.puffs[i].scale.set(s, s, s);
    }
  }

  // ---------------------------------------------------------------- appliance bosses (Act VI)
  var APPLIANCE_BOSS = {
    spindown: { body: 0xd5d9e6, trim: 0x9aa3bd, glow: 0x9fe6ff },
    broil: { body: 0x59607a, trim: 0x39405a, glow: 0xff6a1f },
    freezerburn: { body: 0xb9e4f5, trim: 0x7fb6cc, glow: 0x9fe6ff },
    kettlebell: { body: 0xf1ead2, trim: 0xc9cdd8, glow: 0xff8a1f },
    ding: { body: 0xd5d9e6, trim: 0x2b2358, glow: 0xffd23f }
  };
  function buildApplianceBoss(e) {
    var sp = APPLIANCE_BOSS[e.kind], P = e.parts, r = e.mesh, i, s;
    var body = P.body = pivot(r, 0, 0, 0);
    P.legL = pivot(body, -0.8, 1.1, 0);
    P.legR = pivot(body, 0.8, 1.1, 0);
    for (s = -1; s <= 1; s += 2) {
      var lg = s < 0 ? P.legL : P.legR;
      part(e, lg, G.cyl, sp.trim, 0, -0.4, 0, { sx: 0.35, sy: 0.9, sz: 0.35, ol: 0.06 });
      part(e, lg, G.box, sp.trim, 0, -0.95, 0.2, { sx: 0.9, sy: 0.3, sz: 1.2, ol: 0.06 });
    }
    var torso = P.torso = pivot(body, 0, 0, 0);
    part(e, torso, G.box, sp.body, 0, 2.2, 0, { sx: 2.6, sy: 2.1, sz: 1.8, ol: 0.07 });
    part(e, torso, G.box, sp.trim, 0, 3.3, 0, { sx: 2.7, sy: 0.16, sz: 1.9, ol: 0.05 });
    part(e, torso, G.box, 0x14102b, 0, 2.6, 0.92, { sx: 1.7, sy: 1.0, sz: 0.06, ol: 0.03 });
    part(e, torso, G.torusBagel, sp.glow, 0, 2.6, 0.98, { sx: 0.3, sy: 0.3, sz: 0.3, em: sp.glow, ol: 0.02, cast: false });
    eye(e, torso, -0.5, 2.85, 1.0, 0.28);
    eye(e, torso, 0.5, 2.85, 1.0, 0.28);
    P.armL = pivot(body, -1.65, 2.8, 0);
    P.armR = pivot(body, 1.65, 2.8, 0);
    for (s = -1; s <= 1; s += 2) {
      var arm = s < 0 ? P.armL : P.armR;
      part(e, arm, G.sphere, sp.trim, 0, 0, 0, { sx: 0.45, sy: 0.45, sz: 0.45, ol: 0.05 });
      part(e, arm, G.cyl, sp.body, 0, -0.65, 0, { sx: 0.26, sy: 1.2, sz: 0.26, ol: 0.05 });
      part(e, arm, G.box, sp.trim, 0, -1.35, 0, { sx: 0.7, sy: 0.55, sz: 0.7, ol: 0.05 });
    }
    if (e.kind === 'kettlebell') {
      part(e, torso, G.cyl, sp.trim, 0.8, 3.4, 0, { sx: 0.12, sy: 0.8, sz: 0.12, rz: -0.5, ol: 0.04, cast: false });
      part(e, torso, G.torusHandle, sp.trim, 0, 3.55, 0, { sx: 1.0, sy: 1.0, sz: 1.0, ol: 0.05, cast: false });
    } else if (e.kind === 'broil') {
      part(e, torso, G.box, sp.glow, 0, 3.5, 0.5, { sx: 1.8, sy: 0.12, sz: 0.3, em: sp.glow, ol: 0.03, cast: false });
    } else if (e.kind === 'freezerburn') {
      part(e, torso, G.box, sp.trim, 0, 3.45, -0.2, { sx: 2.6, sy: 0.2, sz: 1.4, ol: 0.05 });
    }
    e.cd = 2.2; e.cd2 = 6; e.slam = 0;
  }
  function aiApplianceBoss(e, dt, dx, dz, dist) {
    var P = VA.Player.pos, spd = 0;
    var ix = dx / (dist || 1), iz = dz / (dist || 1);
    var wanted = dist > 6;
    if (wanted) { spd = e.speed; walk(e, ix, iz, spd, dt); }
    stuckCheck(e, dt, wanted);
    e.cd -= dt; e.cd2 -= dt;
    if (e.cd <= 0 && dist < 34 && dist > 2.5) {
      e.cd = 2.6;
      var cy = Math.cos(e.yaw), sy = Math.sin(e.yaw);
      var ox = e.pos.x + sy * 1.0, oz = e.pos.z + cy * 1.0, oy = e.pos.y + 2.6;
      var ax = P.x - ox, az = P.z - oz;
      for (var k = -1; k <= 1; k++) {
        var a = k * 0.28, c = Math.cos(a), s = Math.sin(a);
        fireProjectile(ox, oy, oz, ox + ax * c - az * s, P.y + 1.15, oz + ax * s + az * c, e.kind !== 'ding');
      }
    }
    if (e.cd2 <= 0 && dist < 9) {
      e.cd2 = 6.5; e.slam = 1;
      hurtPlayer(e, 26);
      burst(e.pos.x, 0.4, e.pos.z, APPLIANCE_BOSS[e.kind].glow, 16);
    }
    return spd;
  }
  function animApplianceBoss(e, dt, t, mv) {
    var P = e.parts, sw = Math.sin(t * 3.2);
    P.legL.rotation.x = sw * 0.42 * mv;
    P.legR.rotation.x = -sw * 0.42 * mv;
    P.torso.position.y = Math.abs(sw) * 0.06 * mv;
    P.torso.rotation.z = Math.sin(t * 1.7) * 0.03 + sw * 0.02 * mv;
    P.armL.rotation.x = -sw * 0.32 * mv;
    P.armR.rotation.x = sw * 0.32 * mv;
    if (e.slam > 0) { e.slam = Math.max(0, e.slam - dt * 2.2); P.torso.position.y -= e.slam * 0.35; }
  }

  var AI = { bumbler: aiBumbler, zoomkin: aiZoomkin, gunner: aiGunner, bagel: aiBagel };
  BUILD.lampwick = buildLampwick; AI.lampwick = aiLampwick; ANIM.lampwick = animLampwick;
  BUILD.mortar = buildMortar; AI.mortar = aiMortar; ANIM.mortar = animMortar;
  BUILD.pigeon = buildPigeon; AI.pigeon = aiPigeon; ANIM.pigeon = animPigeon;
  BUILD.jelly = buildJelly; AI.jelly = aiJelly; ANIM.jelly = animJelly;
  BUILD.gauze = buildGauze; AI.gauze = aiGauze; ANIM.gauze = animGauze;
  BUILD.oven = buildOven; AI.oven = aiOven; ANIM.oven = animOven;
  BUILD.toaster = buildToaster; AI.toaster = aiToaster; ANIM.toaster = animToaster;
  BUILD.spindown = buildApplianceBoss; AI.spindown = aiApplianceBoss; ANIM.spindown = animApplianceBoss;
  BUILD.broil = buildApplianceBoss; AI.broil = aiApplianceBoss; ANIM.broil = animApplianceBoss;
  BUILD.freezerburn = buildApplianceBoss; AI.freezerburn = aiApplianceBoss; ANIM.freezerburn = animApplianceBoss;
  BUILD.kettlebell = buildApplianceBoss; AI.kettlebell = aiApplianceBoss; ANIM.kettlebell = animApplianceBoss;
  BUILD.ding = buildApplianceBoss; AI.ding = aiApplianceBoss; ANIM.ding = animApplianceBoss;

  // ================================================================ Italian-food crew
  // Gnocco Rollo: potato dumpling that winds up, then rolls in a straight dash.
  // Cannolo Cannone: pastry tube that fires a 3-shot ricotta fan.
  // Mamma Polpetta: tanky meatball that bursts into two mini meatballs.
  function buildGnocco(e) {
    var P = e.parts, r = e.mesh, i;
    var dough = 0xf3e3b8, ridge = 0xd9c58a, dk = 0x14102b;
    var body = P.body = pivot(r, 0, 0, 0);
    body.scale.set(e.size, e.size, e.size);
    var roll = P.roll = pivot(body, 0, 0.5, 0);
    part(e, roll, G.sphere, dough, 0, 0, 0, { sx: 0.55, sy: 0.46, sz: 0.62 });
    for (i = -2; i <= 2; i++) part(e, roll, G.box, ridge, i * 0.12, 0.34, -0.02, { sx: 0.045, sy: 0.05, sz: 0.5, rz: i * 0.1, ol: 0.01, cast: false });
    part(e, roll, G.sphere, 0x3be07a, 0.12, 0.46, 0.05, { sx: 0.15, sy: 0.025, sz: 0.1, rz: 0.4, ol: 0.01, cast: false });
    P.face = pivot(body, 0, 0.5, 0);
    eye(e, P.face, -0.17, 0.08, 0.52, 0.1);
    eye(e, P.face, 0.17, 0.08, 0.52, 0.1);
    brow(e, P.face, -0.17, 0.22, 0.56, 0.15, -0.45);
    brow(e, P.face, 0.17, 0.22, 0.56, 0.15, 0.45);
    part(e, P.face, G.box, dk, 0, -0.12, 0.58, { sx: 0.2, sy: 0.07, sz: 0.03, ol: 0, cast: false });
    part(e, body, G.sphere, 0xc98f6a, -0.2, 0.06, 0.1, { sx: 0.12, sy: 0.07, sz: 0.2, ol: 0.02 });
    part(e, body, G.sphere, 0xc98f6a, 0.2, 0.06, 0.1, { sx: 0.12, sy: 0.07, sz: 0.2, ol: 0.02 });
    e.cd2 = 2 + Math.random() * 2;
  }
  function aiGnocco(e, dt, dx, dz, dist) {
    var spd = 0;
    var ix = dx / (dist || 1), iz = dz / (dist || 1);
    if (e.state === 0) {
      var wanted = dist > 1.4;
      if (wanted) { spd = e.speed; walk(e, ix, iz, spd, dt); }
      stuckCheck(e, dt, wanted);
      e.cd2 -= dt;
      if (e.cd2 <= 0 && dist > 4 && dist < 20) { e.state = 1; e.stateT = 0; }
      if (dist < e.radius + 0.9) {
        e.cd -= dt;
        if (e.cd <= 0) { e.cd = 1.0; e.atk = 1; hurtPlayer(e, 8); }
      }
    } else if (e.state === 1) {
      e.stateT += dt;
      e.yaw = Math.atan2(dx, dz);
      if (e.stateT >= 0.7) { e.state = 2; e.stateT = 0; e.dx = ix; e.dz = iz; e.hit = false; }
    } else {
      e.stateT += dt;
      spd = 12;
      e.pos.x += e.dx * spd * dt;
      e.pos.z += e.dz * spd * dt;
      if (!e.hit && dist < e.radius + 0.9) { e.hit = true; hurtPlayer(e, 14); }
      if (e.stateT >= 0.85) { e.state = 0; e.cd2 = 3.5 + Math.random() * 1.5; e.lx = e.pos.x; e.lz = e.pos.z; }
    }
    return spd;
  }
  function animGnocco(e, dt, t, mv) {
    var P = e.parts;
    if (e.state === 1) {
      var w = Math.min(1, e.stateT / 0.7);
      P.body.scale.set(e.size * (1 + 0.25 * w), e.size * (1 - 0.35 * w), e.size * (1 + 0.25 * w));
      P.body.position.y = Math.sin(T * 60) * 0.02 * w;
    } else {
      P.body.scale.set(e.size, e.size, e.size);
      P.body.position.y = Math.abs(Math.sin(t * 8)) * 0.1 * mv;
    }
    if (e.state === 2) P.roll.rotation.x += dt * 22; else P.roll.rotation.x *= 0.85;
  }

  function buildCannolo(e) {
    var P = e.parts, r = e.mesh, i;
    var shell = 0xe0a458, shell2 = 0xc88a3a, cream = 0xfff7e0, dk = 0x14102b;
    var body = P.body = pivot(r, 0, 0, 0);
    part(e, body, G.sphere, 0x8a5a1f, -0.16, 0.1, 0.05, { sx: 0.13, sy: 0.09, sz: 0.2, ol: 0.02 });
    part(e, body, G.sphere, 0x8a5a1f, 0.16, 0.1, 0.05, { sx: 0.13, sy: 0.09, sz: 0.2, ol: 0.02 });
    part(e, body, G.cyl, shell, 0, 0.85, 0, { sx: 0.38, sy: 1.5, sz: 0.38 });
    for (i = 0; i < 4; i++) part(e, body, G.cyl, shell2, 0, 0.35 + i * 0.32, 0, { sx: 0.395, sy: 0.04, sz: 0.395, ol: 0.01, cast: false });
    part(e, body, G.cyl, cream, 0, 1.6, 0, { sx: 0.36, sy: 0.1, sz: 0.36, ol: 0.02 });
    part(e, body, G.sphere, 0xffffff, 0, 1.72, 0, { sx: 0.25, sy: 0.17, sz: 0.25, ol: 0.02 });
    for (i = 0; i < 5; i++) part(e, body, G.sphereLo, 0x4a2a1a, Math.sin(i * 1.3) * 0.2, 1.62, Math.cos(i * 1.3) * 0.2, { sx: 0.035, sy: 0.03, sz: 0.035, ol: 0, cast: false });
    var face = P.face = pivot(body, 0, 1.0, 0);
    eye(e, face, -0.14, 0.12, 0.34, 0.1);
    eye(e, face, 0.14, 0.12, 0.34, 0.1);
    brow(e, face, -0.14, 0.27, 0.38, 0.15, -0.35);
    brow(e, face, 0.14, 0.27, 0.38, 0.15, 0.35);
    part(e, face, G.box, dk, 0, -0.08, 0.39, { sx: 0.14, sy: 0.05, sz: 0.03, ol: 0, cast: false });
    var barrel = P.barrel = pivot(body, 0, 0.7, 0.34);
    part(e, barrel, G.cyl, 0xffffff, 0, 0, 0.3, { sx: 0.13, sy: 0.6, sz: 0.13, rx: Math.PI / 2, ol: 0.02 });
    part(e, barrel, G.cyl, 0x3be07a, 0, 0, 0.62, { sx: 0.15, sy: 0.07, sz: 0.15, rx: Math.PI / 2, em: 0x3be07a, ol: 0.01, cast: false });
    e.cd = 1.2 + Math.random();
  }
  function aiCannolo(e, dt, dx, dz, dist) {
    var P = VA.Player.pos;
    var ix = dx / (dist || 1), iz = dz / (dist || 1);
    e.strafeT -= dt;
    if (e.strafeT <= 0) { e.strafe = -e.strafe; e.strafeT = 1.5 + Math.random() * 2; }
    var rad, str;
    if (dist > 17) { rad = 1; str = 0.2; }
    else if (dist < 9) { rad = -1; str = 0.4; }
    else { rad = clamp((dist - 13) * 0.4, -1, 1); str = 0.7; }
    var vx = ix * rad - iz * str * e.strafe, vz = iz * rad + ix * str * e.strafe;
    var vl = Math.sqrt(vx * vx + vz * vz) || 1, f = Math.min(1, vl);
    walk(e, vx / vl * f, vz / vl * f, e.speed, dt);
    stuckCheck(e, dt, true);
    e.cd -= dt;
    if (e.cd <= 0 && dist < 24) {
      e.cd = 3.2; e.atk = 1;
      var cy = Math.cos(e.yaw), sy = Math.sin(e.yaw);
      var wx = e.pos.x + 0.34 * sy + 0.0 * cy, wz = e.pos.z + 0.34 * cy;
      var ang = [-0.28, 0, 0.28];
      for (var k = 0; k < 3; k++) {
        var c = Math.cos(ang[k]), s = Math.sin(ang[k]);
        var tx = e.pos.x + dx * c - dz * s, tz = e.pos.z + dx * s + dz * c;
        fireProjectile(wx, e.pos.y + 0.75, wz, tx, P.y + 1.15, tz);
      }
    }
    e.atk = Math.max(0, e.atk - dt * 3);
    return e.speed * f;
  }
  function animCannolo(e, dt, t, mv) {
    var P = e.parts;
    P.body.position.y = Math.abs(Math.sin(t * 7)) * 0.1 * mv;
    P.body.rotation.z = Math.sin(t * 3.5) * 0.08 * mv;
    P.barrel.position.z = 0.34 - e.atk * 0.18;
    P.face.rotation.z = Math.sin(t * 2) * 0.05;
  }

  function buildPolpetta(e) {
    var P = e.parts, r = e.mesh, i, s;
    var meat = 0x8a3b24, meat2 = 0x6e2c1a, sauce = 0xd83a2e, dk = 0x14102b;
    var body = P.body = pivot(r, 0, 0, 0);
    body.scale.set(e.size, e.size, e.size);
    P.legL = pivot(body, -0.3, 0.4, 0);
    P.legR = pivot(body, 0.3, 0.4, 0);
    for (s = -1; s <= 1; s += 2) {
      var lg = s < 0 ? P.legL : P.legR;
      part(e, lg, G.cyl, meat2, 0, -0.18, 0, { sx: 0.16, sy: 0.36, sz: 0.16 });
      part(e, lg, G.sphere, 0xf1ead2, 0, -0.38, 0.08, { sx: 0.2, sy: 0.1, sz: 0.28, ol: 0.02 });
    }
    var torso = P.torso = pivot(body, 0, 0, 0);
    part(e, torso, G.sphere, meat, 0, 1.05, 0, { sx: 0.95, sy: 0.82, sz: 0.9 });
    for (i = 0; i < 9; i++) {
      var a = i * 2.4, y = 0.75 + (i % 3) * 0.28;
      part(e, torso, G.sphereLo, meat2, Math.sin(a) * 0.78, y, Math.cos(a) * 0.72, { sx: 0.12, sy: 0.1, sz: 0.12, ol: 0, cast: false });
    }
    part(e, torso, G.sphere, sauce, 0, 1.6, -0.05, { sx: 0.72, sy: 0.3, sz: 0.68, ol: 0.03 });
    for (i = 0; i < 4; i++) part(e, torso, G.cyl, sauce, Math.sin(i * 1.6) * 0.58, 1.38, Math.cos(i * 1.6) * 0.5, { sx: 0.07, sy: 0.3 + (i % 2) * 0.12, sz: 0.07, ol: 0.01, cast: false });
    for (i = 0; i < 5; i++) part(e, torso, G.cyl, 0xf3dd91, Math.sin(i * 1.2) * 0.1, 1.9, Math.cos(i * 1.2) * 0.1, { sx: 0.025, sy: 0.4, sz: 0.025, rz: Math.sin(i * 2.1) * 0.5, rx: Math.cos(i * 1.7) * 0.5, ol: 0.01, cast: false });
    part(e, torso, G.sphere, 0xffe9a0, 0.2, 1.78, 0.2, { sx: 0.1, sy: 0.05, sz: 0.1, ol: 0, cast: false });
    eye(e, torso, -0.26, 1.12, 0.8, 0.16);
    eye(e, torso, 0.26, 1.12, 0.8, 0.16);
    brow(e, torso, -0.27, 1.38, 0.86, 0.26, -0.45);
    brow(e, torso, 0.27, 1.38, 0.86, 0.26, 0.45);
    part(e, torso, G.box, dk, 0, 0.82, 0.88, { sx: 0.36, sy: 0.12, sz: 0.04, ol: 0, cast: false });
    part(e, torso, G.box, 0xffffff, -0.1, 0.86, 0.91, { sx: 0.06, sy: 0.06, sz: 0.02, ol: 0, cast: false });
    part(e, torso, G.box, 0xffffff, 0.1, 0.86, 0.91, { sx: 0.06, sy: 0.06, sz: 0.02, ol: 0, cast: false });
    P.armL = pivot(torso, -0.95, 1.05, 0);
    P.armR = pivot(torso, 0.95, 1.05, 0);
    for (s = -1; s <= 1; s += 2) {
      var arm = s < 0 ? P.armL : P.armR;
      part(e, arm, G.cyl, meat2, 0, -0.25, 0, { sx: 0.13, sy: 0.5, sz: 0.13 });
      part(e, arm, G.sphere, meat, 0, -0.55, 0, { sx: 0.22, sy: 0.22, sz: 0.22 });
    }
    e.cd = 0.8;
  }
  function aiPolpetta(e, dt, dx, dz, dist) {
    var P = VA.Player.pos, spd = 0;
    var reach = e.radius + 0.5 + 0.55;
    var wanted = dist > reach * 0.8;
    if (wanted) { spd = e.speed; walk(e, dx / (dist || 1), dz / (dist || 1), spd, dt); }
    stuckCheck(e, dt, wanted);
    e.cd -= dt;
    if (dist < reach && e.cd <= 0 && P.y < e.pos.y + e.height - 0.2) {
      e.cd = 1.2; e.atk = 1;
      hurtPlayer(e, e.gen ? 8 : 16);
    }
    e.atk = Math.max(0, e.atk - dt * 3);
    return spd;
  }
  function animPolpetta(e, dt, t, mv) {
    var P = e.parts, sw = Math.sin(t * 6);
    P.legL.rotation.x = sw * 0.7 * mv;
    P.legR.rotation.x = -sw * 0.7 * mv;
    P.armL.rotation.x = -sw * 0.5 * mv - e.atk * 2.4;
    P.armR.rotation.x = sw * 0.5 * mv - e.atk * 2.4;
    P.torso.position.y = Math.abs(sw) * 0.08 * mv;
    P.torso.rotation.z = Math.sin(t * 3) * 0.05 * mv;
  }
  // Any direct spawn of The Mimic (not only manageMimic) starts with valid replay state.
  E.spawn = function (kind, o, px, pz) {
    var e = spawnEnemy(kind, o, px, pz);
    if (e && kind === 'mimic' && e.play === undefined) {
      e.noWave = true; e.fly = true; e.play = trailT; e.lastHp = e.hp;
    }
    return e;
  };
  // Debug/tuning helper: the kinds and total HP a wave would spawn, without changing game state.
  E.previewWave = function (n, modeId) {
    var sq = queue.slice(), sqi = qi, sm = curMode, sh = hpMult, sw = waveNo;
    var res = { kinds: {}, count: 0, hp: 0 };
    curMode = modeId || 'survival';
    hpMult = 1 + 0.12 * (n - 1); waveNo = n;
    buildQueue(n);
    for (var i = 0; i < queue.length; i++) {
      var k = queue[i], d = DEFS[k], h = d.hp * hpMult * dif().hp;
      if (curMode === 'bossrush' && BOSS[k]) h = d.hp * (1 + 0.15 * (n - 1)) * dif().hp;
      res.kinds[k] = (res.kinds[k] || 0) + 1; res.count++; res.hp += h;
    }
    queue = sq; qi = sqi; curMode = sm; hpMult = sh; waveNo = sw;
    return res;
  };
  E.splitMeat = function (e) {
    var cx = Math.cos(e.yaw), cz = -Math.sin(e.yaw);
    for (var s = -1; s <= 1; s += 2) {
      var x = e.pos.x + cx * s * 1.0, z = e.pos.z + cz * s * 1.0;
      if (insideSolid(x, z, 0.4)) { x = e.pos.x; z = e.pos.z; }
      var c = spawnEnemy('polpetta', { size: 0.5, gen: 1, hp: e.maxHp * 0.25, speedMul: 1.7, points: 80 }, x, z);
      if (c) { c.yaw = e.yaw; c.spawnT = 0.15; c.cd = 0.6; }
    }
    burst(e.pos.x, e.pos.y + 1.0, e.pos.z, 0xd83a2e, 18);
  };

  // ================================================================ THE MIMIC
  // A shadow that replays your own footsteps, delayed. Keep moving and it never reaches you.
  // Camp, back-track or stand still and it catches up to the exact spot you stood in.
  var trail = [], trailT = 0, trailAcc = 0, mimicCool = 8, mimicKills = 0;
  VA.fear = 0;
  function recordTrail(dt, live) {
    if (!live) return;
    trailT += dt; trailAcc += dt;
    if (trailAcc < 0.1) return;
    trailAcc = 0;
    var P = VA.Player.pos;
    trail.push({ t: trailT, x: P.x, y: P.y, z: P.z });
    if (trail.length > 600) trail.splice(0, 100);
  }
  function sampleAt(t) {
    var n = trail.length;
    if (n < 2) return null;
    if (t <= trail[0].t) return trail[0];
    if (t >= trail[n - 1].t) return trail[n - 1];
    var lo = 0, hi = n - 1;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (trail[mid].t <= t) lo = mid; else hi = mid; }
    var a = trail[lo], b = trail[hi], u = (t - a.t) / (b.t - a.t || 1);
    return { t: t, x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u };
  }
  function findMimic() {
    for (var i = 0; i < VA.enemies.length; i++) if (VA.enemies[i].kind === 'mimic' && !VA.enemies[i].dead) return VA.enemies[i];
    return null;
  }
  function mimicDelay() { return clamp(22 - 2.5 * Math.max(0, waveNo - 3) - 3 * mimicKills, 6, 22); }
  function manageMimic(dt, live) {
    if (!live || waveNo < 3 || findMimic()) return;
    mimicCool -= dt;
    if (mimicCool > 0) return;
    var D = mimicDelay();
    if (trailT < D + 1) return;
    var s0 = sampleAt(trailT - D);
    if (!s0) return;
    var e = spawnEnemy('mimic', { hpm: 1 + 0.08 * (waveNo - 3) }, s0.x, s0.z);
    if (!e) return;
    e.noWave = true; e.fly = true; e.play = trailT - D; e.lastHp = e.hp; e.pos.y = s0.y;
    VA.bus.emit('mimic', 'spawn');
  }
  function aiMimic(e, dt, dx, dz, dist) {
    var P = VA.Player.pos;
    e.play += dt;
    if (e.hp < e.lastHp) { e.play -= (e.lastHp - e.hp) * 0.02; e.lastHp = e.hp; }   // every hit rewinds it in time
    if (e.play > trailT) e.play = trailT;
    e.lag = trailT - e.play;
    var s0 = sampleAt(e.play);
    var spd = 0;
    if (s0) {
      var mx = s0.x - e.pos.x, mz = s0.z - e.pos.z;
      spd = Math.sqrt(mx * mx + mz * mz) / Math.max(dt, 1e-3);
      e.pos.set(s0.x, s0.y, s0.z);
    }
    e.cd -= dt;
    if (dist < 1.2 && Math.abs(P.y - e.pos.y) < 1.8 && e.cd <= 0) {
      e.cd = 1.0; e.atk = 1;
      hurtPlayer(e, 22);
    }
    e.atk = Math.max(0, e.atk - dt * 3);
    return Math.min(spd, e.speed * 1.6);
  }
  function updateFear(dt, live) {
    var target = 0, m = findMimic();
    if (live && m) {
      var P = VA.Player.pos, dx = m.pos.x - P.x, dz = m.pos.z - P.z, d = Math.sqrt(dx * dx + dz * dz);
      target = clamp(1 - (d - 2) / 18, 0, 1);
      var fx = -Math.sin(VA.Player.yaw), fz = -Math.cos(VA.Player.yaw);
      VA.mimicBehind = d < 9 && (dx * fx + dz * fz) / (d || 1) < -0.2;
      VA.mimicDist = d;
    } else { VA.mimicBehind = false; VA.mimicDist = 99; }
    if (live && VA.Player.health !== undefined && VA.Player.health < 40) target = Math.max(target, 0.4 + (40 - VA.Player.health) / 40 * 0.3);
    VA.fear += (target - VA.fear) * Math.min(1, dt * (target > VA.fear ? 3 : 1));
  }
  function buildMimic(e) {
    var P = e.parts, r = e.mesh, s;
    var skin = 0x0d0a1c, rim = 0x2b1a66, eyeC = 0xff1f3d;
    var body = P.body = pivot(r, 0, 0, 0);
    part(e, body, G.cyl, 0x6a3cff, 0, 0.02, 0, { sx: 1.3, sy: 0.02, sz: 1.3, em: 0x6a3cff, ol: 0, cast: false });
    P.legL = pivot(body, -0.16, 0.85, 0); P.legR = pivot(body, 0.16, 0.85, 0);
    for (s = -1; s <= 1; s += 2) {
      var lg = s < 0 ? P.legL : P.legR;
      part(e, lg, G.cyl, skin, 0, -0.42, 0, { sx: 0.12, sy: 0.85, sz: 0.12, em: rim });
    }
    var torso = P.torso = pivot(body, 0, 0, 0);
    part(e, torso, G.cyl, skin, 0, 1.15, 0, { sx: 0.34, sy: 0.7, sz: 0.2, em: rim });
    P.head = pivot(torso, 0, 1.62, 0);
    part(e, P.head, G.sphere, skin, 0, 0, 0, { sx: 0.23, sy: 0.27, sz: 0.22, em: rim });
    part(e, P.head, G.sphereLo, eyeC, -0.07, 0.03, 0.18, { sx: 0.05, sy: 0.035, sz: 0.03, em: eyeC, ol: 0, cast: false });
    part(e, P.head, G.sphereLo, eyeC, 0.07, 0.03, 0.18, { sx: 0.05, sy: 0.035, sz: 0.03, em: eyeC, ol: 0, cast: false });
    P.armL = pivot(torso, -0.27, 1.4, 0); P.armR = pivot(torso, 0.27, 1.4, 0);
    for (s = -1; s <= 1; s += 2) {
      var arm = s < 0 ? P.armL : P.armR;
      part(e, arm, G.cyl, skin, 0, -0.55, 0, { sx: 0.07, sy: 1.1, sz: 0.07, em: rim });
      part(e, arm, G.cone, skin, 0, -1.2, 0, { sx: 0.1, sy: 0.3, sz: 0.1, rx: Math.PI, em: rim, ol: 0.02 });
    }
    e.cd = 1.5;
  }
  function animMimic(e, dt, t, mv) {
    var P = e.parts, sw = Math.sin(t * 8);
    P.legL.rotation.x = sw * 0.6 * Math.min(1.2, mv);
    P.legR.rotation.x = -sw * 0.6 * Math.min(1.2, mv);
    P.armL.rotation.x = -0.15 + Math.sin(t * 2.1) * 0.08 - e.atk * 1.6;
    P.armR.rotation.x = -0.15 + Math.cos(t * 1.9) * 0.08 - e.atk * 1.6;
    P.head.rotation.z = Math.sin(t * 1.3) * 0.18 + (Math.random() < 0.02 ? (Math.random() - 0.5) * 0.9 : 0);   // wrong-angled head twitch
    e.mesh.visible = !(VA.fear > 0.5 && Math.random() < 0.04 * VA.fear);   // flickers when you are scared
  }
  BUILD.mimic = buildMimic; AI.mimic = aiMimic; ANIM.mimic = animMimic;
  BUILD.gnocco = buildGnocco; AI.gnocco = aiGnocco; ANIM.gnocco = animGnocco;
  BUILD.cannolo = buildCannolo; AI.cannolo = aiCannolo; ANIM.cannolo = animCannolo;
  BUILD.polpetta = buildPolpetta; AI.polpetta = aiPolpetta; ANIM.polpetta = animPolpetta;


  // ---------------------------------------------------------------- health bars (pooled sprites)
  var BAR_N = 14;
  var bars = [];
  var barMats = null;
  var BAR_BG = 0x14102b, BAR_G = 0x4cf08a, BAR_Y = 0xffd23f, BAR_R = 0xff3b3b;

  function spriteMat(hex, op) {
    var m = new THREE.SpriteMaterial({ color: 0xffffff, transparent: true, opacity: op, depthWrite: false });
    setC(m, hex);
    m.toneMapped = false;
    return m;
  }

  function initBars() {
    if (!VA.scene || typeof THREE.Sprite === 'undefined') return;
    barMats = { bg: spriteMat(BAR_BG, 0.75), g: spriteMat(BAR_G, 1), y: spriteMat(BAR_Y, 1), r: spriteMat(BAR_R, 1) };
    for (var i = 0; i < BAR_N; i++) {
      var g = new THREE.Group();
      var bg = new THREE.Sprite(barMats.bg);
      bg.center.set(0.5, 0.5);
      bg.renderOrder = 20;
      var fill = new THREE.Sprite(barMats.g);
      fill.center.set(0, 0.5);
      fill.renderOrder = 21;
      g.add(bg); g.add(fill);
      g.visible = false;
      VA.scene.add(g);
      bars.push({ g: g, bg: bg, fill: fill, e: null, col: 'g' });
    }
  }

  function acquireBar(e) {
    for (var i = 0; i < bars.length; i++) {
      if (!bars[i].e) {
        var b = bars[i];
        b.e = e; e.bar = b; b.col = '';
        var w = BOSS[e.kind] ? 2.6 : clamp(0.55 + e.radius * 0.9, 0.9, 1.6);
        b.w = w;
        b.bg.scale.set(w + 0.06, 0.15, 1);
        b.g.visible = true;
        return b;
      }
    }
    return null;
  }

  function releaseBar(e) {
    var b = e.bar;
    if (!b) return;
    b.e = null; b.g.visible = false; e.bar = null;
  }

  function updateBars(list, dt) {
    if (!barMats) return;
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (e.barT > 0) e.barT -= dt;
      var want = e.dead ? false : (e.barT > 0 || !!BOSS[e.kind]);
      var b = e.bar;
      if (!want) { if (b) releaseBar(e); continue; }
      if (!b) { b = acquireBar(e); if (!b) continue; }
      var f = clamp(e.hp / e.maxHp, 0, 1);
      b.g.position.set(e.pos.x, e.pos.y + e.height + 0.4, e.pos.z);
      b.fill.position.x = -b.w * 0.5;
      b.fill.scale.set(Math.max(0.001, b.w * f), 0.09, 1);
      var c = f > 0.5 ? 'g' : (f > 0.25 ? 'y' : 'r');
      if (c !== b.col) { b.col = c; b.fill.material = barMats[c]; }
    }
  }

  function clearBars() {
    for (var i = 0; i < bars.length; i++) { if (bars[i].e) bars[i].e.bar = null; bars[i].e = null; bars[i].g.visible = false; }
  }

  // ---------------------------------------------------------------- effects (filled in below)
  var SPARK_N = 32, DEBRIS_N = 40, RING_N = 6;
  var sparkP = [], debrisP = [], ringP = [];
  var fxReady = false;

  function initFx() {
    if (!VA.scene) return;
    var i, m, mat;
    M.spark = bmat({ color: 0xfff2b0 });
    for (i = 0; i < SPARK_N; i++) {
      m = new THREE.Mesh(G.box, M.spark);
      m.visible = false;
      VA.scene.add(m);
      sparkP.push({ m: m, on: false, vx: 0, vy: 0, vz: 0, life: 0, max: 0.3, sz: 0.06 });
    }
    for (i = 0; i < DEBRIS_N; i++) {
      mat = bmat({ color: 0xffffff, transparent: true, opacity: 1, depthWrite: false });
      m = new THREE.Mesh(G.box, mat);
      m.visible = false;
      VA.scene.add(m);
      debrisP.push({ m: m, mat: mat, on: false, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, life: 0, max: 1, sz: 0.1 });
    }
    for (i = 0; i < RING_N; i++) {
      mat = bmat({ color: 0xffffff, transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false });
      m = new THREE.Mesh(G.ring1, mat);
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      VA.scene.add(m);
      ringP.push({ m: m, mat: mat, on: false, life: 0, max: 0.5, r1: 2 });
    }
    fxReady = true;
  }

  function clearFx() {
    var i;
    for (i = 0; i < sparkP.length; i++) { sparkP[i].on = false; sparkP[i].m.visible = false; }
    for (i = 0; i < debrisP.length; i++) { debrisP[i].on = false; debrisP[i].m.visible = false; }
    for (i = 0; i < ringP.length; i++) { ringP[i].on = false; ringP[i].m.visible = false; }
  }

  function sparks(x, y, z, hex) {
    if (!fxReady) return;
    var n = 4, i, j, p;
    for (i = 0; i < SPARK_N && n > 0; i++) {
      p = sparkP[i];
      if (p.on) continue;
      n--;
      p.on = true;
      p.max = p.life = 0.22 + Math.random() * 0.18;
      p.sz = 0.045 + Math.random() * 0.05;
      var a = Math.random() * TAU, u = 1.5 + Math.random() * 3.5;
      p.vx = Math.cos(a) * u; p.vz = Math.sin(a) * u; p.vy = 1 + Math.random() * 3;
      p.m.position.set(x, y, z);
      p.m.scale.set(p.sz, p.sz, p.sz);
      p.m.visible = true;
    }
  }

  function ring(x, y, z, hex, r1, dur) {
    if (!fxReady) return;
    for (var i = 0; i < RING_N; i++) {
      var p = ringP[i];
      if (p.on) continue;
      p.on = true; p.max = p.life = dur; p.r1 = r1;
      setC(p.mat, hex);
      p.m.position.set(x, y, z);
      p.m.scale.set(0.3, 0.3, 0.3);
      p.mat.opacity = 0.9;
      p.m.visible = true;
      return;
    }
  }

  function debris(x, y, z, hex, n, big) {
    if (!fxReady) return;
    for (var i = 0; i < DEBRIS_N && n > 0; i++) {
      var p = debrisP[i];
      if (p.on) continue;
      n--;
      p.on = true;
      p.max = p.life = 1.1 + Math.random() * 0.6;
      p.sz = (big ? 0.14 : 0.08) * (0.6 + Math.random() * 0.9);
      var a = Math.random() * TAU, u = (big ? 3 : 2) * (0.4 + Math.random());
      p.vx = Math.cos(a) * u; p.vz = Math.sin(a) * u; p.vy = 2 + Math.random() * (big ? 5 : 3.5);
      p.wx = (Math.random() - 0.5) * 12; p.wy = (Math.random() - 0.5) * 12; p.wz = (Math.random() - 0.5) * 12;
      setC(p.mat, Math.random() < 0.7 ? hex : 0xffffff);
      p.mat.opacity = 1;
      p.m.position.set(x, y, z);
      p.m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      p.m.scale.set(p.sz, p.sz, p.sz);
      p.m.visible = true;
    }
  }

  function deathFx(e, boom) {
    if (!fxReady) return;
    var big = !!BOSS[e.kind];
    var col = boom ? 0xff8a1f : DEFS[e.kind].color;
    var cx = e.pos.x, cy = e.pos.y + e.height * 0.5, cz = e.pos.z;
    debris(cx, cy, cz, col, big ? 20 : (boom ? 6 : 9), big);
    ring(cx, e.pos.y + 0.08, cz, col, big ? 7 : clamp(1.6 + e.radius * 2.2, 2, 4.5), big ? 0.8 : 0.5);
    if (big) ring(cx, e.pos.y + 0.1, cz, 0xffffff, 4, 0.5);
    sparks(cx, cy, cz, col);
  }

  function updateFx(dt) {
    if (!fxReady) return;
    var i, p, u;
    for (i = 0; i < sparkP.length; i++) {
      p = sparkP[i];
      if (!p.on) continue;
      p.life -= dt;
      if (p.life <= 0) { p.on = false; p.m.visible = false; continue; }
      p.vy -= 12 * dt;
      p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
      u = p.sz * (p.life / p.max);
      p.m.scale.set(u, u, u);
    }
    for (i = 0; i < debrisP.length; i++) {
      p = debrisP[i];
      if (!p.on) continue;
      p.life -= dt;
      if (p.life <= 0) { p.on = false; p.m.visible = false; continue; }
      var py = p.m.position.y;
      if (py > 0.05 + p.sz * 0.5) {
        p.vy -= 14 * dt;
        p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
        p.m.rotation.x += p.wx * dt; p.m.rotation.y += p.wy * dt; p.m.rotation.z += p.wz * dt;
        if (p.m.position.y < 0.05 + p.sz * 0.5) p.m.position.y = 0.05 + p.sz * 0.5;
      }
      p.mat.opacity = Math.min(1, p.life / 0.5);
    }
    for (i = 0; i < ringP.length; i++) {
      p = ringP[i];
      if (!p.on) continue;
      p.life -= dt;
      if (p.life <= 0) { p.on = false; p.m.visible = false; continue; }
      u = 1 - p.life / p.max;
      var rs = 0.3 + (p.r1 - 0.3) * (1 - (1 - u) * (1 - u));
      p.m.scale.set(rs, rs, rs);
      p.mat.opacity = 0.9 * (1 - u);
    }
  }

  // ---------------------------------------------------------------- main update
  E.init = function () {
    if (inited) return;
    if (typeof THREE === 'undefined' || !VA.scene) { console.error('Enemies.init: THREE or scene missing'); return; }
    buildShared();
    initProjectiles();
    initZones();
    initLobs();
    initBars();
    initFx();
    inited = true;
  };

  E.clear = function () {
    var i;
    for (i = VA.enemies.length - 1; i >= 0; i--) disposeEnemy(VA.enemies[i]);
    VA.enemies.length = 0;
    for (i = 0; i < dying.length; i++) disposeEnemy(dying[i].e);
    dying.length = 0;
    if (inited) { clearBars(); clearFx(); clearProjectiles(); clearZones(); clearLobs(); }
    queue.length = 0; qi = 0;
    mode = 'idle'; active = false; waveNo = 0; lastLeft = -1; wardenBudget = 0;
    updateInstancedEnemies();
    trail.length = 0; trailT = 0; trailAcc = 0; mimicCool = 8; mimicKills = 0; VA.fear = 0;
  };

  function clearZones() {
    for (var i = 0; i < zones.length; i++) { zones[i].on = false; zones[i].g.visible = false; }
  }

  function disposeEnemy(e) {
    unregisterInstEnemy(e);
    if (e.wardenRing && e.wardenRing.material) { try { e.wardenRing.material.dispose(); } catch (x) { /* ignore */ } }
    if (e.mesh && e.mesh.parent) e.mesh.parent.remove(e.mesh);
    for (var i = 0; i < e.mats.length; i++) { try { e.mats[i].dispose(); } catch (x) { /* ignore */ } }
    if (e.mergedGeos) for (var g = 0; g < e.mergedGeos.length; g++) { try { e.mergedGeos[g].dispose(); } catch (x) { /* ignore */ } }
    if (e.parts.ringMat) { e.parts.ringMat.dispose(); e.parts.discMat.dispose(); }
  }

  E.startWaves = function () {
    if (!inited) return;
    active = true;
    readMode();
    mode = 'pause';
    modeTimer = FIRST_DELAY;
    waveNo = 0;
    queue.length = 0; qi = 0;
    lastLeft = -1; wardenBudget = 0;
  };

  E.stop = function () {
    active = false;
    mode = 'idle';
    if (inited) { clearProjectiles(); clearLobs(); clearZones(); }
  };

  E.update = function (dt) {
    if (!inited) return;
    if (dt > 0.1) dt = 0.1;
    T += dt;
    var playing = !!VA.state.playing;
    var Pl = VA.Player;
    var live = playing && Pl && Pl.pos && !Pl.dead;
    var list = VA.enemies;
    var i, e;

    if (playing) { updateWaves(dt); recordTrail(dt, live); manageMimic(dt, live); }
    updateFear(dt, live);

    if (live) {
      for (i = list.length - 1; i >= 0; i--) {
        e = list[i];
        if (e.dead) continue;
        if (e.stun > 0 && e.state === 0) { e.stun -= dt; e.mv *= 0.8; continue; }
        var dx = Pl.pos.x - e.pos.x, dz = Pl.pos.z - e.pos.z;
        var dist = Math.sqrt(dx * dx + dz * dz);
        var sp = 0;
        var ai = AI[e.kind];
        if (ai) sp = ai(e, dt, dx, dz, dist) || 0;
        e.mv += ((sp / e.speed) - e.mv) * Math.min(1, dt * 8);
        var tr = e.kind === 'zoomkin' ? 8 : 5;
        if (e.kind === 'bagel' || e.kind === 'toaster') { if (e.state === 1) tr = 1.5; else if (e.state === 2) tr = 0; }
        else if (e.kind === 'gnocco' && e.state === 2) tr = 0;
        else if (e.kind === 'oven') { if (e.state === 1) tr = 1.2; else if (e.state >= 2) tr = 0; }
        if (tr > 0) turn(e, Math.atan2(dx, dz), tr, dt);
      }
      // zoomkins may have exploded and been removed during the loop; separate on the survivors
      separate();
      for (i = 0; i < list.length; i++) if (!list[i].fly) resolveWalls(list[i]);
    } else {
      for (i = 0; i < list.length; i++) list[i].mv += (0 - list[i].mv) * Math.min(1, dt * 8);
    }

    // visuals
    for (i = 0; i < list.length; i++) {
      e = list[i];
      if (e.spawnT < 0.35) {
        e.spawnT += dt;
        var u = Math.min(1, e.spawnT / 0.35);
        var sc = u < 1 ? (1 - Math.pow(1 - u, 3)) * (1 + 0.15 * Math.sin(u * Math.PI)) : 1;
        if (sc < 0.01) sc = 0.01;
        e.mesh.scale.set(sc, sc, sc);
      }
      e.mesh.position.set(e.pos.x, e.pos.y, e.pos.z);
      e.mesh.rotation.y = e.yaw;
      if (e.flashT > 0) {
        e.flashT -= dt;
        if (e.flashT <= 0) flashOn(e, false);
      }
      if (e.stars) updateStars(e, dt);
      if (!e.flashOn && e.accI.length) {
        var ai2 = e.accI;
        for (var k2 = 0; k2 < ai2.length; k2++) {
          var ix = ai2[k2];
          e.mats[ix].emissiveIntensity = e.matEI[ix] * (0.8 + 0.7 * Math.sin(T * (e.kind === 'zoomkin' && e.armed ? 14 : 4.2) + e.accPh + k2 * 1.7));
        }
      }
      if (e.warden) {
        if (e.shield < e.maxShield) {
          e.shieldT = (e.shieldT || 0) + dt;
          if (e.shieldT > 3) e.shield = Math.min(e.maxShield, e.shield + e.maxShield * 0.12 * dt);
        }
        if (e.wardenRing) {
          var wsk = e.maxShield > 0 ? e.shield / e.maxShield : 0;
          var wrs = e.radius * (2.1 + 0.3 * Math.sin(T * 4.5 + e.accPh));
          e.wardenRing.scale.set(wrs, wrs, wrs);
          e.wardenRing.visible = wsk > 0.01;
          e.wardenRing.rotation.z += dt * 2.5;
        }
      }
      animate(e, dt, e.mv > 0.1);
    }

    // dying
    for (i = dying.length - 1; i >= 0; i--) {
      var d = dying[i];
      d.t += dt;
      var q = Math.min(1, d.t / d.dur);
      var s;
      if (d.boom) s = 1 + q * 1.6;
      else s = q < 0.4 ? 1 + q / 0.4 * 0.35 : 1.35 * (1 - (q - 0.4) / 0.6);
      if (s < 0.001) s = 0.001;
      d.e.mesh.scale.set(s, s, s);
      d.e.mesh.rotation.y += dt * (d.boom ? 0 : 6);
      if (q >= 1) {
        disposeEnemy(d.e);
        dying.splice(i, 1);
      }
    }

    updateInstancedEnemies();
    updateBars(list, dt);
    updateFx(dt);
    updateProjectiles(dt);
    updateZones(dt);
    updateLobs(dt);
    if (playing) emitLeft();
  };
})();
