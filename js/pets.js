/* Pets: FUZZO (striped fuzz monster) and GAWKER (stalk-neck eyeball).
   Both follow the player, attack on their own and give a passive plus an active skill.
   FUZZO  - passive Thick Fur (slow shield regen), attack Pounce (leap + claw slam), skill V = ROAR (stun nearby)
   GAWKER - passive Third Eye (+12% move speed), attack Gaze (red beam), skill B = STARE (freeze + damage in front) */
(function () {
  'use strict';
  var VA = window.VA, P, scene, T = 0;
  var built = false, fuzzo = null, gawker = null, beam = null, rings = [];
  var hud = null, toast = null, toastUntil = 0;
  var roarCd = 0, stareCd = 0, ROAR_CD = 14, STARE_CD = 16;
  var shieldAcc = 0, tick = 0;

  function mat(hex, rough, em) {
    return new THREE.MeshStandardMaterial({ color: hex, roughness: rough == null ? 0.9 : rough, metalness: 0.0, emissive: em || 0x000000 });
  }
  function ol(m) { try { if (VA.addOutline) VA.addOutline(m, 0.014); } catch (e) { /* ignore */ } }
  function mesh(parent, geo, material, x, y, z, noOutline) {
    var m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z); m.castShadow = true;
    if (!noOutline) ol(m);
    parent.add(m); return m;
  }
  function limb(parent, r, len, material, x, y, z) {
    var g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
    var m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.9, len, 8), material);
    m.position.y = -len / 2; m.castShadow = true; g.add(m); ol(m);
    return g;
  }
  function furShell(parent, count, rad, sy, hex, len) {
    var geo = new THREE.ConeBufferGeometry(len * 0.22, len, 4);
    geo.translate(0, len / 2, 0);
    var im = new THREE.InstancedMesh(geo, mat(hex, 1), count);
    var d = new THREE.Object3D(), v = new THREE.Vector3();
    for (var i = 0; i < count; i++) {
      v.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize();
      d.position.set(v.x * rad, v.y * rad * sy, v.z * rad);
      d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
      d.scale.setScalar(0.7 + Math.random() * 0.6);
      d.updateMatrix(); im.setMatrixAt(i, d.matrix);
    }
    parent.add(im); return im;
  }
  function veinTexture() {
    var c = document.createElement('canvas'); c.width = 128; c.height = 64;
    var g = c.getContext('2d'); g.fillStyle = '#efe6e2'; g.fillRect(0, 0, 128, 64);
    g.strokeStyle = '#c4202a'; g.lineWidth = 1.2;
    for (var i = 0; i < 46; i++) {
      var x = Math.random() * 128, y = Math.random() * 64;
      g.beginPath(); g.moveTo(x, y);
      for (var k = 0; k < 4; k++) { x += (Math.random() - 0.5) * 22; y += (Math.random() - 0.5) * 14; g.lineTo(x, y); }
      g.stroke();
    }
    return new THREE.CanvasTexture(c);
  }

  // ------------------------------------------------------------------ FUZZO
  function buildFuzzo() {
    var root = new THREE.Group(), fur = mat(0x050408, 1), white = mat(0xf2eef0, 0.5), band = mat(0xd9d2d6, 1);
    var u = { root: root, legs: [], arms: [] };
    var body = new THREE.Group(); body.position.y = 0.85; root.add(body); u.body = body;
    var torso = mesh(body, new THREE.SphereGeometry(0.42, 14, 10), fur, 0, 0, 0, true); torso.scale.set(1, 1.1, 0.9);
    furShell(body, 90, 0.42, 1.1, 0x0c0a10, 0.12);
    for (var i = 0; i < 3; i++) {
      var s = mesh(body, new THREE.BoxGeometry(0.5, 0.05, 0.03), band, -0.02 + i * 0.03, 0.18 - i * 0.16, 0.36 - i * 0.02, true);
      s.rotation.z = 0.55; s.scale.x = 1 - i * 0.15;
    }
    var grin = mesh(body, new THREE.BoxGeometry(0.46, 0.11, 0.04), white, 0, -0.14, 0.385, true);
    for (var t = -3; t <= 3; t++) mesh(body, new THREE.BoxGeometry(0.008, 0.11, 0.045), mat(0x222222), t * 0.06, -0.14, 0.388, true);
    u.grin = grin;
    var head = new THREE.Group(); head.position.set(0, 0.5, 0.1); body.add(head); u.head = head;
    u.eyes = [];
    for (var sgn = -1; sgn <= 1; sgn += 2) {
      var eye = mesh(head, new THREE.SphereGeometry(0.2, 14, 10), white, sgn * 0.17, 0.05, 0.1, true);
      var pup = mesh(eye, new THREE.SphereGeometry(0.06, 8, 6), mat(0x050505, 0.3), -sgn * 0.02, 0, 0.18, true);
      u.eyes.push(eye);
    }
    for (var a = -1; a <= 1; a += 2) {
      var arm = limb(body, 0.1, 0.5, fur, a * 0.5, 0.18, 0); arm.rotation.z = a * 0.2; u.arms.push(arm);
      var wr = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.05, 8), band); wr.position.y = -0.22; arm.add(wr);
      var leg = limb(root, 0.12, 0.55, fur, a * 0.2, 0.6, 0); u.legs.push(leg);
      var lb = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.05, 8), band); lb.position.y = -0.2; leg.add(lb);
      var foot = mesh(leg, new THREE.SphereGeometry(0.16, 8, 6), fur, 0, -0.55, 0.06, true); foot.scale.set(1, 0.55, 1.3);
    }
    root.scale.setScalar(1.15); root.visible = false; scene.add(root);
    u.pos = new THREE.Vector3(); u.leapT = -1; u.leapFrom = new THREE.Vector3(); u.leapTo = new THREE.Vector3(); u.cd = 1.5; u.roar = 0;
    u.target = null; u.yaw = 0;
    return u;
  }

  // ------------------------------------------------------------------ GAWKER
  function buildGawker() {
    var root = new THREE.Group(), skin = mat(0x6e5566, 0.6), eyeTex = veinTexture();
    var u = { root: root, legs: [], arms: [] };
    var spine = new THREE.Group(); spine.position.y = 0.55; root.add(spine); u.spine = spine;
    // tall tapered neck
    var neck = mesh(spine, new THREE.CylinderGeometry(0.13, 0.26, 1.5, 10), skin, 0, 0.75, 0); u.neck = neck;
    var bridge = mesh(spine, new THREE.BoxGeometry(0.5, 0.1, 0.12), skin, 0, 1.5, 0, true);
    u.eyes = [];
    var eyeGroup = new THREE.Group(); eyeGroup.position.set(0, 1.62, 0); spine.add(eyeGroup); u.eyeGroup = eyeGroup;
    for (var s = -1; s <= 1; s += 2) {
      var eye = mesh(eyeGroup, new THREE.SphereGeometry(0.21, 16, 12), new THREE.MeshStandardMaterial({ map: eyeTex, roughness: 0.25 }), s * 0.2, 0, 0, true);
      mesh(eye, new THREE.SphereGeometry(0.09, 10, 8), mat(0x050507, 0.15), 0, 0, 0.17, true);
      u.eyes.push(eye);
    }
    // arms raised to the eyes
    for (var a = -1; a <= 1; a += 2) {
      var up = limb(spine, 0.045, 0.7, skin, a * 0.15, 1.2, 0); up.rotation.z = a * 0.9; up.rotation.x = 0; u.arms.push(up);
    }
    // fuzzy skirt + teeth grin
    var skirt = new THREE.Group(); skirt.position.y = 0.1; spine.add(skirt); u.skirt = skirt;
    var ball = mesh(skirt, new THREE.SphereGeometry(0.42, 14, 10), mat(0x120a18, 1), 0, 0, 0, true); ball.scale.set(1, 0.7, 1);
    furShell(skirt, 110, 0.42, 0.7, 0x1d1126, 0.2);
    var teeth = mesh(skirt, new THREE.BoxGeometry(0.42, 0.13, 0.05), mat(0xcfc8b8, 0.5), 0, 0.05, 0.385, true);
    for (var t = -4; t <= 4; t++) mesh(skirt, new THREE.BoxGeometry(0.008, 0.13, 0.055), mat(0x332b2b), t * 0.045, 0.05, 0.39, true);
    u.teeth = teeth;
    for (var l = -1; l <= 1; l += 2) {
      var leg = limb(root, 0.06, 0.62, skin, l * 0.17, 0.62, 0); u.legs.push(leg);
      var f = mesh(leg, new THREE.SphereGeometry(0.1, 8, 6), skin, 0, -0.62, 0.07, true); f.scale.set(1, 0.5, 1.5);
    }
    root.scale.setScalar(1.0); root.visible = false; scene.add(root);
    u.pos = new THREE.Vector3(); u.yaw = 0; u.stare = 0; u.target = null; u.tickT = 0;
    return u;
  }

  function ringFx(x, y, z, hex, maxR, life) {
    var m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 36), new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    m.rotation.x = Math.PI / 2; m.position.set(x, y, z); m.scale.setScalar(0.2);
    scene.add(m); rings.push({ m: m, t: 0, life: life, maxR: maxR });
  }

  function build() {
    if (built || !VA.scene || !window.THREE) return;
    scene = VA.scene; P = VA.Player;
    fuzzo = buildFuzzo(); gawker = buildGawker();
    var bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3));
    beam = new THREE.Line(bg, new THREE.LineBasicMaterial({ color: 0xff2a3a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, fog: false, depthWrite: false }));
    beam.frustumCulled = false; beam.visible = false; scene.add(beam);
    makeHud(); built = true; resetPets();
  }

  function resetPets() {
    if (!built) return;
    var p = P.pos;
    fuzzo.pos.set(p.x - 2, 0, p.z + 1.5); gawker.pos.set(p.x + 2, 0, p.z + 1.5);
    fuzzo.leapT = -1; fuzzo.cd = 2; gawker.stare = 0; roarCd = 5; stareCd = 5; shieldAcc = 0; tick = 0;
    P.petSpeed = 1.12;
  }

  // ------------------------------------------------------------------ HUD
  function makeHud() {
    hud = document.createElement('div');
    hud.style.cssText = 'position:fixed;left:12px;bottom:92px;display:none;gap:8px;z-index:5;font-family:Rajdhani,system-ui,sans-serif;';
    function badge(key, name, color, fn) {
      var b = document.createElement('div');
      b.style.cssText = 'position:relative;min-width:84px;padding:6px 10px;border:2px solid ' + color + ';border-radius:8px;background:rgba(8,6,16,.72);color:#fff;font-weight:700;font-size:14px;letter-spacing:.06em;overflow:hidden;cursor:pointer;user-select:none;touch-action:manipulation;';
      var fill = document.createElement('div');
      fill.style.cssText = 'position:absolute;left:0;top:0;bottom:0;width:0;background:' + color + ';opacity:.4;';
      var txt = document.createElement('div'); txt.style.cssText = 'position:relative;'; txt.textContent = '[' + key + '] ' + name;
      b.appendChild(fill); b.appendChild(txt);
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); fn(); });
      b.fill = fill; b.txt = txt; hud.appendChild(b); return b;
    }
    hud.roar = badge('V', 'ROAR', '#ff9f43', roar);
    hud.stare = badge('B', 'STARE', '#ff3b4e', stare);
    document.body.appendChild(hud);
    toast = document.createElement('div');
    toast.style.cssText = 'position:fixed;left:0;right:0;top:30%;text-align:center;pointer-events:none;z-index:6;opacity:0;font-family:Bungee,Impact,system-ui,sans-serif;font-size:clamp(18px,4vw,34px);letter-spacing:.12em;color:#fff;text-shadow:0 0 16px #000,0 0 22px currentColor;transition:opacity .15s;';
    document.body.appendChild(toast);
  }
  function say(t, color) { toast.textContent = t; toast.style.color = color; toast.style.opacity = 1; toastUntil = performance.now() + 900; }

  // ------------------------------------------------------------------ skills
  function liveEnemies() { return VA.enemies || []; }
  function playing() { return !!(VA.state && VA.state.playing && !VA.state.paused) && P && !P.dead; }
  function hit(e, dmg) {
    var hy = e.pos.y + (e.height || 1.5) * 0.55;
    try { e.takeDamage(dmg, new THREE.Vector3(e.pos.x, hy, e.pos.z)); } catch (err) { /* ignore */ }
    return hy;
  }
  function stunE(e, s) { e.stun = Math.max(e.stun || 0, s); }

  function roar() {
    if (!built || !playing() || roarCd > 0) return;
    roarCd = ROAR_CD; fuzzo.roar = 0.6; fuzzo.leapT = -1;
    var l = liveEnemies(), n = 0;
    for (var i = 0; i < l.length; i++) {
      var e = l[i]; if (!e || e.dead || !e.pos) continue;
      var dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z;
      if (dx * dx + dz * dz < 10 * 10) { stunE(e, 3); hit(e, 25); n++; if (VA.World && VA.World.spawnBurst) VA.World.spawnBurst(e.pos.x, e.pos.y + 1, e.pos.z, 0xffb347, 6); }
    }
    ringFx(P.pos.x, 0.2, P.pos.z, 0xffa63d, 10, 0.55);
    say('FUZZO ROARS!', '#ffb347');
  }
  function stare() {
    if (!built || !playing() || stareCd > 0) return;
    stareCd = STARE_CD; gawker.stare = 0.8;
    var fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), l = liveEnemies();
    for (var i = 0; i < l.length; i++) {
      var e = l[i]; if (!e || e.dead || !e.pos) continue;
      var dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
      if (d < 28 && (dx * fx + dz * fz) / d > 0.45) { stunE(e, 3.5); var hy = hit(e, 60); if (VA.World && VA.World.spawnBurst) VA.World.spawnBurst(e.pos.x, hy, e.pos.z, 0xff2a3a, 10); }
    }
    ringFx(gawker.pos.x, 1.6, gawker.pos.z, 0xff2a3a, 6, 0.5);
    say('GAWKER STARES!', '#ff4a5a');
  }

  function nearest(from, range, skipMimic) {
    var l = liveEnemies(), best = null, bd = range * range;
    for (var i = 0; i < l.length; i++) {
      var e = l[i]; if (!e || e.dead || !e.pos) continue;
      var dx = e.pos.x - from.x, dz = e.pos.z - from.z, d2 = dx * dx + dz * dz;
      if (d2 < bd) { bd = d2; best = e; }
    }
    return best;
  }
  function follow(u, ox, oz, dt, speed) {
    var sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
    var tx = P.pos.x + cy * ox - sy * oz, tz = P.pos.z + sy * ox + cy * oz;
    var dx = tx - u.pos.x, dz = tz - u.pos.z, d = Math.sqrt(dx * dx + dz * dz), mv = 0;
    if (d > 0.4) {
      var step = Math.min(d, (d > 8 ? 26 : speed + d * 1.2) * dt);
      u.pos.x += dx / d * step; u.pos.z += dz / d * step; mv = Math.min(1, step / dt / 6);
      if (!u.target) u.yaw = Math.atan2(dx, dz);
    }
    u.pos.x = Math.max(-39, Math.min(39, u.pos.x)); u.pos.z = Math.max(-39, Math.min(39, u.pos.z));
    return mv;
  }
  function face(u, x, z, dt) {
    var want = Math.atan2(x - u.pos.x, z - u.pos.z), df = Math.atan2(Math.sin(want - u.yaw), Math.cos(want - u.yaw));
    u.yaw += df * Math.min(1, dt * 10);
  }

  // ------------------------------------------------------------------ update
  function updateFuzzo(dt) {
    var u = fuzzo, mv = 0, gy = P.pos.y > 0.05 ? 0 : 0;
    u.cd -= dt; u.roar = Math.max(0, u.roar - dt);
    if (u.leapT >= 0) {
      u.leapT += dt / 0.55;
      var k = Math.min(1, u.leapT);
      u.pos.x = u.leapFrom.x + (u.leapTo.x - u.leapFrom.x) * k; u.pos.z = u.leapFrom.z + (u.leapTo.z - u.leapFrom.z) * k;
      u.y = Math.sin(Math.PI * k) * 2.2;
      if (u.target && u.target.pos) face(u, u.target.pos.x, u.target.pos.z, dt);
      if (u.leapT >= 1) {
        u.leapT = -1; u.y = 0; u.cd = 2.2 / ((Pets.rage || 0) > 0 ? 2 : 1);
        var l = liveEnemies();
        for (var i = 0; i < l.length; i++) {
          var e = l[i]; if (!e || e.dead || !e.pos) continue;
          var dx = e.pos.x - u.pos.x, dz = e.pos.z - u.pos.z;
          if (dx * dx + dz * dz < 2.4 * 2.4) { var hy = hit(e, 38); stunE(e, 0.5); if (VA.World && VA.World.spawnBurst) VA.World.spawnBurst(e.pos.x, hy, e.pos.z, 0xf2eef0, 10); }
        }
        ringFx(u.pos.x, 0.15, u.pos.z, 0xffffff, 2.4, 0.3);
        u.target = null;
      }
    } else {
      u.y = 0;
      var tg = nearest(u.pos, 13);
      if (tg && u.cd <= 0) {
        u.target = tg; u.leapT = 0; u.leapFrom.copy(u.pos);
        // land a little in front of the target so the slam centre hits it
        var ax = tg.pos.x - u.pos.x, az = tg.pos.z - u.pos.z, al = Math.sqrt(ax * ax + az * az) || 1;
        u.leapTo.set(tg.pos.x - ax / al * 0.8, 0, tg.pos.z - az / al * 0.8);
      } else {
        u.target = tg && tg.pos && Math.hypot(tg.pos.x - u.pos.x, tg.pos.z - u.pos.z) < 5 ? tg : null;
        mv = follow(u, -2.0, 1.4, dt, 8);
        if (u.target) face(u, u.target.pos.x, u.target.pos.z, dt);
      }
    }
    var r = u.root, ph = T * 9;
    r.position.set(u.pos.x, u.y || 0, u.pos.z); r.rotation.y = u.yaw;
    var sw = Math.sin(ph) * 0.7 * mv, air = u.leapT >= 0;
    u.legs[0].rotation.x = air ? -0.9 : sw; u.legs[1].rotation.x = air ? 0.5 : -sw;
    u.arms[0].rotation.x = air ? -2.4 : -sw * 0.8; u.arms[1].rotation.x = air ? -2.4 : sw * 0.8;
    var roarK = u.roar > 0 ? Math.sin(u.roar / 0.6 * Math.PI) : 0;
    u.body.position.y = 0.85 + Math.abs(Math.sin(ph)) * 0.08 * mv + roarK * 0.12;
    u.body.scale.setScalar(1 + roarK * 0.35);
    u.grin.scale.y = 1 + roarK * 2.2;
    u.eyes[0].scale.setScalar(1 + roarK * 0.3); u.eyes[1].scale.setScalar(1 + roarK * 0.3);
    u.head.rotation.z = Math.sin(T * 2) * 0.05;
  }

  function updateGawker(dt) {
    var u = gawker, mv = follow(u, 2.1, 1.6, dt, 8);
    u.stare = Math.max(0, u.stare - dt);
    var tg = nearest(u.pos, 22);
    u.target = tg;
    var r = u.root, ph = T * 8;
    if (tg) face(u, tg.pos.x, tg.pos.z, dt);
    r.position.set(u.pos.x, 0, u.pos.z); r.rotation.y = u.yaw;
    var sw = Math.sin(ph) * 0.55 * mv;
    u.legs[0].rotation.x = sw; u.legs[1].rotation.x = -sw;
    u.spine.position.y = 0.55 + Math.abs(Math.sin(ph)) * 0.05 * mv;
    u.neck.rotation.z = Math.sin(T * 1.6) * 0.06; u.eyeGroup.rotation.z = u.neck.rotation.z * 0.6;
    var sk = u.stare > 0 ? Math.sin(u.stare / 0.8 * Math.PI) : 0;
    u.eyes[0].scale.setScalar(1 + sk * 0.9); u.eyes[1].scale.setScalar(1 + sk * 0.9);
    u.arms[0].rotation.z = 0.9 + Math.sin(T * 3) * 0.05; u.arms[1].rotation.z = -0.9 - Math.sin(T * 3.3) * 0.05;
    // Gaze beam: continuous damage ticks
    if (tg && playing()) {
      var ex = u.pos.x - Math.sin(-u.yaw + Math.PI) * 0, ey = 0.55 + 1.62 * 1.0;
      var bp = beam.geometry.attributes.position, hy = tg.pos.y + (tg.height || 1.5) * 0.55;
      bp.setXYZ(0, u.pos.x, ey, u.pos.z); bp.setXYZ(1, tg.pos.x, hy, tg.pos.z); bp.needsUpdate = true;
      beam.visible = true; beam.material.opacity = 0.65 + Math.sin(T * 40) * 0.3;
      u.tickT += dt;
      if (u.tickT >= ((Pets.rage || 0) > 0 ? 0.125 : 0.25)) { u.tickT = 0; hit(tg, 4.5); if (VA.World && VA.World.spawnBurst) VA.World.spawnBurst(tg.pos.x, hy, tg.pos.z, 0xff2a3a, 2); }
    } else beam.visible = false;
  }

  function updateHud() {
    if (!hud) return;
    hud.style.display = playing() ? 'flex' : 'none';
    var a = hud.roar, b = hud.stare;
    a.fill.style.width = (roarCd > 0 ? (1 - roarCd / ROAR_CD) : 1) * 100 + '%';
    b.fill.style.width = (stareCd > 0 ? (1 - stareCd / STARE_CD) : 1) * 100 + '%';
    a.style.opacity = roarCd > 0 ? 0.6 : 1; b.style.opacity = stareCd > 0 ? 0.6 : 1;
    a.txt.textContent = '[V] ROAR' + (roarCd > 0 ? ' ' + Math.ceil(roarCd) : '');
    b.txt.textContent = '[B] STARE' + (stareCd > 0 ? ' ' + Math.ceil(stareCd) : '');
    if (toastUntil && performance.now() > toastUntil) { toast.style.opacity = 0; toastUntil = 0; }
  }

  var Pets = VA.Pets = {};
  Pets.update = function (dt) {
    if (!built) build();
    if (!built) return;
    T += dt; if (Pets.rage > 0) Pets.rage = Math.max(0, Pets.rage - dt);
    var on = playing();
    fuzzo.root.visible = gawker.root.visible = on;
    if (!on) { beam.visible = false; updateHud(); return; }
    roarCd = Math.max(0, roarCd - dt); stareCd = Math.max(0, stareCd - dt);
    updateFuzzo(dt); updateGawker(dt);
    // Thick Fur: +1.5 shield per second up to 25
    if (P.shield < 25) {
      shieldAcc += dt * 1.5;
      if (shieldAcc >= 1) { var add = Math.floor(shieldAcc); shieldAcc -= add; P.shield = Math.min(25, (P.shield || 0) + add); if (VA.bus && VA.bus.emit) VA.bus.emit('shield', P.shield, P.maxShield || 50); }
    }
    for (var i = rings.length - 1; i >= 0; i--) {
      var r = rings[i]; r.t += dt; var k = r.t / r.life;
      if (k >= 1) { scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); rings.splice(i, 1); continue; }
      r.m.scale.setScalar(0.2 + k * r.maxR); r.m.material.opacity = 0.9 * (1 - k);
    }
    updateHud();
  };

  window.addEventListener('keydown', function (e) {
    if (e.repeat) return;
    if (e.code === 'KeyV') roar(); else if (e.code === 'KeyB') stare();
  });
  if (VA.bus && VA.bus.on) {
    VA.bus.on('start', function () { if (built) resetPets(); });
    VA.bus.on('gameover', function () { if (built) { fuzzo.root.visible = gawker.root.visible = false; beam.visible = false; if (hud) hud.style.display = 'none'; } });
  }
  Pets.roar = roar; Pets.stare = stare;
  Pets.debug = function () { return { fuzzo: fuzzo, gawker: gawker }; };
})();
