/* Story + progression (from the Mimic / offline PWA branch). You start alone; companions find you as you survive.
   Wave 2: PIP (the drone)   Wave 4: GAWKER   Wave 6: FUZZO   Wave 8 and 10: the Collector closes in. */
(function () {
  'use strict';
  var VA = window.VA; if (!VA || !VA.bus) return;
  var card = document.createElement('div');
  card.style.cssText = 'position:fixed;left:0;right:0;bottom:19%;z-index:6;pointer-events:none;text-align:center;opacity:0;transition:opacity .5s;font-family:Rajdhani,system-ui,sans-serif;padding:0 8%;';
  var who = document.createElement('div'), line = document.createElement('div');
  who.style.cssText = 'font-family:Bungee,Impact,system-ui,sans-serif;letter-spacing:.2em;font-size:clamp(12px,2.4vw,18px);margin-bottom:6px;';
  line.style.cssText = 'display:inline-block;max-width:760px;font-size:clamp(15px,2.6vw,22px);font-weight:600;line-height:1.35;color:#f1ecee;text-shadow:0 0 12px #000,0 0 3px #000;background:rgba(6,4,10,.55);padding:8px 16px;border-radius:6px;';
  card.appendChild(who); card.appendChild(line); document.body.appendChild(card);
  var timer = 0, typer = 0, queue = [], busy = false;
  function show(name, color, text, hold) {
    queue.push([name, color, text, hold || 4200]); if (!busy) next();
  }
  function next() {
    var q = queue.shift(); if (!q) { busy = false; return; } busy = true;
    who.textContent = q[0]; who.style.color = q[1]; line.textContent = ''; card.style.opacity = 1;
    var i = 0; clearInterval(typer);
    typer = setInterval(function () { line.textContent = q[2].slice(0, ++i); if (i >= q[2].length) clearInterval(typer); }, 22);
    clearTimeout(timer); timer = setTimeout(function () { card.style.opacity = 0; setTimeout(next, 600); }, q[3] + q[2].length * 22);
  }
  function toast(t, c) { var d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;right:0;top:26%;text-align:center;pointer-events:none;z-index:6;font-family:Bungee,Impact,system-ui,sans-serif;font-size:clamp(18px,4vw,34px);letter-spacing:.12em;color:' + c + ';text-shadow:0 0 18px #000;transition:opacity .6s;'; d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.style.opacity = 0; }, 1700); setTimeout(function () { d.remove(); }, 2400); }

  /* ---------- superboss: THE NIGHTWARDEN, holds THE LULLABELL ---------- */
  var sb = null, bell = null, bellT = 0, ac = null;
  function spawnSuper() {
    if (!VA.Enemies || !VA.Enemies.spawn) return;
    var e = VA.Enemies.spawn('toaster', { hp: 4500, size: 1.4, points: 20000 }, 0, -22);
    if (!e) return; sb = e; e.noWave = true; e.superboss = true;
    for (var i = 0; i < (e.mats || []).length; i++) { var m = e.mats[i]; if (m.emissive) { m.emissive.setHex(0xc4152f); m.emissiveIntensity = 0.45; } }
    toast('SUPERBOSS: THE NIGHTWARDEN', '#ff3b4e');
    show('THE NIGHTWARDEN', '#ff3b4e', 'It rattles the Lullabell on its belt. Every time it rings, your friends sleep deeper. Kill it and take the bell.', 4200);
  }
  function chime() {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
      [880, 1318, 1760, 2093].forEach(function (f, i) { var o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f; var t = ac.currentTime + i * 0.12;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 1.7); });
    } catch (e) { /* audio unavailable */ }
  }
  function dropBell(x, z) {
    if (bell || !VA.scene) return;
    var g = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: 0xe8d9a0, roughness: 0.35, metalness: 0.6, emissive: 0xffd77a, emissiveIntensity: 0.55 });
    var prof = [[0.02, 0.5], [0.1, 0.46], [0.19, 0.36], [0.27, 0.16], [0.33, 0.0], [0.3, -0.02], [0.0, -0.02]].map(function (p) { return new THREE.Vector2(p[0], p[1]); });
    g.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 20), gold));
    var clap = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), gold); clap.position.y = -0.08; g.add(clap);
    var ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 6, 12), gold); ring.position.y = 0.55; g.add(ring);
    var crack = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.3, 0.012), new THREE.MeshBasicMaterial({ color: 0x20141a })); crack.position.set(0.14, 0.22, 0.26); crack.rotation.z = -0.35; g.add(crack);
    var glow = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); glow.position.y = 0.2; g.add(glow);
    g.scale.setScalar(1.5); g.position.set(x, 1.1, z); g.userData.base = 1.1; VA.scene.add(g); bell = g;
    toast('THE LULLABELL DROPS', '#ffe9a0'); show('THE LULLABELL', '#ffe9a0', 'A cracked brass bell, still warm. Pick it up.', 3200);
  }
  function awakenNow() {
    VA.scene.remove(bell); bell = null; chime();
    if (VA.Pets) VA.Pets.awaken();
    var f = document.createElement('div'); f.style.cssText = 'position:fixed;inset:0;background:#fff3c8;opacity:.75;z-index:7;pointer-events:none;transition:opacity 1.4s;'; document.body.appendChild(f); requestAnimationFrame(function () { f.style.opacity = 0; }); setTimeout(function () { f.remove(); }, 1600);
    toast('THEY ARE AWAKE', '#ffe9a0');
    show('THE LULLABELL', '#ffe9a0', 'The bell rings once and everything asleep in these walls opens its eyes, including your friends. Fuzzo\u2019s ROAR [Z] and Gawker\u2019s STARE [B] are awake.', 5200);
  }
  var lastT = performance.now();
  (function loop(t) {
    var dt = Math.min(0.1, (t - lastT) / 1000); lastT = t; bellT += dt;
    if (sb && (sb.dead || sb.hp <= 0)) { dropBell(sb.pos.x, sb.pos.z); sb = null; }
    if (bell && VA.state && VA.state.playing && VA.Player) {
      var P = VA.Player.pos, dx = P.x - bell.position.x, dz = P.z - bell.position.z, d = Math.sqrt(dx * dx + dz * dz);
      bell.rotation.y += dt * 1.8; bell.position.y = bell.userData.base + Math.sin(bellT * 2.4) * 0.15;
      if (d < 9 && d > 0.01) { var k = Math.min(1, dt * 1.6); bell.position.x += dx * k; bell.position.z += dz * k; }
      if (d < 1.7) awakenNow();
    }
    requestAnimationFrame(loop);
  })(lastT);

  var done = {};
  var BEATS = {
    2: function () {
      VA.Player.droneOwned = true; toast('PIP ONLINE', '#ffd23f');
      show('PIP', '#ffd23f', 'A dead maintenance drone reboots in the rubble. It scans you, beeps once, and decides you are worth following. Press F to pat it.');
    },
    4: function () {
      if (VA.Pets) VA.Pets.unlock('gawker'); toast('GAWKER JOINS', '#ff4a5a');
      show('GAWKER', '#ff4a5a', 'Something has been staring at you from the dark since wave one. Now it walks beside you, eyes half shut. It attacks on its own, but its STARE is still asleep.');
    },
    6: function () {
      if (VA.Pets) VA.Pets.unlock('fuzzo'); toast('FUZZO JOINS', '#ffb347');
      show('FUZZO', '#ffb347', 'A grinning thing, stitched together and left behind, climbs out of the wreckage and decides you are its person. It fights beside you, but its ROAR is asleep too. Something in this place can wake them.');
    },
    8: function () {
      show('THE COLLECTOR', '#c4152f', 'Your footsteps are already in my collection. My Nightwarden keeps the Lullabell. Come and take it, if your little friends can ever wake.', 5200);
      if (!(VA.Pets && VA.Pets.isAwake()) && !sb) spawnSuper();
    },
    10: function () { show('THE COLLECTOR', '#c4152f', 'Bring me the pets, little vanguard. I have lost so many.', 5200); }
  };
  VA.bus.on('start', function () {
    if (bell) { VA.scene.remove(bell); bell = null; } sb = null;
    done = {}; queue.length = 0; busy = false; clearTimeout(timer); card.style.opacity = 0;
    VA.Player.droneOwned = false;
    show('THE ARENA', '#d9d3d6', 'Nobody told you the walls were hungry. You came alone. Stay alive, and you might not leave that way.', 3800);
  });
  VA.bus.on('wave', function (n) {
    var b = BEATS[n]; if (b && !done[n]) { done[n] = true; b(); }
    // fallback for modes that skip numbers: unlock anything earlier that was missed
    for (var k in BEATS) if (+k < n && !done[k] && +k <= 6) { done[k] = true; BEATS[k](); }
  });
  VA.bus.on('gameover', function () { queue.length = 0; card.style.opacity = 0; });
  VA.Progression = { beats: BEATS, spawnSuper: spawnSuper, dropBell: dropBell };
})();
