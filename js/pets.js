/* Pets: FUZZO (striped fuzz monster) and GAWKER (stalk-neck eyeball).
   Both follow the player, attack on their own and give a passive plus an active skill.
   FUZZO  - passive Thick Fur (slow shield regen), attack Pounce (leap + claw slam), skill V = ROAR (stun nearby)
   GAWKER - passive Third Eye (+12% move speed), attack Gaze (red beam), skill B = STARE (freeze + damage in front) */
(function () {
  'use strict';
  var VA = window.VA, P, scene, T = 0;
  var built = false, fuzzo = null, gawker = null, beam = null, rings = [];
  var hud = null, toast = null, toastUntil = 0;
  var awake = false, own = { fuzzo: false, gawker: false }, roarCd = 0, stareCd = 0, ROAR_CD = 14, STARE_CD = 16;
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
    var c = document.createElement('canvas'); c.width = 512; c.height = 256;
    var g = c.getContext('2d'); g.fillStyle = '#efe6e2'; g.fillRect(0, 0, 512, 256);
    g.strokeStyle = 'rgba(196,32,42,.8)'; g.lineWidth = 1.6;
    for (var i = 0; i < 60; i++) {
      var x = Math.random() * 512, y = Math.random() * 256;
      g.beginPath(); g.moveTo(x, y);
      for (var k = 0; k < 4; k++) { x += (Math.random() - 0.5) * 70; y += (Math.random() - 0.5) * 40; g.lineTo(x, y); }
      g.stroke();
    }
    return new THREE.CanvasTexture(c);
  }

  // ------------------------------------------------------------------ detail helpers
  function noiseTex(w, h, lo, hi, veins) {
    var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'), d = g.createImageData(w, h);
    for (var i = 0; i < d.data.length; i += 4) { var v = lo + Math.random() * (hi - lo); d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0);
    if (veins) { g.strokeStyle = 'rgba(70,40,60,.35)'; g.lineWidth = 1.2; for (var k = 0; k < veins; k++) { var x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); for (var s = 0; s < 6; s++) { x += (Math.random() - .5) * 26; y += Math.random() * 18; g.lineTo(x, y); } g.stroke(); } }
    var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  var BUMP = null, SKINMAP = null;
  function skinMat(hex) {
    BUMP = BUMP || noiseTex(512, 512, 60, 200, 0); SKINMAP = SKINMAP || noiseTex(512, 512, 228, 255, 40);
    return new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.52, metalness: 0, map: SKINMAP, bumpMap: BUMP, bumpScale: 0.9, clearcoat: 0.35, clearcoatRoughness: 0.5 });
  }
  /* ---- curly, motion-reactive fur: instanced tapered strands, curled and swayed in the vertex shader ---- */
  var Q = (window.innerWidth < 900 || ('ontouchstart' in window)) ? 0.45 : 1, curFur = null;
  function newFur() { return { uTime: { value: 0 }, uSway: { value: new THREE.Vector3() }, sw: new THREE.Vector3(), sv: new THREE.Vector3(), uWind: { value: 0.006 } }; }
  var strandGeos = {};
  function strandGeo(len, w) {
    var key = len.toFixed(3) + '|' + w.toFixed(4); if (strandGeos[key]) return strandGeos[key];
    var S = 4, sides = 3, pos = [], idx = [];
    for (var j = 0; j <= S; j++) {
      var t = j / S, r = j === S ? 0.0004 : w * Math.pow(1 - t, 0.8) + 0.0006;
      for (var k = 0; k < sides; k++) { var a = k / sides * 6.2832; pos.push(Math.cos(a) * r, t * len, Math.sin(a) * r); }
    }
    for (var j2 = 0; j2 < S; j2++) for (var k2 = 0; k2 < sides; k2++) {
      var a0 = j2 * sides + k2, a1 = j2 * sides + (k2 + 1) % sides, b0 = a0 + sides, b1 = a1 + sides;
      idx.push(a0, b0, a1, a1, b0, b1);
    }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return (strandGeos[key] = g);
  }
  function furMat(hex, len, curl, fur) {
    var m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85, metalness: 0 });
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uTime = fur.uTime; sh.uniforms.uSway = fur.uSway; sh.uniforms.uWind = fur.uWind;
      sh.uniforms.uLen = { value: len }; sh.uniforms.uCurl = { value: curl };
      sh.vertexShader = 'uniform float uTime; uniform vec3 uSway; uniform float uWind; uniform float uLen; uniform float uCurl;\n' + sh.vertexShader
        .replace('#include <begin_vertex>',
          'vec3 transformed = vec3(position);\n' +
          'float st = clamp(position.y / uLen, 0.0, 1.0);\n' +
          'float ph = 0.0;\n#ifdef USE_INSTANCING\n ph = fract(sin(dot(instanceMatrix[3].xyz, vec3(12.9898, 78.233, 37.719))) * 43758.5453) * 6.2832;\n#endif\n' +
          'float ca = ph + st * 6.2832 * (1.3 + fract(ph * 3.1) * 1.3);\n' +
          'transformed.x += cos(ca) * uCurl * st;\n transformed.z += sin(ca) * uCurl * st;')
        .replace('#include <project_vertex>',
          'vec4 mvPosition = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n mvPosition = instanceMatrix * mvPosition;\n#endif\n' +
          'float st2 = st * st;\n' +
          'mvPosition.xyz += uSway * st2 * (0.8 + 0.4 * sin(ph * 3.0));\n' +
          'mvPosition.x += sin(uTime * 2.1 + ph) * uWind * st2; mvPosition.z += cos(uTime * 1.7 + ph * 1.3) * uWind * st2; mvPosition.y += sin(uTime * 2.7 + ph * 2.0) * uWind * 0.5 * st2;\n' +
          'mvPosition = modelViewMatrix * mvPosition;\n gl_Position = projectionMatrix * mvPosition;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>',
        'float rim = pow(1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 2.5);\n gl_FragColor.rgb += rim * 0.10 * vec3(0.9, 0.85, 0.95);\n#include <dithering_fragment>');
    };
    return m;
  }
  function tintVar(im, n, base, spread) {
    var c = new THREE.Color(), b = new THREE.Color(base);
    for (var i = 0; i < n; i++) { var k = 1 + (Math.random() - 0.5) * spread; c.setRGB(Math.min(1, b.r * k), Math.min(1, b.g * k), Math.min(1, b.b * k)); im.setColorAt(i, c); }
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }
  /* strands on an ellipsoid; pass(v) masks regions (stripes etc.) */
  function strands(parent, count, rx, ry, rz, len, hex, opts) {
    opts = opts || {}; count = Math.max(30, Math.round(count * Q * (opts.dens || 1.6)));
    var im = new THREE.InstancedMesh(strandGeo(len, opts.w || 0.0085), furMat(0xffffff, len, 0.02 + len * 0.1, curFur), count);
    var d = new THREE.Object3D(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), n = 0, tries = 0, nrm = new THREE.Vector3();
    while (n < count && tries++ < count * 12) {
      v.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1); if (v.lengthSq() > 1 || v.lengthSq() < 0.05) continue; v.normalize();
      if (opts.pass && !opts.pass(v)) continue;
      nrm.set(v.x / (rx * rx), v.y / (ry * ry), v.z / (rz * rz)).normalize();
      nrm.x += (Math.random() - .5) * .6; nrm.y += (Math.random() - .5) * .6 - 0.2; nrm.z += (Math.random() - .5) * .6; nrm.normalize();
      d.position.set(v.x * rx, v.y * ry, v.z * rz); d.quaternion.setFromUnitVectors(up, nrm);
      d.scale.set(1, 0.6 + Math.random() * 0.9, 1); d.updateMatrix(); im.setMatrixAt(n++, d.matrix);
    }
    im.count = n; tintVar(im, n, hex, 0.5); im.frustumCulled = false; parent.add(im); return im;
  }
  function limbFur(group, r, len, hex, count) {
    count = Math.round(count * Q * 1.8);
    var L = 0.1, im = new THREE.InstancedMesh(strandGeo(L, 0.0085), furMat(0xffffff, L, 0.022, curFur), count), d = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3();
    for (var i = 0; i < count; i++) {
      var a = Math.random() * 6.283, y = -Math.random() * len; nrm.set(Math.cos(a), -0.25 - Math.random() * .3, Math.sin(a)).normalize();
      d.position.set(Math.cos(a) * r, y, Math.sin(a) * r); d.quaternion.setFromUnitVectors(up, nrm); d.scale.set(1, .7 + Math.random() * .8, 1); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
    }
    tintVar(im, count, hex, 0.5); im.frustumCulled = false; group.add(im);
  }
  /* damped spring: fur lags behind movement, overshoots, settles; impulses make it flare */
  function furStep(u, dt, vx, vy, vz) {
    var f = u.fur; if (!f) return;
    var c = Math.cos(u.yaw), s = Math.sin(u.yaw);
    var lx = vx * c - vz * s, lz = vx * s + vz * c;
    var tx = -lx * 0.03, ty = -vy * 0.03 - 0.03, tz = -lz * 0.03, L = Math.sqrt(tx * tx + tz * tz);
    if (L > 0.1) { tx *= 0.1 / L; tz *= 0.1 / L; }
    var k = 90, cdamp = 8;
    f.sv.x += ((tx - f.sw.x) * k - f.sv.x * cdamp) * dt; f.sv.y += ((ty - f.sw.y) * k - f.sv.y * cdamp) * dt; f.sv.z += ((tz - f.sw.z) * k - f.sv.z * cdamp) * dt;
    f.sw.x += f.sv.x * dt; f.sw.y += f.sv.y * dt; f.sw.z += f.sv.z * dt;
    f.uSway.value.copy(f.sw); f.uTime.value = T;
  }
  function glossyEye(parent, x, y, z, rad, withVeins, irisHex) {
    var tex = withVeins ? veinTexture() : null;
    var eye = mesh(parent, new THREE.SphereGeometry(rad, 32, 24), new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: tex, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }), x, y, z, true);
    var iris = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.58, 24, 16), new THREE.MeshPhysicalMaterial({ color: irisHex, roughness: 0.2, clearcoat: 1 })); iris.position.z = rad * 0.5; eye.add(iris);
    var pup = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.42, 24, 16), new THREE.MeshPhysicalMaterial({ color: 0x020203, roughness: 0.05, clearcoat: 1 })); pup.position.z = rad * 0.66; eye.add(pup);
    var glint = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); glint.position.set(rad * 0.16, rad * 0.2, rad * 0.98); eye.add(glint);
    return eye;
  }
  function toothRow(parent, n, spread, yBase, curve, z, w, h, hex, flip) {
    var tm = new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.35, clearcoat: 0.6 });
    for (var i = 0; i < n; i++) {
      var f = n === 1 ? 0 : i / (n - 1) * 2 - 1, x = f * spread, y = yBase + curve * f * f;
      var t = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03, 1, 1, 1), tm); t.position.set(x, y, z - Math.abs(f) * z * 0.22); t.rotation.y = -f * 0.5; t.rotation.z = -f * curve * 0.4; parent.add(t);
    }
  }

  // ------------------------------------------------------------------ FUZZO
  function buildFuzzo() {
    curFur = newFur();
    var root = new THREE.Group(), fur = mat(0x050408, 1), white = mat(0xf2eef0, 0.4), band = mat(0xd9d2d6, 1);
    var u = { root: root, legs: [], arms: [] };
    var body = new THREE.Group(); body.position.y = 0.85; root.add(body); u.body = body;
    var torso = mesh(body, new THREE.SphereGeometry(0.46, 32, 24), fur, 0, 0, 0, true); torso.scale.set(1, 1.08, 0.88);
    function noMouth(v) { return !(v.z > 0.45 && v.y < 0.12 && v.y > -0.55); }
    strands(body, 2400, 0.46, 0.5, 0.4, 0.1, 0x0c0a10, { pass: noMouth });
    // white scratch stripes: dense white strands on diagonal bands
    strands(body, 700, 0.47, 0.51, 0.41, 0.14, 0xe6e0e3, { w: 0.011, dens: 1.3, pass: function (v) { if (!noMouth(v)) return false; for (var k = -1; k <= 1; k++) { if (Math.abs(v.y - 0.9 * v.x - k * 0.34 + 0.07 * Math.sin(v.x * 34)) < 0.042) return true; } return false; } });
    // grin: dark cavity + two rows of real teeth
    var gr = new THREE.Group(); gr.position.set(0, -0.12, 0.38); body.add(gr); u.grin = gr;
    var cav = new THREE.Mesh(new THREE.CircleGeometry(0.27, 24), new THREE.MeshBasicMaterial({ color: 0x0a0204 })); cav.scale.set(1, 0.42, 1); cav.position.z = 0.012; gr.add(cav);
    toothRow(gr, 13, 0.24, 0.035, 0.07, 0.03, 0.038, 0.07, 0xf5f0ee, false);
    toothRow(gr, 13, 0.22, -0.045, 0.06, 0.028, 0.038, 0.06, 0xece6e2, true);
    var head = new THREE.Group(); head.position.set(0, 0.52, 0.12); body.add(head); u.head = head;
    strands(head, 350, 0.17, 0.12, 0.15, 0.09, 0x0c0a10); head.children[head.children.length - 1].position.set(0, -0.02, -0.05);
    u.eyes = [];
    for (var sgn = -1; sgn <= 1; sgn += 2) { var eye = glossyEye(head, sgn * 0.18, 0.06, 0.1, 0.205, false, 0x1a1a1f); eye.rotation.y = -sgn * 0.12; u.eyes.push(eye); }
    for (var a = -1; a <= 1; a += 2) {
      var arm = limb(body, 0.105, 0.52, fur, a * 0.52, 0.2, 0); arm.rotation.z = a * 0.18; u.arms.push(arm); limbFur(arm, 0.105, 0.5, 0x0c0a10, 160);
      var wr = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.055, 12), band); wr.position.y = -0.2; arm.add(wr);
      var hand = mesh(arm, new THREE.SphereGeometry(0.15, 16, 12), fur, 0, -0.56, 0.02, true); hand.scale.set(1, 0.85, 1);
      var leg = limb(root, 0.125, 0.56, fur, a * 0.21, 0.6, 0); u.legs.push(leg); limbFur(leg, 0.125, 0.55, 0x0c0a10, 170);
      var lb = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.05, 12), band); lb.position.y = -0.2; leg.add(lb);
      var lb2 = lb.clone(); lb2.position.y = -0.38; leg.add(lb2);
      var foot = mesh(leg, new THREE.SphereGeometry(0.17, 16, 12), fur, 0, -0.56, 0.07, true); foot.scale.set(1, 0.55, 1.35);
    }
    root.scale.setScalar(1.15); root.visible = false; scene.add(root);
    u.pos = new THREE.Vector3(); u.leapT = -1; u.leapFrom = new THREE.Vector3(); u.leapTo = new THREE.Vector3(); u.cd = 1.5; u.roar = 0;
    u.target = null; u.yaw = 0; u.fur = curFur; u.prev = new THREE.Vector3(); u.py = 0;
    return u;
  }

  // ------------------------------------------------------------------ GAWKER
  function armPair(spine, a, skin) {
    var sh = new THREE.Group(); sh.position.set(a * 0.12, 1.05, 0); spine.add(sh);
    var up = new THREE.Group(); up.rotation.z = -a * 1.0; sh.add(up);
    var u1 = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, 0.55, 10), skin); u1.position.y = 0.275; up.add(u1); u1.castShadow = true;
    var el = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), skin); el.position.y = 0.55; up.add(el);
    var fo = new THREE.Group(); fo.position.y = 0.55; fo.rotation.z = a * 1.95; up.add(fo);
    var f1 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.038, 0.34, 10), skin); f1.position.y = 0.17; fo.add(f1);
    var hand = new THREE.Group(); hand.position.y = 0.36; fo.add(hand);
    var palm = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), skin); palm.scale.set(1, 0.9, 0.6); hand.add(palm);
    for (var i = -2; i <= 1; i++) {
      var fg = new THREE.Group(); fg.position.set(i * 0.03 + 0.015, 0.04, 0.0); fg.rotation.z = a * (0.2 + (i + 2) * 0.1); fg.rotation.x = -0.25; hand.add(fg);
      var s1 = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.011, 0.09, 6), skin); s1.position.y = 0.045; fg.add(s1);
      var s2 = new THREE.Group(); s2.position.y = 0.09; s2.rotation.x = 0.7; fg.add(s2); var s2m = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.0085, 0.07, 6), skin); s2m.position.y = 0.035; s2.add(s2m);
      var nail = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 5), mat(0x3a2a30, 0.4)); nail.position.set(0, 0.07, 0.006); s2.add(nail);
    }
    return sh;
  }
  function buildGawker() {
    curFur = newFur();
    var root = new THREE.Group(), skin = skinMat(0x6e5566);
    var u = { root: root, legs: [], arms: [] };
    var spine = new THREE.Group(); spine.position.y = 0.55; root.add(spine); u.spine = spine;
    // tapered neck, flaring into the eye bridge
    var prof = [[0.3, 0], [0.22, 0.18], [0.13, 0.55], [0.088, 0.95], [0.092, 1.2], [0.15, 1.4], [0.27, 1.52], [0.34, 1.6], [0.2, 1.68], [0.0, 1.7]].map(function (p) { return new THREE.Vector2(p[0], p[1]); });
    var neck = mesh(spine, new THREE.LatheGeometry(prof, 28), skin, 0, 0, 0); u.neck = neck;
    var eyeGroup = new THREE.Group(); eyeGroup.position.set(0, 1.64, 0.04); spine.add(eyeGroup); u.eyeGroup = eyeGroup;
    u.eyes = [];
    for (var s = -1; s <= 1; s += 2) { var eye = glossyEye(eyeGroup, s * 0.215, 0.0, 0.0, 0.215, true, 0x15151a); eye.rotation.y = -s * 0.08; u.eyes.push(eye); }
    u.arms.push(armPair(spine, -1, skin)); u.arms.push(armPair(spine, 1, skin));
    // fuzzy skirt with the big toothy grin
    var skirt = new THREE.Group(); skirt.position.y = 0.12; spine.add(skirt); u.skirt = skirt;
    var ball = mesh(skirt, new THREE.SphereGeometry(0.44, 32, 24), mat(0x120a18, 1), 0, 0, 0, true); ball.scale.set(1.05, 0.68, 1);
    function noGrin(v) { return !(v.z > 0.5 && Math.abs(v.y) < 0.5 && Math.abs(v.x) < 0.8); }
    strands(skirt, 2400, 0.46, 0.31, 0.46, 0.17, 0x1d1126, { w: 0.012, pass: noGrin });
    strands(skirt, 600, 0.47, 0.32, 0.47, 0.15, 0x3a2446, { w: 0.011, pass: noGrin });
    var teeth = new THREE.Group(); teeth.position.set(0, 0.04, 0.4); skirt.add(teeth); u.teeth = teeth;
    var cav = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24), new THREE.MeshBasicMaterial({ color: 0x0a0204 })); cav.scale.set(1, 0.4, 1); cav.position.z = 0.015; teeth.add(cav);
    toothRow(teeth, 15, 0.27, 0.03, 0.05, 0.03, 0.036, 0.068, 0xd8d0be, false);
    toothRow(teeth, 15, 0.25, -0.04, 0.045, 0.028, 0.036, 0.055, 0xcfc7b4, true);
    for (var l = -1; l <= 1; l += 2) {
      var leg = limb(root, 0.052, 0.62, skin, l * 0.17, 0.62, 0); u.legs.push(leg);
      var knee = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), skin); knee.position.y = -0.32; leg.add(knee);
      var ank = mesh(leg, new THREE.SphereGeometry(0.06, 10, 8), skin, 0, -0.62, 0, true);
      var foot = mesh(leg, new THREE.SphereGeometry(0.11, 14, 10), skin, 0, -0.64, 0.08, true); foot.scale.set(1.1, 0.42, 1.6);
      for (var tI = -1; tI <= 1; tI++) { var toe = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), skin); toe.position.set(tI * 0.05, -0.65, 0.2); leg.add(toe); }
    }
    root.scale.setScalar(1.0); root.visible = false; scene.add(root);
    u.pos = new THREE.Vector3(); u.yaw = 0; u.stare = 0; u.target = null; u.tickT = 0; u.fur = curFur; u.prev = new THREE.Vector3(); u.py = 0;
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
    if (!hud) makeHud(); built = true; resetPets();
  }

  function resetPets() {
    if (!built) return;
    var p = P.pos;
    own.fuzzo = own.gawker = false; awake = false; fuzzo.pos.set(p.x - 2, 0, p.z + 1.5); gawker.pos.set(p.x + 2, 0, p.z + 1.5);
    fuzzo.leapT = -1; fuzzo.cd = 2; gawker.stare = 0; roarCd = 5; stareCd = 5; shieldAcc = 0; tick = 0;
    P.petSpeed = 1;
  }

  // ------------------------------------------------------------------ HUD
  function makeHud() {
    hud = document.createElement('div');
    hud.id = 'vaPetHud';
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
    hud.roar = badge('Z', 'ROAR', '#ff9f43', roar);
    hud.stare = badge('B', 'STARE', '#ff3b4e', stare);
    document.body.appendChild(hud);
    toast = document.createElement('div');
    toast.style.cssText = 'position:fixed;left:0;right:0;top:30%;text-align:center;pointer-events:none;z-index:6;opacity:0;font-family:Bungee,Impact,system-ui,sans-serif;font-size:clamp(18px,4vw,34px);letter-spacing:.12em;color:#fff;text-shadow:0 0 16px #000,0 0 22px currentColor;transition:opacity .15s;';
    document.body.appendChild(toast);
    if (VA.HudEdit && VA.HudEdit.apply) VA.HudEdit.apply();   // restore the player's saved HUD layout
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
    if (!built || !own.fuzzo || !playing()) return;
    if (!awake) { say('FUZZO IS ASLEEP', '#9a8f99'); return; }
    if (roarCd > 0) return;
    roarCd = ROAR_CD; fuzzo.fur.sv.y += 7; fuzzo.roar = 0.6; fuzzo.leapT = -1;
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
    if (!built || !own.gawker || !playing()) return;
    if (!awake) { say('GAWKER IS ASLEEP', '#9a8f99'); return; }
    if (stareCd > 0) return;
    stareCd = STARE_CD; gawker.fur.sv.y += 6; gawker.stare = 0.8;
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
        u.fur.sv.y += 5; u.leapT = -1; u.y = 0; u.cd = 2.2 / ((Pets.rage || 0) > 0 ? 2 : 1);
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
    furStep(u, dt, (u.pos.x - u.prev.x) / dt, ((u.y || 0) - u.py) / dt, (u.pos.z - u.prev.z) / dt); u.prev.copy(u.pos); u.py = u.y || 0;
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
    u.arms[0].rotation.z = Math.sin(T * 3) * 0.06; u.arms[1].rotation.z = Math.sin(T * 3.3) * 0.06;
    furStep(u, dt, (u.pos.x - u.prev.x) / dt, 0, (u.pos.z - u.prev.z) / dt); u.prev.copy(u.pos);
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
    if (toastUntil && performance.now() > toastUntil) { toast.style.opacity = 0; toastUntil = 0; }
    hud.style.display = playing() && (own.fuzzo || own.gawker) ? 'flex' : 'none';
    hud.roar.style.display = own.fuzzo ? '' : 'none'; hud.stare.style.display = own.gawker ? '' : 'none';
    var a = hud.roar, b = hud.stare;
    if (!awake) { a.fill.style.width = '0'; b.fill.style.width = '0'; a.style.opacity = b.style.opacity = 0.4; a.txt.textContent = '[Z] zzz'; b.txt.textContent = '[B] zzz'; return; }
    a.fill.style.width = (roarCd > 0 ? (1 - roarCd / ROAR_CD) : 1) * 100 + '%';
    b.fill.style.width = (stareCd > 0 ? (1 - stareCd / STARE_CD) : 1) * 100 + '%';
    a.style.opacity = roarCd > 0 ? 0.6 : 1; b.style.opacity = stareCd > 0 ? 0.6 : 1;
    a.txt.textContent = '[Z] ROAR' + (roarCd > 0 ? ' ' + Math.ceil(roarCd) : '');
    b.txt.textContent = '[B] STARE' + (stareCd > 0 ? ' ' + Math.ceil(stareCd) : '');
  }

  var Pets = VA.Pets = {};
  Pets.update = function (dt) {
    if (!built) build();
    if (!built) return;
    T += dt; if (Pets.rage > 0) Pets.rage = Math.max(0, Pets.rage - dt);
    var on = playing();
    fuzzo.root.visible = on && own.fuzzo; gawker.root.visible = on && own.gawker;
    if (!on) { beam.visible = false; updateHud(); return; }
    roarCd = Math.max(0, roarCd - dt); stareCd = Math.max(0, stareCd - dt);
    if (own.fuzzo) updateFuzzo(dt);
    if (own.gawker) updateGawker(dt); else beam.visible = false;
    P.petSpeed = own.gawker && awake ? 1.12 : 1;
    // Thick Fur: +1.5 shield per second up to 25
    if (own.fuzzo && awake && P.shield < 25) {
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
    if (e.code === 'KeyZ') roar(); else if (e.code === 'KeyB') stare();
  });
  if (VA.bus && VA.bus.on) {
    VA.bus.on('start', function () { if (built) resetPets(); });
    VA.bus.on('gameover', function () { if (built) { fuzzo.root.visible = gawker.root.visible = false; beam.visible = false; if (hud) hud.style.display = 'none'; } });
  }
  Pets.unlock = function (name) {
    if (!built) build(); if (!built || own[name]) return;
    own[name] = true; var u = name === 'fuzzo' ? fuzzo : gawker;
    u.pos.set(P.pos.x + (name === 'fuzzo' ? -2 : 2), 0, P.pos.z + 1.5);
    ringFx(u.pos.x, 0.2, u.pos.z, name === 'fuzzo' ? 0xffa63d : 0xff2a3a, 5, 0.8);
    if (name === 'fuzzo') roarCd = 3; else stareCd = 3;
  };
  Pets.awaken = function () {
    if (!built || awake) return; awake = true; roarCd = stareCd = 0;
    [fuzzo, gawker].forEach(function (u) { ringFx(u.pos.x, 0.2, u.pos.z, 0xfff1b0, 7, 1.1); });
    ringFx(P.pos.x, 0.2, P.pos.z, 0xfff1b0, 9, 1.2);
  };
  Pets.ensureHud = function () { if (!hud) makeHud(); return hud; };   // the HUD layout editor needs the badges before a match
  Pets.isAwake = function () { return awake; };
  Pets.owns = function (n) { return !!own[n]; };
  Pets.roar = roar; Pets.stare = stare;
  Pets.debug = function () { return { fuzzo: fuzzo, gawker: gawker }; };
})();
