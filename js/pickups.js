/* Vanguard Arena: pickups (agent E). Classic script, attaches VA.Pickups. */
(function () {
  'use strict';
  var VA = window.VA = window.VA || {};

  var MAX_ALIVE = 14, START_COUNT = 9, DROP_LIFE = 25, BLINK_TIME = 4;
  var COLLECT_H = 1.6, COLLECT_V = 2, LIM = 34;

  var KINDS = ['bandage', 'medkit', 'pills', 'inhaler', 'shield', 'ammo', 'grenade'];
  var DEF = {
    bandage: { label: 'Bandage +20', color: 0xff6b6b },
    medkit:  { label: 'Medkit +70', color: 0xff3b3b },
    pills:   { label: 'Painkillers: Regen', color: 0xffa43a },
    inhaler: { label: 'Inhaler: Speed Boost', color: 0x2ee6d0 },
    shield:  { label: 'Shield Cell +50', color: 0x3d8bff },
    ammo:    { label: 'Ammo Crate', color: 0xffd23f },
    grenade: { label: 'Grenade Crate', color: 0xc9b26b }
  };

  var CANDIDATES = [
    [-28, -28], [28, -28], [-28, 28], [28, 28], [0, -30], [0, 28],
    [-30, 0], [30, 0], [-15, -15], [15, -15], [-15, 15], [15, 15],
    [0, -14], [-8, 20]
  ];
  var START_KINDS = ['bandage', 'medkit', 'shield', 'ammo', 'pills', 'bandage', 'inhaler', 'ammo', 'grenade'];

  var group = null;
  var active = [];                 // live pickups
  var pool = {};                   // kind -> array of free pickups
  var geo = {}, mats = {}, ringMats = {};
  var ringGeo = null;
  var time = 0;
  var shieldCur = 0;
  var inited = false;
  var weights = [0, 0, 0, 0, 0, 0, 0];
  var lastStart = -1e9;

  // ---------- helpers ----------
  function rand(a, b) { return a + Math.random() * (b - a); }

  function G(key, make) { return geo[key] || (geo[key] = make()); }

  function M(color, opts) {
    var key = color + (opts && opts.emissive ? 'e' + opts.emissive : '');
    if (!mats[key]) {
      mats[key] = (typeof VA.toon === 'function') ? VA.toon(color, opts) :
        new THREE.MeshLambertMaterial({ color: color, emissive: (opts && opts.emissive) || 0x000000 });
    }
    return mats[key];
  }

  function add(parent, g, m, x, y, z, rx, ry, rz, outline) {
    var mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    if (rx || ry || rz) mesh.rotation.set(rx || 0, ry || 0, rz || 0);
    mesh.castShadow = false;
    parent.add(mesh);
    if (outline !== false && typeof VA.addOutline === 'function') {
      try { VA.addOutline(mesh, 0.03); } catch (e) { /* ignore */ }
    }
    return mesh;
  }

  function box(w, h, d) { return G('b' + w + '_' + h + '_' + d, function () { return new THREE.BoxGeometry(w, h, d); }); }
  function cyl(rt, rb, h, s) { return G('c' + rt + '_' + rb + '_' + h + '_' + s, function () { return new THREE.CylinderGeometry(rt, rb, h, s || 14); }); }

  // ---------- shared fx resources (textures, beams, glows) ----------
  var BEAM_H = 7, POP_T = 0.5, COLLECT_T = 0.55;
  var texCache = {}, beamMats = {}, glowMats = {}, labelMats = {};
  var beamGeo = null, beamCoreGeo = null, planeGeo = null;
  var fxList = [];                 // pickups playing the collect animation
  var LABEL_TEXT = { bandage: '+20', medkit: '+70', pills: 'REGEN', inhaler: 'SPEED', shield: '+50', ammo: 'AMMO', grenade: 'FRAG' };

  function lowQ() { return !!(VA.settings && VA.settings.quality === 'low'); }
  function hex(c) { return '#' + ('000000' + c.toString(16)).slice(-6); }
  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function finishTex(c) {
    var t = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding !== undefined) t.encoding = THREE.sRGBEncoding;
    t.needsUpdate = true;
    return t;
  }
  function basicMat(color, opts) {
    var m = new THREE.MeshBasicMaterial(opts);
    m.color.set(color);
    m.color.convertSRGBToLinear();
    m.toneMapped = false;
    return m;
  }

  function beamTex() {
    if (texCache.beam) return texCache.beam;
    var c = makeCanvas(4, 128), x = c.getContext('2d');
    var gr = x.createLinearGradient(0, 0, 0, 128);   // canvas top = beam top
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.55, 'rgba(255,255,255,0.35)');
    gr.addColorStop(1, 'rgba(255,255,255,1)');
    x.fillStyle = gr; x.fillRect(0, 0, 4, 128);
    return (texCache.beam = finishTex(c));
  }
  function glowTex() {
    if (texCache.glow) return texCache.glow;
    var c = makeCanvas(64, 64), x = c.getContext('2d');
    var gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.25, 'rgba(255,255,255,0.45)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return (texCache.glow = finishTex(c));
  }

  function beamMat(kind) {
    if (!beamMats[kind]) {
      beamMats[kind] = basicMat(DEF[kind].color, {
        map: beamTex(), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide
      });
    }
    return beamMats[kind];
  }
  function glowMat(kind) {
    if (!glowMats[kind]) {
      var m = new THREE.SpriteMaterial({
        map: glowTex(), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false
      });
      m.color.set(DEF[kind].color);
      m.color.convertSRGBToLinear();
      m.toneMapped = false;
      glowMats[kind] = m;
    }
    return glowMats[kind];
  }

  function drawGlyph(x, kind, col) {
    x.save();
    x.translate(64, 50);
    x.fillStyle = col; x.strokeStyle = col; x.lineWidth = 7; x.lineCap = 'round';
    if (kind === 'bandage' || kind === 'medkit') {
      x.fillRect(-9, -30, 18, 60); x.fillRect(-30, -9, 60, 18);
    } else if (kind === 'pills') {
      x.rotate(-0.6);
      x.beginPath(); x.moveTo(-18, 0); x.lineTo(18, 0); x.lineWidth = 26; x.stroke();
      x.strokeStyle = '#ffffff'; x.lineWidth = 4;
      x.beginPath(); x.moveTo(0, -13); x.lineTo(0, 13); x.stroke();
    } else if (kind === 'inhaler') {
      var i;
      for (i = -1; i <= 1; i++) {
        x.beginPath(); x.moveTo(-30, i * 18);
        x.bezierCurveTo(-12, i * 18 - 12, 6, i * 18 + 12, 30, i * 18);
        x.stroke();
      }
    } else if (kind === 'shield') {
      x.beginPath(); x.moveTo(8, -34); x.lineTo(-18, 6); x.lineTo(-2, 6); x.lineTo(-10, 34); x.lineTo(20, -8); x.lineTo(4, -8); x.closePath(); x.fill();
    } else if (kind === 'ammo') {
      x.beginPath(); x.moveTo(-10, 30); x.lineTo(-10, -10); x.quadraticCurveTo(0, -36, 10, -10); x.lineTo(10, 30); x.closePath(); x.fill();
      x.fillRect(-14, 32, 28, 6);
    } else { // grenade
      x.beginPath(); x.arc(0, 8, 22, 0, Math.PI * 2); x.fill();
      x.fillRect(-7, -26, 14, 12);
      x.beginPath(); x.moveTo(5, -22); x.lineTo(26, -28); x.lineWidth = 5; x.stroke();
    }
    x.restore();
  }
  function labelMat(kind) {
    if (labelMats[kind]) return labelMats[kind];
    var c = makeCanvas(128, 128), x = c.getContext('2d'), col = hex(DEF[kind].color);
    x.fillStyle = 'rgba(14,18,28,0.9)';
    x.beginPath();
    if (x.roundRect) x.roundRect(4, 4, 120, 120, 18); else x.rect(4, 4, 120, 120);
    x.fill();
    x.lineWidth = 5; x.strokeStyle = col; x.stroke();
    drawGlyph(x, kind, col);
    x.fillStyle = '#ffffff'; x.font = 'bold 24px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(LABEL_TEXT[kind], 64, 104);
    var m = basicMat(0xffffff, { map: finishTex(c), transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    labelMats[kind] = m;
    return m;
  }
  // double-sided emblem: one plane facing each way, placed at (x,y,z) with ry yaw (0 = +z facing)
  function label(parent, kind, x, y, z, w, h, ry, rx) {
    if (!planeGeo) planeGeo = new THREE.PlaneGeometry(1, 1);
    var m = labelMat(kind), a = new THREE.Mesh(planeGeo, m);
    a.scale.set(w, h, 1);
    a.position.set(x, y, z);
    a.rotation.set(rx || 0, ry || 0, 0);
    parent.add(a);
    return a;
  }
  function labelPair(parent, kind, x, y, z, w, h, axis) {
    if (axis === 'x') { label(parent, kind, x, y, z, w, h, Math.PI / 2); label(parent, kind, -x, y, z, w, h, -Math.PI / 2); }
    else { label(parent, kind, x, y, z, w, h, 0); label(parent, kind, x, y, -z, w, h, Math.PI); }
  }

  // ---------- models (local origin at model centre, roughly 0.7 m tall) ----------
  function buildModel(kind) {
    var g = new THREE.Group();
    var white = M(0xf6f3ea), red = M(0xe8303a);
    if (kind === 'bandage') {
      add(g, cyl(0.3, 0.3, 0.34, 18), white, 0, 0, 0, Math.PI / 2, 0, 0);          // roll lying on its side
      add(g, cyl(0.12, 0.12, 0.36, 12), M(0xd8d2c0), 0, 0, 0, Math.PI / 2, 0, 0, false);
      add(g, box(0.5, 0.14, 0.04), red, 0, 0, 0.3);                                  // red strip
      add(g, box(0.14, 0.5, 0.04), red, 0, 0, 0.31);
      add(g, box(0.5, 0.14, 0.04), red, 0, 0, -0.3);
      add(g, cyl(0.305, 0.305, 0.03, 18), M(0xd8d2c0), 0, 0.0, 0.0, Math.PI / 2, 0, 0, false).position.y = 0.0; // wrap lines
      add(g, cyl(0.305, 0.305, 0.03, 18), M(0xd8d2c0), 0.1, 0, 0, 0, 0, Math.PI / 2, false);
      add(g, cyl(0.305, 0.305, 0.03, 18), M(0xd8d2c0), -0.1, 0, 0, 0, 0, Math.PI / 2, false);
      add(g, box(0.34, 0.06, 0.06), white, 0.2, -0.28, 0.1, 0, 0.3, 0, false);       // loose tail
      labelPair(g, 'bandage', 0, 0.02, 0.345, 0.3, 0.3);
    } else if (kind === 'medkit') {
      add(g, box(0.78, 0.52, 0.34), red, 0, 0, 0);
      add(g, box(0.82, 0.08, 0.38), M(0xb81f2b), 0, 0.08, 0);                        // seam lid
      add(g, box(0.34, 0.1, 0.04), white, 0, -0.02, 0.19);
      add(g, box(0.1, 0.34, 0.04), white, 0, -0.02, 0.19);
      add(g, box(0.34, 0.1, 0.04), white, 0, -0.02, -0.19);
      add(g, box(0.1, 0.34, 0.04), white, 0, -0.02, -0.19);
      add(g, box(0.36, 0.07, 0.08), M(0x4a4f63), 0, 0.34, 0);                        // handle
      add(g, box(0.07, 0.1, 0.08), M(0x4a4f63), -0.16, 0.3, 0);
      add(g, box(0.07, 0.1, 0.08), M(0x4a4f63), 0.16, 0.3, 0);
      add(g, box(0.08, 0.1, 0.06), M(0xd8d8d8), -0.28, 0.1, 0.18, 0, 0, 0, false);    // latches
      add(g, box(0.08, 0.1, 0.06), M(0xd8d8d8), 0.28, 0.1, 0.18, 0, 0, 0, false);
      add(g, box(0.08, 0.1, 0.06), M(0xd8d8d8), -0.28, 0.1, -0.18, 0, 0, 0, false);
      add(g, box(0.08, 0.1, 0.06), M(0xd8d8d8), 0.28, 0.1, -0.18, 0, 0, 0, false);
      add(g, box(0.82, 0.04, 0.36), M(0x8f1a24), 0, -0.24, 0, 0, 0, 0, false);       // base trim
      labelPair(g, 'medkit', 0, -0.03, 0.215, 0.3, 0.3);
    } else if (kind === 'pills') {
      add(g, cyl(0.2, 0.2, 0.5, 16), M(0xff8f1f), 0, -0.05, 0);                      // bottle
      add(g, cyl(0.22, 0.22, 0.14, 16), white, 0, 0.27, 0);                          // cap
      add(g, cyl(0.205, 0.205, 0.22, 16), white, 0, -0.02, 0, 0, 0, 0, false);       // label band
      add(g, box(0.1, 0.12, 0.02), M(0xff8f1f), 0, -0.02, 0.21, 0, 0, 0, false);
      add(g, cyl(0.06, 0.06, 0.2, 10), M(0xffe36b), 0.34, -0.2, 0.08, 0, 0, Math.PI / 2); // loose pill
      add(g, cyl(0.22, 0.22, 0.03, 16), M(0xd9d4c4), 0, 0.2, 0, 0, 0, 0, false);     // cap ridges
      add(g, cyl(0.21, 0.21, 0.03, 16), M(0xd9d4c4), 0, 0.34, 0, 0, 0, 0, false);
      add(g, cyl(0.1, 0.1, 0.06, 12), M(0xe8eef2), 0, 0.36, 0, 0, 0, 0, false);      // tamper seal
      add(g, cyl(0.06, 0.06, 0.2, 10), M(0xff6fa0), 0.26, -0.28, -0.14, 0, 0.8, Math.PI / 2, false);
      labelPair(g, 'pills', 0, -0.03, 0.215, 0.27, 0.27);
    } else if (kind === 'inhaler') {
      var teal = M(0x1fc9b4);
      add(g, box(0.3, 0.52, 0.26), teal, 0, 0.08, 0);                                // body
      add(g, box(0.3, 0.2, 0.26), M(0x0f8f80), 0, 0.42, 0, 0, 0, 0);                 // top cap
      add(g, box(0.38, 0.22, 0.22), teal, 0.1, -0.26, 0);                            // mouthpiece
      add(g, box(0.16, 0.14, 0.18), M(0xdff8f4), 0.28, -0.26, 0);
      add(g, box(0.1, 0.1, 0.1), M(0x0f8f80), 0.32, -0.12, 0, 0, 0, 0, false);       // nozzle neck
      add(g, cyl(0.07, 0.07, 0.1, 10), M(0xdff8f4), 0, 0.56, 0, 0, 0, 0, false);     // dose counter
      labelPair(g, 'inhaler', 0, 0.1, 0.135, 0.22, 0.22);
    } else if (kind === 'shield') {
      var blue = M(0x2f7bff, { emissive: 0x2a63ff, emissiveIntensity: 0.6 });
      add(g, cyl(0.26, 0.26, 0.56, 8), blue, 0, 0, 0);
      add(g, cyl(0.2, 0.2, 0.1, 8), M(0xcfd8ee), 0, 0.33, 0);                        // top terminal
      add(g, cyl(0.28, 0.28, 0.08, 8), M(0x3c4468), 0, -0.3, 0);                     // base
      add(g, box(0.1, 0.34, 0.06), M(0xbfe6ff, { emissive: 0x9fd8ff, emissiveIntensity: 0.9 }), 0, 0, 0.255, 0, 0, 0, false);
      add(g, box(0.06, 0.34, 0.06), M(0xbfe6ff, { emissive: 0x9fd8ff, emissiveIntensity: 0.9 }), 0, 0, -0.255, 0, 0, 0, false);
      add(g, cyl(0.27, 0.27, 0.03, 8), M(0x9fd8ff, { emissive: 0x9fd8ff, emissiveIntensity: 0.8 }), 0, 0.22, 0, 0, 0, 0, false); // energy rings
      add(g, cyl(0.27, 0.27, 0.03, 8), M(0x9fd8ff, { emissive: 0x9fd8ff, emissiveIntensity: 0.8 }), 0, -0.22, 0, 0, 0, 0, false);
      add(g, cyl(0.07, 0.07, 0.08, 8), M(0xcfd8ee), 0, 0.42, 0, 0, 0, 0, false);     // terminal nub
      labelPair(g, 'shield', 0, 0, 0.29, 0.26, 0.26);
    } else if (kind === 'grenade') {
      var khaki = M(0xc9b26b), dark = M(0x8a7840);
      add(g, box(0.8, 0.46, 0.5), khaki, 0, -0.05, 0);                               // khaki crate
      add(g, box(0.84, 0.1, 0.54), dark, 0, 0.2, 0);                                 // lid
      add(g, box(0.06, 0.5, 0.52), dark, -0.38, -0.04, 0, 0, 0, 0, false);           // side battens
      add(g, box(0.06, 0.5, 0.52), dark, 0.38, -0.04, 0, 0, 0, 0, false);
      var gx = [-0.26, 0, 0.26], gc = [0xe8303a, 0x3d8bff, 0xff8f1f], k;               // three painted grenade icons
      for (k = 0; k < 3; k++) {
        var pm = M(gc[k], { emissive: gc[k], emissiveIntensity: 0.35 });
        add(g, cyl(0.075, 0.075, 0.12, 10), pm, gx[k], -0.07, 0.26, Math.PI / 2, 0, 0, false);
        add(g, box(0.05, 0.05, 0.03), M(0x333333), gx[k], 0.01, 0.265, 0, 0, 0, false);
        add(g, cyl(0.075, 0.075, 0.12, 10), pm, gx[k], -0.07, -0.26, Math.PI / 2, 0, 0, false);
      }
      add(g, box(0.1, 0.06, 0.04), M(0x5a4d25), 0, 0.12, 0.27, 0, 0, 0, false);      // latch
      labelPair(g, 'grenade', 0.425, -0.04, 0, 0.36, 0.36, 'x');
      label(g, 'grenade', 0, 0.255, 0, 0.4, 0.4, 0, -Math.PI / 2);
    } else { // ammo
      add(g, box(0.8, 0.46, 0.5), M(0x6f7d2d), 0, -0.05, 0);                         // olive crate
      add(g, box(0.84, 0.1, 0.54), M(0x56621f), 0, 0.2, 0);                          // lid
      add(g, box(0.18, 0.5, 0.52), M(0xffd23f), 0, -0.04, 0, 0, 0, 0, false);        // yellow stripe
      add(g, cyl(0.05, 0.05, 0.22, 8), M(0xe0b43a), -0.22, 0.36, 0.08, 0, 0, 0);     // bullets
      add(g, cyl(0.05, 0.05, 0.22, 8), M(0xe0b43a), -0.1, 0.36, -0.06, 0, 0, 0);
      add(g, cyl(0.05, 0.05, 0.22, 8), M(0xe0b43a), 0.26, 0.36, 0.04, 0, 0, 0);
      add(g, cyl(0.05, 0.05, 0.06, 8), M(0xb87333), -0.22, 0.49, 0.08, 0, 0, 0, false); // bullet tips
      add(g, cyl(0.05, 0.05, 0.06, 8), M(0xb87333), -0.1, 0.49, -0.06, 0, 0, 0, false);
      add(g, cyl(0.05, 0.05, 0.06, 8), M(0xb87333), 0.26, 0.49, 0.04, 0, 0, 0, false);
      add(g, box(0.06, 0.5, 0.52), M(0x56621f), -0.38, -0.04, 0, 0, 0, 0, false);    // battens
      add(g, box(0.06, 0.5, 0.52), M(0x56621f), 0.38, -0.04, 0, 0, 0, 0, false);
      labelPair(g, 'ammo', 0.425, -0.04, 0, 0.36, 0.36, 'x');
      label(g, 'ammo', 0, 0.255, 0, 0.4, 0.4, 0, -Math.PI / 2);
    }
    return g;
  }

  function makePickup(kind) {
    if (!ringGeo) {
      ringGeo = new THREE.RingGeometry(0.6, 0.95, 28);
      ringGeo.rotateX(-Math.PI / 2);
    }
    if (!ringMats[kind]) {
      ringMats[kind] = new THREE.MeshBasicMaterial({
        color: DEF[kind].color, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide
      });
      ringMats[kind].color.convertSRGBToLinear(); // renderer outputs sRGB
      ringMats[kind].toneMapped = false;
    }
    var holder = new THREE.Group();
    var ring = new THREE.Mesh(ringGeo, ringMats[kind]);
    ring.position.y = 0.04;
    ring.renderOrder = 1;
    holder.add(ring);
    var body = new THREE.Group();
    body.add(buildModel(kind));
    holder.add(body);
    if (!beamGeo) {
      beamGeo = new THREE.CylinderGeometry(0.34, 0.5, BEAM_H, 16, 1, true);
      beamCoreGeo = new THREE.CylinderGeometry(0.1, 0.16, BEAM_H, 8, 1, true);
    }
    var bm = beamMat(kind);
    var beam = new THREE.Group();
    var outer = new THREE.Mesh(beamGeo, bm), core = new THREE.Mesh(beamCoreGeo, bm);
    outer.position.y = core.position.y = BEAM_H / 2;
    outer.renderOrder = core.renderOrder = 2;
    beam.add(outer); beam.add(core);
    beam.visible = !lowQ();
    holder.add(beam);
    var glow = new THREE.Sprite(glowMat(kind));
    glow.position.y = 0.9;
    glow.scale.set(2.2, 2.2, 1);
    glow.renderOrder = 3;
    holder.add(glow);
    var pulseMat = ringMats[kind].clone();            // own material so it can fade independently
    var pulse = new THREE.Mesh(ringGeo, pulseMat);
    pulse.position.y = 0.06;
    pulse.renderOrder = 1;
    pulse.visible = false;
    holder.add(pulse);
    return { kind: kind, holder: holder, ring: ring, body: body, beam: beam, glow: glow, pulse: pulse,
      life: -1, phase: 0, x: 0, z: 0, y: 0, age: 0, collT: -1, vis: true };
  }

  function ensureGroup() {
    if (!group) group = new THREE.Group();
    if (VA.scene && group.parent !== VA.scene) VA.scene.add(group);
    return group;
  }

  // ---------- placement ----------
  function isFree(x, z) {
    if (x < -LIM - 2 || x > LIM + 2 || z < -LIM - 2 || z > LIM + 2) return false;
    var sx = 0, sz = 8;
    if (VA.SPAWN) { sx = VA.SPAWN.x; sz = VA.SPAWN.z; }
    var dx = x - sx, dz = z - sz;
    if (dx * dx + dz * dz < 9) return false;
    var cs = VA.colliders, i, c;
    if (cs) {
      for (i = 0; i < cs.length; i++) {
        c = cs[i];
        if (c.maxY < 0.1 || c.minY > 2.2) continue;
        if (x > c.minX - 0.9 && x < c.maxX + 0.9 && z > c.minZ - 0.9 && z < c.maxZ + 0.9) return false;
      }
    }
    for (i = 0; i < active.length; i++) {
      dx = active[i].x - x; dz = active[i].z - z;
      if (dx * dx + dz * dz < 4) return false;
    }
    return true;
  }

  var found = { x: 0, z: 0, ok: false };
  function findRandomSpot() {
    for (var i = 0; i < 24; i++) {
      var x = rand(-LIM, LIM), z = rand(-LIM, LIM);
      if (isFree(x, z)) { found.x = x; found.z = z; found.ok = true; return found; }
    }
    found.ok = false;
    return found;
  }

  function findNear(x, z) {
    var i, a, r, px, pz;
    if (isFree(x, z)) { found.x = x; found.z = z; found.ok = true; return found; }
    for (r = 1.5; r <= 4.5; r += 1.5) {
      for (i = 0; i < 8; i++) {
        a = i * Math.PI / 4;
        px = x + Math.cos(a) * r; pz = z + Math.sin(a) * r;
        if (isFree(px, pz)) { found.x = px; found.z = pz; found.ok = true; return found; }
      }
    }
    return findRandomSpot();
  }

  // ---------- spawn / remove ----------
  function release(p) {
    p.holder.visible = false;
    p.life = -1;
    p.collT = -1;
    p.pulse.visible = false;
    var list = pool[p.kind] || (pool[p.kind] = []);
    list.push(p);
  }

  function removeAt(idx) {
    var p = active[idx];
    active[idx] = active[active.length - 1];
    active.pop();
    release(p);
  }

  function removeOldestDrop() {
    var best = -1, i;
    for (i = 0; i < active.length; i++) {
      if (active[i].life >= 0 && (best < 0 || active[i].life < active[best].life)) best = i;
    }
    if (best >= 0) { removeAt(best); return true; }
    return false;
  }

  function spawn(kind, x, z, isDrop) {
    if (!DEF[kind] || typeof THREE === 'undefined') return null;
    if (active.length >= MAX_ALIVE && !removeOldestDrop()) return null;
    var g = ensureGroup();
    var list = pool[kind];
    var p = (list && list.length) ? list.pop() : null;
    if (!p) {
      p = makePickup(kind);
      g.add(p.holder);
    }
    p.x = x; p.z = z; p.y = 0;
    p.phase = Math.random() * 6.28;
    p.life = isDrop ? DROP_LIFE : -1;
    p.holder.position.set(x, 0, z);
    p.holder.visible = true;
    p.ring.visible = true;
    p.body.visible = true;
    p.body.position.y = 0.9;
    p.age = 0; p.collT = -1; p.vis = true;
    p.pulse.visible = false;
    p.body.scale.setScalar(0.001);
    p.beam.scale.set(0.001, 0.001, 0.001);
    p.glow.visible = true;
    p.beam.visible = !lowQ();
    p.ring.scale.set(0.001, 1, 0.001);
    active.push(p);
    return p;
  }

  function clear() {
    while (active.length) removeAt(active.length - 1);
    while (fxList.length) release(fxList.pop());
  }

  // ---------- drop weighting ----------
  function pickKind() {
    var P = VA.Player, w = weights, i;
    w[0] = 3; w[1] = 1.5; w[2] = 2; w[3] = 1.5; w[4] = 1.5; w[5] = 2;
    var hp = 1;
    if (P && typeof P.health === 'number') hp = Math.max(0, Math.min(1, P.health / (P.maxHealth || 150)));
    var need = 1 - hp;
    w[0] += need * 6; w[1] += need * 7; w[2] += need * 3; w[3] += need * 2;
    if (hp > 0.95) { w[0] *= 0.35; w[1] *= 0.25; w[2] *= 0.4; }
    if (shieldCur <= 0) w[4] += 3.5;
    if (P && typeof P.getAmmo === 'function') {
      var a = P.getAmmo();
      if (a && a.reserve < 60) w[5] += 4;
    }
    w[6] = 1;
    if (P && P.grenades) {
      var gt = (P.grenades.frag || 0) + (P.grenades.stun || 0) + (P.grenades.fire || 0);
      if (gt <= 2) w[6] = 5; else if (gt >= 8) w[6] = 0.3;
    }
    var total = 0;
    for (i = 0; i < 7; i++) total += w[i];
    var r = Math.random() * total;
    for (i = 0; i < 7; i++) { r -= w[i]; if (r <= 0) return KINDS[i]; }
    return KINDS[0];
  }

  function onKilled(x, y, z, points) {
    if (!VA.state || !VA.state.playing) return;
    var n = 0, p = points || 0;
    if (p >= 2000) n = 2;
    else if (p >= 150) n = Math.random() < 0.30 ? 1 : 0;
    else n = Math.random() < 0.22 ? 1 : 0;
    for (var i = 0; i < n; i++) {
      var s = findNear((x || 0) + (i ? 1.2 : 0), (z || 0) + (i ? 1.2 : 0));
      if (s.ok) spawn(pickKind(), s.x, s.z, true);
    }
  }

  function onWave(n) {
    if (!VA.state || !VA.state.playing || !(n > 1)) return;
    for (var i = 0; i < 3 && active.length < MAX_ALIVE; i++) {
      var s = findRandomSpot();
      if (s.ok) spawn(pickKind(), s.x, s.z, false);
    }
  }

  function startRound() {
    var now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (now - lastStart < 400 && active.length) return;   // idempotent: 'start' event + direct call in same tick
    lastStart = now;
    clear();
    var order = [], i, j, t;
    for (i = 0; i < CANDIDATES.length; i++) order.push(i);
    for (i = order.length - 1; i > 0; i--) { j = (Math.random() * (i + 1)) | 0; t = order[i]; order[i] = order[j]; order[j] = t; }
    var placed = 0;
    for (i = 0; i < order.length && placed < START_COUNT; i++) {
      var c = CANDIDATES[order[i]];
      if (isFree(c[0], c[1]) && spawn(START_KINDS[placed], c[0], c[1], false)) placed++;
    }
    while (placed < START_COUNT) {
      var s = findRandomSpot();
      if (!s.ok || !spawn(START_KINDS[placed], s.x, s.z, false)) break;
      placed++;
    }
  }

  // ---------- collect ----------
  function apply(kind) {
    var P = VA.Player;
    if (!P) return;
    if (kind === 'bandage') { if (P.heal) P.heal(20); }
    else if (kind === 'medkit') { if (P.heal) P.heal(70); }
    else if (kind === 'pills') { if (P.healOverTime) P.healOverTime(60, 6); }
    else if (kind === 'inhaler') { if (P.heal) P.heal(25); if (P.boost) P.boost(1.35, 12); }
    else if (kind === 'shield') { if (P.addShield) P.addShield(50); }
    else if (kind === 'ammo') { if (P.addAmmo) P.addAmmo(0.5); }
    else if (kind === 'grenade') { if (typeof P.addGrenades === 'function') P.addGrenades('any', 1); }
  }

  function collect(idx) {
    var p = active[idx], kind = p.kind, d = DEF[kind], x = p.x, z = p.z;
    active[idx] = active[active.length - 1];
    active.pop();
    p.collT = 0; p.life = -1;
    p.body.visible = true; p.ring.visible = true; p.glow.visible = true;
    p.pulse.visible = true;
    p.pulse.scale.set(0.6, 1, 0.6);
    p.pulse.material.opacity = 0.8;
    p.beam.visible = !lowQ();
    fxList.push(p);
    try { apply(kind); } catch (e) { /* never throw in loop */ }
    if (VA.World && typeof VA.World.spawnBurst === 'function') VA.World.spawnBurst(x, 0.9, z, d.color, 14);
    if (VA.bus) VA.bus.emit('pickup', kind, d.label, d.color);
  }

  // ---------- update ----------
  function easeOutBack(k) { var c = 1.70158, t = k - 1; return 1 + (c + 1) * t * t * t + c * t * t; }

  function updateFx(dt) {
    for (var i = fxList.length - 1; i >= 0; i--) {
      var p = fxList[i], k;
      p.collT += dt;
      k = p.collT / COLLECT_T;
      if (k >= 1) { fxList[i] = fxList[fxList.length - 1]; fxList.pop(); release(p); continue; }
      var sc = Math.max(0.001, 1 - k * k);
      p.body.scale.setScalar(sc);
      p.body.rotation.y += dt * 12;
      p.body.position.y = 0.9 + k * 1.6;
      p.ring.visible = false;
      p.glow.scale.set(2.2 * sc + 0.8 * k, 2.2 * sc + 0.8 * k, 1);
      p.glow.position.y = p.body.position.y;
      p.beam.scale.set(Math.max(0.001, 1 - k), 1, Math.max(0.001, 1 - k));
      p.pulse.scale.set(0.6 + k * 2.6, 1, 0.6 + k * 2.6);
      p.pulse.material.opacity = 0.8 * (1 - k);
    }
  }

  function update(dt) {
    if (fxList.length) updateFx(dt);
    if (!active.length) return;
    time += dt;
    var low = lowQ();
    var P = VA.Player, i, p, vis, dx, dz, dy;
    var alive = P && P.pos && !P.dead;
    for (i = active.length - 1; i >= 0; i--) {
      p = active[i];
      if (p.life >= 0) {
        p.life -= dt;
        if (p.life <= 0) { removeAt(i); continue; }
        vis = p.life > BLINK_TIME || (((p.life * 8) | 0) & 1) === 0;
        p.body.visible = vis;
        p.ring.visible = vis;
        p.glow.visible = vis;
        p.vis = vis;
      }
      p.beam.visible = !low && p.vis;
      p.age += dt;
      var pk = Math.min(1, p.age / POP_T), pop = pk < 1 ? easeOutBack(pk) : 1;
      p.body.scale.setScalar(Math.max(0.001, pop));
      p.beam.scale.set(Math.max(0.001, pop), Math.max(0.001, Math.min(1, pk * 1.6)), Math.max(0.001, pop));
      p.body.position.y = 0.9 + Math.sin(time * 2.4 + p.phase) * 0.12;
      p.body.rotation.y += dt * 1.8;
      var gs = (2 + Math.sin(time * 3.2 + p.phase) * 0.3) * Math.max(0.001, pop);
      p.glow.scale.set(gs, gs, 1);
      p.glow.position.y = p.body.position.y;
      var s = (1 + Math.sin(time * 3 + p.phase) * 0.08) * Math.max(0.001, pop);
      p.ring.scale.set(s, 1, s);
      if (pk < 1) {                                   // spawn pulse ring
        p.pulse.visible = true;
        p.pulse.scale.set(0.6 + pk * 2.4, 1, 0.6 + pk * 2.4);
        p.pulse.material.opacity = 0.7 * (1 - pk);
      } else if (p.pulse.visible) p.pulse.visible = false;
      if (alive) {
        dx = P.pos.x - p.x; dz = P.pos.z - p.z; dy = P.pos.y - p.y;
        if (dx * dx + dz * dz < COLLECT_H * COLLECT_H && dy < COLLECT_V && dy > -COLLECT_V) collect(i);
      }
    }
  }

  // Build a small reserve of each kind up front, so drops during combat reuse
  // pooled models instead of allocating and attaching new ones mid-fight.
  function prewarm() {
    var g = ensureGroup(), k, i;
    for (k = 0; k < KINDS.length; k++) {
      for (i = 0; i < 2; i++) {
        var p = makePickup(KINDS[k]);
        g.add(p.holder);
        release(p);
      }
    }
  }

  function init() {
    if (inited) return;
    inited = true;
    ensureGroup();
    prewarm();
    if (VA.bus) {
      VA.bus.on('killed', onKilled);
      VA.bus.on('wave', onWave);
      VA.bus.on('start', startRound);
      VA.bus.on('shield', function (cur) { shieldCur = cur || 0; });
      VA.bus.on('gameover', function () { /* keep pickups visible behind panel */ });
    }
  }

  VA.Pickups = {
    init: init,
    clear: clear,
    update: update,
    startRound: startRound,
    get count() { return active.length; }
  };
})();
