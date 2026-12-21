/* GORE. The bright, saturated look is the normal look of the game.
   When the Mimic (the shadow that replays your footsteps) closes in, the world turns gory in proportion:
     - VA.gore (0..1): fast attack, slow decay, so the blood lingers a moment after it leaves
     - fear.js reddens and desaturates the screen, blood.js grows bloodshot veins and splatters from VA.gore
     - here: bloody boot prints on the floor where the shadow walks, and blood dripping off its hands
   Stylised on purpose: deep red, no body parts. */
(function () {
  'use strict';
  var VA = window.VA; if (!VA || !VA.bus) return;
  var level = 0, forced = -1, last = performance.now();
  var MAXD = 40, LIFE = 16, STRIDE = 1.15;
  var decals = null, geo = null, tex = null, data = [], dNext = 0, lastStamp = null, side = 1, dripT = 0;
  var tM, tQ, tE, tP, tS;
  VA.gore = 0;

  function printTexture() {
    var c = document.createElement('canvas'); c.width = 64; c.height = 128;
    var x = c.getContext('2d');
    function blob(cx, cy, rx, ry, a) {
      var r = Math.max(rx, ry), gr = x.createRadialGradient(cx, cy, 1, cx, cy, r);
      gr.addColorStop(0, 'rgba(128,4,16,' + a + ')'); gr.addColorStop(0.72, 'rgba(98,0,10,' + a * 0.92 + ')'); gr.addColorStop(1, 'rgba(70,0,8,0)');
      x.save(); x.translate(cx, cy); x.scale(rx / r, ry / r); x.translate(-cx, -cy);
      x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, r, 0, 6.2832); x.fill(); x.restore();
    }
    blob(32, 44, 20, 30, 0.95);                      // ball of the foot
    blob(32, 102, 15, 20, 0.95);                     // heel
    blob(32, 74, 8, 10, 0.55);                       // arch, a faint smear between
    for (var i = 0; i < 5; i++) blob(14 + i * 9, 10 + Math.abs(i - 2) * 4, 5.5, 6.5, 0.9);   // toes
    for (var d = 0; d < 7; d++) blob(Math.random() * 64, 20 + Math.random() * 100, 2 + Math.random() * 2, 2 + Math.random() * 2, 0.7);   // flecks
    var t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
  }

  function ensureDecals() {
    var sc = VA.scene; if (!sc || !window.THREE) return false;
    if (decals && decals.parent === sc) return true;
    if (!geo) { geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2); }
    if (!tex) tex = printTexture();
    var mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    decals = new THREE.InstancedMesh(geo, mat, MAXD);
    decals.frustumCulled = false; decals.renderOrder = 2;
    tM = new THREE.Matrix4(); tQ = new THREE.Quaternion(); tE = new THREE.Euler(); tP = new THREE.Vector3(); tS = new THREE.Vector3();
    tS.set(0, 0, 0);
    for (var i = 0; i < MAXD; i++) { tM.compose(tP.set(0, -50, 0), tQ.identity(), tS); decals.setMatrixAt(i, tM); data[i] = { on: false, age: 0, x: 0, y: 0, z: 0, yaw: 0, m: 1, sz: 1 }; }
    decals.instanceMatrix.needsUpdate = true;
    sc.add(decals);
    return true;
  }

  function stamp(x, y, z, yaw) {
    if (!ensureDecals()) return;
    var d = data[dNext], i = dNext; dNext = (dNext + 1) % MAXD;
    side = -side;
    var ox = Math.cos(yaw) * 0.16 * side, oz = -Math.sin(yaw) * 0.16 * side;   // left / right foot
    d.on = true; d.age = 0; d.x = x + ox; d.y = y + 0.035; d.z = z + oz; d.yaw = yaw; d.m = side; d.sz = 0.86 + Math.random() * 0.3;
    place(i, 1);
  }
  function place(i, k) {
    var d = data[i];
    tE.set(0, d.yaw + (d.m * 0.05), 0); tQ.setFromEuler(tE);
    tP.set(d.x, d.y, d.z); tS.set(0.34 * d.sz * d.m * k, 1, 0.78 * d.sz * k);
    tM.compose(tP, tQ, tS); decals.setMatrixAt(i, tM);
  }
  function clearDecals() {
    if (!decals) return;
    tS.set(0, 0, 0);
    for (var i = 0; i < MAXD; i++) { data[i].on = false; tM.compose(tP.set(0, -50, 0), tQ.identity(), tS); decals.setMatrixAt(i, tM); }
    decals.instanceMatrix.needsUpdate = true; lastStamp = null;
  }

  function findMimic() {
    var en = VA.enemies || [];
    for (var i = 0; i < en.length; i++) if (en[i].kind === 'mimic' && !en[i].dead) return en[i];
    return null;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.1, (now - last) / 1000); last = now;
    var active = VA.state && VA.state.playing && !VA.state.paused;
    var m = active ? findMimic() : null;
    var target = 0;
    if (forced >= 0) target = forced;
    else if (m && VA.mimicDist < 19) {
      var u = Math.max(0, Math.min(1, 1 - (VA.mimicDist - 3) / 16));
      target = Math.pow(u, 1.3) + (VA.mimicBehind ? 0.12 : 0);
      if (target > 1) target = 1;
    }
    if (active || forced >= 0) level += (target - level) * Math.min(1, dt * (target > level ? 2.6 : 0.55));
    if (level < 0.002 && target === 0) level = 0;
    VA.gore = level;
    if (level > 0.03 && VA.Blood && VA.Blood.wake) VA.Blood.wake();

    if (m && active) {
      // bloody boot prints along the path it replays
      var px = m.pos.x, pz = m.pos.z;
      if (!lastStamp) lastStamp = { x: px, z: pz };
      var dx = px - lastStamp.x, dz = pz - lastStamp.z, dd = Math.sqrt(dx * dx + dz * dz);
      if (dd > 8) lastStamp.x = px, lastStamp.z = pz;                 // it jumped (rewound): do not draw a long line
      else if (dd >= STRIDE) { stamp(px, m.pos.y, pz, Math.atan2(-dx, -dz)); lastStamp.x = px; lastStamp.z = pz; }
      // blood dripping off its hands while it is near
      dripT -= dt;
      if (dripT <= 0 && VA.mimicDist < 14 && VA.World && VA.World.spawnBurst) {
        dripT = 0.28 + Math.random() * 0.3;
        VA.World.spawnBurst(px, m.pos.y + 0.55, pz, 0x7a0610, 2);
      }
    }
    if (decals) {
      var dirty = false;
      for (var i = 0; i < MAXD; i++) {
        var d = data[i]; if (!d.on) continue;
        if (active) d.age += dt;
        if (d.age >= LIFE) { d.on = false; tS.set(0, 0, 0); tM.compose(tP.set(0, -50, 0), tQ.identity(), tS); decals.setMatrixAt(i, tM); dirty = true; continue; }
        if (d.age > LIFE - 3) { place(i, (LIFE - d.age) / 3); dirty = true; }   // dries up and shrinks away
      }
      if (dirty) decals.instanceMatrix.needsUpdate = true;
    }
  }
  requestAnimationFrame(frame);

  VA.bus.on('start', function () { level = 0; VA.gore = 0; forced = -1; clearDecals(); });
  VA.Gore = {
    level: function () { return level; },
    force: function (v) { forced = v; },                         // test / photo mode hook: -1 releases
    stamp: stamp, decals: function () { var n = 0; for (var i = 0; i < data.length; i++) if (data[i].on) n++; return n; },
    clear: clearDecals
  };
})();
