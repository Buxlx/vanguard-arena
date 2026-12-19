/* Vanguard Arena - juice: procedural SFX, hit-stop, camera trauma, kill rings. */
(function () {
  'use strict';
  var VA = window.VA;
  if (!VA) return;
  var J = VA.Juice = {};
  var T = window.THREE;

  // ------------------------------------------------------------- time / hit-stop
  var timeScale = 1;
  var hitstop = 0;
  var slowmo = 0;
  var slowmoScale = 1;
  J.timeScale = function () { return timeScale; };
  J.scaleDt = function (dt) {
    if (hitstop > 0) { hitstop -= dt; if (hitstop < 0) hitstop = 0; timeScale = 0.05; return dt * timeScale; }
    if (slowmo > 0) { slowmo -= dt; if (slowmo < 0) slowmo = 0; timeScale = slowmoScale; return dt * timeScale; }
    timeScale = 1;
    return dt;
  };
  function addHitstop(sec) { if (sec > hitstop) hitstop = sec; }
  function addSlowmo(sec, scale) { slowmo = Math.max(slowmo, sec); slowmoScale = scale; }

  // ------------------------------------------------------------- camera trauma
  var trauma = 0;
  var shakeTime = 0;
  function addTrauma(amount) { trauma = Math.min(1, trauma + amount); }
  function noise1(t) { return Math.sin(t * 1.7) * 0.6 + Math.sin(t * 4.3 + 1.3) * 0.3 + Math.sin(t * 9.7 + 2.1) * 0.1; }
  J.update = function (dt) {
    // decay trauma with real dt so feel stays stable under hitstop
    trauma = Math.max(0, trauma - dt * 1.5);
    shakeTime += dt * (8 + trauma * 18);
  };
  J.applyCamera = function (cam, dt) {
    if (!cam || trauma <= 0.001) return;
    var t = trauma * trauma;
    var a = t * 0.055;
    var r = t * 0.018;
    cam.position.x += noise1(shakeTime + 10) * a;
    cam.position.y += noise1(shakeTime + 30) * a * 0.7;
    cam.position.z += noise1(shakeTime + 50) * a;
    cam.rotation.z += noise1(shakeTime + 70) * r;
    cam.rotation.x += noise1(shakeTime + 90) * r * 0.35;
    cam.rotation.y += noise1(shakeTime + 110) * r * 0.25;
  };

  // ------------------------------------------------------------- audio
  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null;
  var master = null;
  var noiseBuf = null;
  var unlocked = false;
  function ensureAudio() {
    if (!AC) return null;
    if (!ctx) {
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.4;
        master.connect(ctx.destination);
        // white noise buffer
        var len = Math.floor(ctx.sampleRate * 0.4);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        var d = noiseBuf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { ctx = null; master = null; }
    }
    return ctx;
  }
  function unlock() {
    var c = ensureAudio();
    if (!c) return;
    if (c.state === 'suspended') { try { c.resume(); } catch (e) { /* ignore */ } }
    unlocked = true;
  }
  function now() { return ctx ? ctx.currentTime : 0; }
  function env(gain, t, a, d, peak, end) {
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peak, t + a);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, end || 0.0001), t + a + d);
  }
  function osc(type, freq, t, dur, vol, slideTo) {
    if (!ctx || !master) return;
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    env(g, t, 0.005, Math.max(0.02, dur - 0.005), vol, 0.0001);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(t, dur, vol, hp, lp) {
    if (!ctx || !master || !noiseBuf) return;
    var src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    var g = ctx.createGain();
    var f = ctx.createBiquadFilter();
    f.type = hp ? 'highpass' : 'lowpass';
    f.frequency.value = hp || lp || 1200;
    if (hp && lp) {
      // simple band: use lowpass after highpass
      var f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = lp;
      src.connect(f); f.connect(f2); f2.connect(g);
    } else {
      src.connect(f); f.connect(g);
    }
    g.connect(master);
    env(g, t, 0.003, Math.max(0.03, dur - 0.003), vol, 0.0001);
    src.start(t); src.stop(t + dur + 0.02);
  }
  function thump(t, freq, dur, vol) {
    osc('sine', freq, t, dur, vol, Math.max(35, freq * 0.45));
    noise(t, Math.min(dur, 0.08), vol * 0.35, 80, 900);
  }

  var lastShot = 0;
  function sfxShot() {
    if (!ctx) return; var t = now(); if (t - lastShot < 0.03) return; lastShot = t;
    noise(t, 0.09, 0.13, 700, 5000);
    osc('sawtooth', 180, t, 0.08, 0.06, 60);
    thump(t, 90, 0.09, 0.1);
  }
  function sfxHit() {
    if (!ctx) return; var t = now();
    osc('square', 420, t, 0.05, 0.045, 220);
    noise(t, 0.04, 0.06, 900, 4000);
  }
  function sfxKill(big) {
    if (!ctx) return; var t = now();
    thump(t, big ? 75 : 120, big ? 0.22 : 0.14, big ? 0.2 : 0.12);
    noise(t, big ? 0.18 : 0.1, big ? 0.14 : 0.08, 120, 1800);
    osc('triangle', big ? 220 : 320, t, 0.12, 0.05, big ? 90 : 140);
  }
  function sfxPickup() {
    if (!ctx) return; var t = now();
    osc('sine', 660, t, 0.08, 0.07, 990);
    osc('sine', 990, t + 0.05, 0.1, 0.06, 1320);
  }
  function sfxDamage() {
    if (!ctx) return; var t = now();
    noise(t, 0.16, 0.16, 120, 1200);
    osc('sawtooth', 110, t, 0.14, 0.08, 45);
  }
  function sfxWave() {
    if (!ctx) return; var t = now();
    osc('triangle', 220, t, 0.18, 0.05, 440);
    osc('triangle', 330, t + 0.08, 0.18, 0.05, 660);
    osc('triangle', 440, t + 0.16, 0.24, 0.05, 880);
  }
  function sfxReload() {
    if (!ctx) return; var t = now();
    noise(t, 0.05, 0.05, 1200, 5000);
    osc('square', 260, t + 0.12, 0.04, 0.03, 180);
  }
  function sfxEmpty() {
    if (!ctx) return; var t = now();
    osc('square', 90, t, 0.04, 0.04, 70);
  }
  function sfxGameOver() {
    if (!ctx) return; var t = now();
    osc('triangle', 220, t, 0.35, 0.06, 70);
    osc('triangle', 165, t + 0.12, 0.4, 0.05, 55);
    osc('triangle', 110, t + 0.24, 0.6, 0.05, 40);
  }

  // ------------------------------------------------------------- kill rings (instanced)
  var ringGeo = null, ringMat = null, ringMesh = null;
  var RING_CAP = 24;
  var rings = []; // { life, maxLife, x,y,z, scale, color }
  var ringTmpMat = null;
  function buildRings() {
    if (!T || !VA.scene) return;
    if (ringMesh) return;
    ringGeo = new T.RingGeometry(0.6, 1.0, 40);
    ringMat = new T.ShaderMaterial({
      vertexShader: [
        'attribute float aLife;',
        'attribute vec3 instanceColor;',
        'varying float vLife;',
        'varying vec3 vICol;',
        'void main(){',
        '  vLife = aLife;',
        '  vICol = instanceColor;',
        '  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);',
        '  gl_Position = projectionMatrix * viewMatrix * wp;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'varying float vLife;',
        'varying vec3 vICol;',
        'void main(){',
        '  float a = vLife * (1.0 - vLife);',
        '  gl_FragColor = vec4(vICol, a * 1.6);',
        '}'
      ].join('\n'),
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide
    });
    // instanced attribute life
    var lifeArr = new Float32Array(RING_CAP);
    ringMesh = new T.InstancedMesh(ringGeo, ringMat, RING_CAP);
    ringMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    ringMesh.frustumCulled = false;
    ringMesh.count = 0;
    // add instance attribute
    ringMesh.geometry.setAttribute('aLife', new T.InstancedBufferAttribute(lifeArr, 1));
    // pre-allocate instance color buffer so setColorAt works before count is set
    var ic = new T.InstancedBufferAttribute(new Float32Array(RING_CAP * 3), 3);
    for (var ci = 0; ci < ic.array.length; ci += 3) { ic.array[ci]=1; ic.array[ci+1]=1; ic.array[ci+2]=1; }
    ringMesh.instanceColor = ic;
    VA.scene.add(ringMesh);
    for (var i = 0; i < RING_CAP; i++) rings.push({ active: false, life: 0, maxLife: 0.45, x: 0, y: 0, z: 0, scale: 1, color: 0xffffff });
  }
  function spawnRing(x, y, z, color, big) {
    buildRings();
    if (!ringMesh) return;
    for (var i = 0; i < rings.length; i++) {
      if (rings[i].active) continue;
      var r = rings[i];
      r.active = true; r.life = 0; r.maxLife = big ? 0.6 : 0.5;
      r.x = x; r.y = y; r.z = z;
      r.color = color || 0xffffff;
      r.scale = big ? 1.3 : 0.9;
      return;
    }
  }
  J.updateRings = function (dt) {
    if (!ringMesh) return;
    var n = 0;
    var m4 = new T.Matrix4();
    var s = new T.Vector3();
    var q = new T.Quaternion();
    var p = new T.Vector3();
    var lifeAttr = ringMesh.geometry.getAttribute('aLife');
    var cam = VA.camera;
    for (var i = 0; i < rings.length; i++) {
      var r = rings[i];
      if (!r.active) continue;
      r.life += dt;
      if (r.life >= r.maxLife) { r.active = false; continue; }
      var u = r.life / r.maxLife;
      var sc = (0.6 + u * (bigScale(r.scale))) * (1 - u * 0.15);
      p.set(r.x, r.y, r.z);
      if (cam) {
        var dx = cam.position.x - p.x, dy = cam.position.y - p.y, dz = cam.position.z - p.z;
        var dl = Math.sqrt(dx*dx+dy*dy+dz*dz) || 1;
        var dir = new T.Vector3(dx/dl, dy/dl, dz/dl);
        q.setFromUnitVectors(new T.Vector3(0,0,1), dir);
      } else { q.set(0,0,0,1); }
      s.set(sc, sc, sc);
      m4.compose(p, q, s);
      ringMesh.setMatrixAt(n, m4);
      lifeAttr.setX(n, 1 - u);
      // color via uniform is global; instead tint by setting instance color if available
      if (ringMesh.instanceColor) ringMesh.setColorAt(n, new T.Color(r.color));
      n++;
    }
    ringMesh.count = n;
    ringMesh.instanceMatrix.needsUpdate = true;
    if (ringMesh.instanceColor) ringMesh.instanceColor.needsUpdate = true;
    lifeAttr.needsUpdate = true;
  };
  function bigScale(v) { return v * 4.0; }

  // ------------------------------------------------------------- wiring
  function init() {
    ensureAudio();
    // unlock on first user gesture
    function unlockOnce() { unlock(); window.removeEventListener('pointerdown', unlockOnce); window.removeEventListener('keydown', unlockOnce); }
    window.addEventListener('pointerdown', unlockOnce);
    window.addEventListener('keydown', unlockOnce);
    // bus wiring
    if (VA.bus && VA.bus.on) {
      VA.bus.on('shot', function () { sfxShot(); });
      VA.bus.on('hit', function (isKill) {
        if (isKill) { /* handled by killed */ } else { sfxHit(); }
      });
      VA.bus.on('killed', function (x, y, z, pts) {
        var big = (pts || 0) >= 1500;
        sfxKill(big);
        addHitstop(big ? 0.07 : 0.04);
        addTrauma(big ? 0.3 : 0.1);
        spawnRing(x, y, z, big ? 0xff8a3d : 0x39e0d0, big);
      });
      VA.bus.on('damaged', function () { sfxDamage(); addTrauma(0.3); });
      VA.bus.on('pickup', function () { sfxPickup(); });
      VA.bus.on('wave', function () { sfxWave(); });
      VA.bus.on('reloading', function (on) { if (on) sfxReload(); });
      VA.bus.on('gameover', function () { sfxGameOver(); addSlowmo(0.6, 0.35); });
      VA.bus.on('start', function () { try { VA.Juice.reset(); } catch (e) {} });
    }
  }
  J.reset = function () {
    hitstop = 0; slowmo = 0; slowmoScale = 1; timeScale = 1; trauma = 0; shakeTime = 0;
    if (ringMesh) {
      ringMesh.count = 0;
      for (var i = 0; i < rings.length; i++) rings[i].active = false;
    }
  };
  // expose helpers
  J.addTrauma = addTrauma;
  J.addHitstop = addHitstop;
  J.addSlowmo = addSlowmo;
  J.spawnRing = spawnRing;
  J.unlock = unlock;
  // shot hook: enemies/player fire use these; we'll also emit 'shot' from player
  J.sfx = { shot: sfxShot, hit: sfxHit, kill: sfxKill, pickup: sfxPickup, damage: sfxDamage, wave: sfxWave, reload: sfxReload, empty: sfxEmpty, gameover: sfxGameOver };

  // init after DOM ready
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else setTimeout(init, 0);
})();
