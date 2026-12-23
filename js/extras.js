/* Extras: bandage pickups, pet reactions + rage, cracked lens, low-health heartbeat,
   plush pet skins (K), flashlight horror mode (H), fluff pop on kills. */
(function () {
  'use strict';
  var VA = window.VA; if (!VA || !VA.bus) return;
  var hp = 1, maxHp = 150, kills = 0, T = 0, lastHealth = null;
  function playing() { return VA.state && VA.state.playing && !VA.state.paused && VA.Player && !VA.Player.dead; }
  function say(t, c) { var d = document.getElementById('xtToast'); if (!d) { d = document.createElement('div'); d.id = 'xtToast'; d.style.cssText = 'position:fixed;left:0;right:0;top:22%;text-align:center;pointer-events:none;z-index:6;font-family:Bungee,Impact,system-ui,sans-serif;font-size:clamp(14px,3vw,26px);letter-spacing:.12em;color:#fff;transition:opacity .2s;opacity:0;'; document.body.appendChild(d); } d.textContent = t; d.style.color = c || '#fff'; d.style.textShadow = '0 0 14px #000'; d.style.opacity = 1; clearTimeout(d._t); d._t = setTimeout(function () { d.style.opacity = 0; }, 1400); }

  /* ---------- audio: low-health heartbeat ---------- */
  var ac = null, beatT = 0;
  function beat() {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
      [0, 0.17].forEach(function (d, i) {
        var o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = i ? 48 : 58;
        g.gain.setValueAtTime(0.0001, ac.currentTime + d); g.gain.exponentialRampToValueAtTime(0.22, ac.currentTime + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + d + 0.2);
        o.connect(g); g.connect(ac.destination); o.start(ac.currentTime + d); o.stop(ac.currentTime + d + 0.25);
      });
    } catch (e) { /* audio unavailable */ }
  }

  /* ---------- cracked lens ---------- */
  var crack = document.createElement('canvas'); crack.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:4;opacity:0;transition:opacity .5s;';
  document.body.appendChild(crack); var crT = 0;
  function drawCrack() {
    crack.width = innerWidth; crack.height = innerHeight; var g = crack.getContext('2d'), cx = innerWidth * (.3 + Math.random() * .4), cy = innerHeight * (.3 + Math.random() * .4);
    g.strokeStyle = 'rgba(235,235,245,.75)'; g.lineWidth = 1.6;
    for (var i = 0; i < 11; i++) {
      var a = Math.random() * 6.283, x = cx, y = cy, len = 60 + Math.random() * 260; g.beginPath(); g.moveTo(x, y);
      for (var s = 0; s < 6; s++) { a += (Math.random() - .5) * .7; x += Math.cos(a) * len / 6; y += Math.sin(a) * len / 6; g.lineTo(x, y); }
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(cx, cy, 10, 0, 6.283); g.fill();
    crack.style.opacity = 1; crT = 3.2;
  }

  /* ---------- bandage pickups ---------- */
  var bands = [], bandT = 25;
  function makeBand() {
    if (!VA.scene || !window.THREE) return;
    var g = new THREE.Group(), cloth = new THREE.MeshStandardMaterial({ color: 0xf1ecee, roughness: .9, emissive: 0x333333 });
    var palm = new THREE.Mesh(new THREE.SphereGeometry(.28, 10, 8), cloth); palm.scale.set(1, .8, .7); g.add(palm);
    for (var i = -1.5; i <= 1.5; i++) { var f = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .28, 6), cloth); f.position.set(i * .11, .28, 0); g.add(f); }
    var cross = new THREE.Mesh(new THREE.BoxGeometry(.3, .08, .08), new THREE.MeshBasicMaterial({ color: 0xc4152f })); cross.position.z = .2; g.add(cross);
    var c2 = cross.clone(); c2.rotation.z = Math.PI / 2; g.add(c2);
    var a = Math.random() * 6.283, r = 6 + Math.random() * 22; g.position.set(Math.cos(a) * r, .9, Math.sin(a) * r); g.userData.y = .9; VA.scene.add(g); bands.push(g);
  }
  function clearBands() { bands.forEach(function (b) { VA.scene.remove(b); }); bands.length = 0; }
  function updateBands(dt) {
    bandT -= dt; if (bandT <= 0) { bandT = 28 + Math.random() * 14; if (bands.length < 2) makeBand(); }
    var P = VA.Player;
    for (var i = bands.length - 1; i >= 0; i--) {
      var b = bands[i]; b.rotation.y += dt * 1.6; b.position.y = b.userData.y + Math.sin(T * 3 + i) * .12;
      var dx = b.position.x - P.pos.x, dz = b.position.z - P.pos.z;
      if (dx * dx + dz * dz < 1.6 * 1.6) { VA.scene.remove(b); bands.splice(i, 1); if (P.heal) P.heal(30); if (VA.Blood) VA.Blood.clear(); crack.style.opacity = 0; say('BANDAGED +30', '#f1ecee'); }
    }
  }

  /* ---------- pet reactions, rage, skins ---------- */
  var skinOn = false, skinMap = [[0x050408, 0xe9e4e6], [0x0c0a10, 0xf0ecee], [0xd9d2d6, 0x15121a], [0x6e5566, 0xa0121f], [0x120a18, 0x3a0a10], [0x1d1126, 0x5a1420]];
  function applySkin() {
    var d = VA.Pets && VA.Pets.debug && VA.Pets.debug(); if (!d || !d.fuzzo) return;
    [d.fuzzo.root, d.gawker.root].forEach(function (r) { r.traverse(function (o) {
      var m = o.material; if (!m || !m.color) return;
      var hx = m.userData.orig != null ? m.userData.orig : (m.userData.orig = m.color.getHex());
      for (var i = 0; i < skinMap.length; i++) if (skinMap[i][0] === hx) { m.color.setHex(skinOn ? skinMap[i][1] : hx); break; }
    }); });
  }
  function petReact(dt) {
    var d = VA.Pets && VA.Pets.debug && VA.Pets.debug(); if (!d || !d.fuzzo) return;
    var low = hp < .4;
    var fs = d.fuzzo.root.scale, tgt = low ? 0.9 : 1.15; fs.setScalar(fs.x + (tgt - fs.x) * Math.min(1, dt * 4));
    if (low) { var w = 1 + Math.sin(T * 6) * .08; d.gawker.root.scale.setScalar(1.08 * w); } else d.gawker.root.scale.setScalar(1);
    if (VA.mimicBehind && !petReact.warned) { petReact.warned = true; say('THE PETS ARE STARING BEHIND YOU', '#ff6b7a'); }
    if (!VA.mimicBehind) petReact.warned = false;
  }

  /* ---------- flashlight horror (H) ---------- */
  var dark = document.createElement('canvas'); dark.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:3;display:none;';
  document.body.appendChild(dark); var horror = false, tmp = null;
  function drawDark() {
    var w = dark.width = innerWidth >> 1, h = dark.height = innerHeight >> 1, g = dark.getContext('2d');
    g.fillStyle = 'rgba(0,0,0,.93)'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-out';
    function hole(x, y, r, a) { var gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(0,0,0,' + a + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); }
    hole(w / 2, h / 2, h * .55, 1);
    var d = VA.Pets && VA.Pets.debug && VA.Pets.debug();
    if (d && d.fuzzo && VA.camera) {
      tmp = tmp || new THREE.Vector3();
      [[d.fuzzo.root, 1.4, .8], [d.gawker.root, 2.1, 1]].forEach(function (p) {
        tmp.set(p[0].position.x, p[1], p[0].position.z).project(VA.camera);
        if (tmp.z < 1) hole((tmp.x * .5 + .5) * w, (-tmp.y * .5 + .5) * h, h * .16, p[2]);
      });
      (VA.enemies || []).forEach(function (e) { if (!e.pos) return; tmp.set(e.pos.x, e.pos.y + (e.height || 1.5) * .8, e.pos.z).project(VA.camera); if (tmp.z < 1) hole((tmp.x * .5 + .5) * w, (-tmp.y * .5 + .5) * h, h * .07, .9); });
    }
    g.globalCompositeOperation = 'source-over';
  }

  /* ---------- events ---------- */
  VA.bus.on('health', function (cur, max) {
    maxHp = max || maxHp; hp = max ? cur / max : 1;
    if (lastHealth != null && lastHealth - cur >= 28) drawCrack();
    lastHealth = cur;
  });
  VA.bus.on('killed', function (x, y, z, pts) {
    if (VA.World && VA.World.spawnBurst && pts > 0) VA.World.spawnBurst(x, y + 1, z, 0xf2eef0, 8);
    if (pts > 0 && ++kills % 10 === 0 && VA.Pets) { VA.Pets.rage = 6; say('PETS GO FERAL', '#ffb347'); }
  });
  VA.bus.on('start', function () { kills = 0; lastHealth = null; hp = 1; bandT = 20; clearBands(); crack.style.opacity = 0; if (VA.Pets) VA.Pets.rage = 0; });
  VA.bus.on('gameover', function () { crack.style.opacity = 0; });
  addEventListener('keydown', function (e) {
    if (e.repeat) return;
    if (e.code === 'KeyK') { skinOn = !skinOn; applySkin(); say(skinOn ? 'PLUSH SKINS: ON' : 'PLUSH SKINS: OFF'); }
    if (e.code === 'KeyH') { horror = !horror; dark.style.display = horror ? 'block' : 'none'; if (horror) drawDark(); say(horror ? 'FLASHLIGHT MODE' : 'LIGHTS ON', '#ff6b7a'); }
  });

  var last = performance.now(), drawn = 0;
  (function loop(t) {
    var dt = Math.min(.1, (t - last) / 1000); last = t; T += dt;
    if (playing()) {
      updateBands(dt); petReact(dt);
      if (hp < .35) { beatT -= dt; if (beatT <= 0) { beatT = .5 + hp * 1.6; beat(); } }
      if (horror && (drawn += dt) > .05) { drawn = 0; drawDark(); }
    }
    if (crT > 0 && (crT -= dt) <= 0) crack.style.opacity = 0;
    requestAnimationFrame(loop);
  })(last);
  VA.Extras = { crack: drawCrack, spawnBandage: makeBand };
})();
