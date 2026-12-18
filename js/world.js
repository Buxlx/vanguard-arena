/* world.js - Vanguard Arena preview: renderer, scene, arena, toon helpers, particles. Classic script. */
(function () {
  'use strict';
  var VA = window.VA = window.VA || {};
  VA.colliders = VA.colliders || [];
  VA.SPAWN = VA.SPAWN || new THREE.Vector3(0, 0, 8);

  var OUTLINE_HEX = 0x14102b;

  // ---------------------------------------------------------------- style
  var STYLE = null;
  function styleNow() { return (VA.settings && VA.settings.style === 'real') ? 'real' : 'toon'; }
  function isReal() { if (!STYLE) STYLE = styleNow(); return STYLE === 'real'; }
  var envTex = null;
  var hslTmp = { h: 0, s: 0, l: 0 };

  // ---------------------------------------------------------------- toon
  var gradientMap = null;
  function getGradient() {
    if (gradientMap) return gradientMap;
    // brighter low step than before: a harsh near-black shadow band was muddying
    // every lit character/floor surface and fighting the bright toon palette.
    // lighting is linear and the output is sRGB-encoded.
    var data = new Uint8Array([72, 130, 184, 232]);
    gradientMap = new THREE.DataTexture(data, 4, 1, THREE.LuminanceFormat, THREE.UnsignedByteType);
    gradientMap.minFilter = THREE.NearestFilter;
    gradientMap.magFilter = THREE.NearestFilter;
    gradientMap.generateMipmaps = false;
    gradientMap.needsUpdate = true;
    return gradientMap;
  }

  // Unlit colour material with sRGB-correct colour, not tone mapped (keeps punchy colours).
  function basicMat(hex, extra) {
    var m = new THREE.MeshBasicMaterial(extra || {});
    m.color.setHex(hex).convertSRGBToLinear();
    m.toneMapped = false;
    return m;
  }

  VA.toon = function (color, opts) {
    opts = opts || {};
    var real = isReal();
    var c = new THREE.Color(color === undefined ? 0xffffff : color);
    if (!real) {
      c.getHSL(hslTmp);
      if (hslTmp.s > 0.06) c.setHSL(hslTmp.h, Math.min(1, hslTmp.s * 1.3), hslTmp.l); // more vivid palette
    }
    c.convertSRGBToLinear();
    var p;
    if (real) {
      p = {
        color: c,
        roughness: opts.roughness !== undefined ? opts.roughness : 0.72,
        metalness: opts.metalness !== undefined ? opts.metalness : 0.05,
        envMapIntensity: 0.6
      };
      if (envTex) p.envMap = envTex;
    } else {
      p = { color: c, gradientMap: getGradient() };
    }
    if (opts.emissive !== undefined) {
      p.emissive = new THREE.Color(opts.emissive).convertSRGBToLinear();
      p.emissiveIntensity = opts.emissiveIntensity !== undefined ? opts.emissiveIntensity : 1;
    }
    return real ? new THREE.MeshStandardMaterial(p) : new THREE.MeshToonMaterial(p);
  };

  // ------------------------------------------------------------- outlines
  var outlineMats = {};
  function getOutlineMat(t) {
    var key = t.toFixed(4);
    if (outlineMats[key]) return outlineMats[key];
    var m = new THREE.ShaderMaterial({
      uniforms: { uThick: { value: t }, uColor: { value: new THREE.Color(OUTLINE_HEX) } },
      vertexShader: [
        'uniform float uThick;',
        'void main(){',
        '  vec3 s = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));',
        '  vec3 off = normal * uThick / max(s, vec3(0.0001));',
        '  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position + off, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: 'uniform vec3 uColor; void main(){ gl_FragColor = vec4(uColor, 1.0); }',
      side: THREE.BackSide,
      fog: false
    });
    outlineMats[key] = m;
    return m;
  }

  // Geometry with smoothed normals (so hard edges do not open gaps); cached on source geometry.
  function getOutlineGeo(geo) {
    if (geo.userData && geo.userData._outlineGeo) return geo.userData._outlineGeo;
    var pos = geo.attributes.position;
    var n = pos.count;
    var og = new THREE.BufferGeometry();
    og.setAttribute('position', pos);
    if (geo.index) og.setIndex(geo.index);
    var nrm = new Float32Array(n * 3);
    var i, x, y, z;
    if (geo.type === 'BoxGeometry') {
      for (i = 0; i < n; i++) {
        x = pos.getX(i); y = pos.getY(i); z = pos.getZ(i);
        nrm[i * 3] = x >= 0 ? 1 : -1; nrm[i * 3 + 1] = y >= 0 ? 1 : -1; nrm[i * 3 + 2] = z >= 0 ? 1 : -1;
      }
    } else {
      var src = geo.attributes.normal;
      var sums = {}, keys = new Array(n), k, s;
      for (i = 0; i < n; i++) {
        k = Math.round(pos.getX(i) * 1000) + '_' + Math.round(pos.getY(i) * 1000) + '_' + Math.round(pos.getZ(i) * 1000);
        keys[i] = k;
        s = sums[k] || (sums[k] = [0, 0, 0]);
        if (src) { s[0] += src.getX(i); s[1] += src.getY(i); s[2] += src.getZ(i); }
        else { s[0] += pos.getX(i); s[1] += pos.getY(i); s[2] += pos.getZ(i); }
      }
      for (i = 0; i < n; i++) {
        s = sums[keys[i]];
        var l = Math.sqrt(s[0] * s[0] + s[1] * s[1] + s[2] * s[2]) || 1;
        nrm[i * 3] = s[0] / l; nrm[i * 3 + 1] = s[1] / l; nrm[i * 3 + 2] = s[2] / l;
      }
    }
    og.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    geo.userData = geo.userData || {};
    geo.userData._outlineGeo = og;
    return og;
  }

  function noRaycast() {}

  VA.addOutline = function (obj, thickness) {
    if (!obj || isReal()) return obj;
    var t = thickness === undefined ? 0.035 : thickness;
    var list = [];
    obj.traverse(function (o) {
      if (o.isMesh && !o.userData.isOutline && !o.userData.hasOutline && o.geometry && o.geometry.attributes.position) list.push(o);
    });
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      var o = new THREE.Mesh(getOutlineGeo(m.geometry), getOutlineMat(t));
      o.userData.isOutline = true;
      o.frustumCulled = false;
      o.castShadow = false;
      o.receiveShadow = false;
      o.raycast = noRaycast;
      o.matrixAutoUpdate = false;
      o.updateMatrix();
      m.userData.hasOutline = true;
      m.add(o);
    }
    return obj;
  };
  // Other modules (enemies) batch their outline shells onto the same shader.
  VA.outlineMat = getOutlineMat;
  VA.getOutlineGeo = getOutlineGeo;

  // ------------------------------------------------------------- raycast
  VA.rayWorld = function (ox, oy, oz, dx, dy, dz, maxDist) {
    var cols = VA.colliders, best = Infinity;
    var lim = maxDist === undefined ? Infinity : maxDist;
    var ix = dx !== 0 ? 1 / dx : Infinity, iy = dy !== 0 ? 1 / dy : Infinity, iz = dz !== 0 ? 1 / dz : Infinity;
    for (var i = 0; i < cols.length; i++) {
      var c = cols[i], t1, t2, tmin = -Infinity, tmax = Infinity, tmp;
      if (dx !== 0) {
        t1 = (c.minX - ox) * ix; t2 = (c.maxX - ox) * ix;
        if (t1 > t2) { tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2;
      } else if (ox < c.minX || ox > c.maxX) continue;
      if (dy !== 0) {
        t1 = (c.minY - oy) * iy; t2 = (c.maxY - oy) * iy;
        if (t1 > t2) { tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2;
      } else if (oy < c.minY || oy > c.maxY) continue;
      if (dz !== 0) {
        t1 = (c.minZ - oz) * iz; t2 = (c.maxZ - oz) * iz;
        if (t1 > t2) { tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2;
      } else if (oz < c.minZ || oz > c.maxZ) continue;
      if (tmax < 0 || tmin > tmax) continue;
      var hit = tmin >= 0 ? tmin : 0; // origin inside box counts as hit at 0
      if (hit < best && hit <= lim) best = hit;
    }
    return best;
  };

  // ----------------------------------------------------------- world state
  var World = VA.World = VA.World || {};
  World.pops = [];
  var renderer = null, scene = null, camera = null, sky = null, sun = null;
  var composer = null, bloomPass = null; // optional post-processing; render() falls back cleanly if unavailable
  var orbitAngle = 0;
  var POP_MAX = 120;
  var tierQ = 'high';
  var popGeo = null;

  var matCache = {};
  function mat(hex) {
    return matCache[hex] || (matCache[hex] = VA.toon(hex));
  }
  function lighten(hex, f) {
    var c = new THREE.Color(hex);
    c.lerp(new THREE.Color(0xffffff), f);
    return c.getHex();
  }
  function darken(hex, f) {
    var c = new THREE.Color(hex);
    c.lerp(new THREE.Color(OUTLINE_HEX), f);
    return c.getHex();
  }

  var unitBox = null;

  // seeded random so the layout is identical on every load
  var seedState = 90210;
  function srnd() {
    seedState = (seedState + 0x6D2B79F5) | 0;
    var t = Math.imul(seedState ^ (seedState >>> 15), 1 | seedState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function sr(a, b) { return a + srnd() * (b - a); }
  function vary(hex, amt) {
    var c = new THREE.Color(hex), h = { h: 0, s: 0, l: 0 };
    c.getHSL(h);
    c.setHSL((h.h + (srnd() - 0.5) * amt * 0.15 + 1) % 1, h.s, Math.max(0, Math.min(1, h.l + (srnd() - 0.5) * amt)));
    return c.getHex();
  }

  // ----------------------------------------------------- procedural textures
  function tex(canvas, srgb, rx, ry) {
    var t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (rx) t.repeat.set(rx, ry || rx);
    if (srgb) t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 1; // anisotropic filtering multiplies texture samples per pixel (floor is full-screen)
    return t;
  }
  function mkCanvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function grain(g, size, amt) {
    var id = g.getImageData(0, 0, size, size), d = id.data;
    for (var i = 0; i < d.length; i += 4) {
      var n = (Math.random() - 0.5) * amt;
      d[i] += n; d[i + 1] += n; d[i + 2] += n;
    }
    g.putImageData(id, 0, 0);
  }
  // soft blotches, drawn wrapped so the texture tiles seamlessly
  function blotches(g, size, n, rgb, aMax, rMin, rMax) {
    for (var i = 0; i < n; i++) {
      var x = rnd(0, size), y = rnd(0, size), r = rnd(rMin, rMax), a = rnd(aMax * 0.3, aMax);
      for (var ox = -size; ox <= size; ox += size) {
        for (var oy = -size; oy <= size; oy += size) {
          var cx = x + ox, cy = y + oy;
          if (cx + r < 0 || cx - r > size || cy + r < 0 || cy - r > size) continue;
          var gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
          gr.addColorStop(0, 'rgba(' + rgb + ',' + a.toFixed(3) + ')');
          gr.addColorStop(1, 'rgba(' + rgb + ',0)');
          g.fillStyle = gr;
          g.fillRect(cx - r, cy - r, r * 2, r * 2);
        }
      }
    }
  }

  function makeFloorTexture() {
    // Glossy periwinkle arena tiles (reference: light blue-lavender floor with
    // visible panel seams and soft sheen).
    var c = mkCanvas(256), g = c.getContext('2d');
    g.fillStyle = '#8ea2f4'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#9bafff'; g.fillRect(0, 0, 128, 128); g.fillRect(128, 128, 128, 128);
    var sheen = g.createLinearGradient(0, 0, 256, 256);
    sheen.addColorStop(0, 'rgba(255,255,255,0.16)'); sheen.addColorStop(0.5, 'rgba(255,255,255,0)'); sheen.addColorStop(1, 'rgba(255,255,255,0.10)');
    g.fillStyle = sheen; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#6a7ce6'; g.lineWidth = 5;
    g.strokeRect(2, 2, 252, 252);
    g.strokeStyle = 'rgba(255,255,255,0.38)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.moveTo(0, 128); g.lineTo(256, 128); g.stroke();
    grain(g, 256, 6);
    return tex(c, true, 20, 20);
  }

  function makeConcreteFloor() {
    var S = 512, c = mkCanvas(S), g = c.getContext('2d'), i, j;
    for (i = 0; i < 2; i++) for (j = 0; j < 2; j++) {
      var t = Math.round(rnd(172, 192));
      g.fillStyle = 'rgb(' + t + ',' + (t + 3) + ',' + (t + 7) + ')';
      g.fillRect(i * 256, j * 256, 256, 256);
    }
    blotches(g, S, 34, '58,60,66', 0.16, 25, 90);
    blotches(g, S, 26, '235,236,238', 0.14, 20, 70);
    grain(g, S, 24);
    // hairline cracks
    g.strokeStyle = 'rgba(45,47,52,0.45)'; g.lineWidth = 1.2;
    for (i = 0; i < 4; i++) {
      var x = rnd(20, S - 20), y = rnd(20, S - 20);
      g.beginPath(); g.moveTo(x, y);
      for (j = 0; j < 7; j++) { x += rnd(-14, 14); y += rnd(4, 16); g.lineTo(x, y); }
      g.stroke();
    }
    // joints
    g.strokeStyle = 'rgba(52,56,62,0.9)'; g.lineWidth = 5;
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(S, 0); g.moveTo(0, 256); g.lineTo(S, 256); g.moveTo(0, S); g.lineTo(S, S);
    g.moveTo(0, 0); g.lineTo(0, S); g.moveTo(256, 0); g.lineTo(256, S); g.moveTo(S, 0); g.lineTo(S, S);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, 4); g.lineTo(S, 4); g.moveTo(0, 260); g.lineTo(S, 260);
    g.moveTo(4, 0); g.lineTo(4, S); g.moveTo(260, 0); g.lineTo(260, S);
    g.stroke();
    return tex(c, true, 21, 21);
  }

  function makeRoughMap(rx, base, vary) {
    var c = mkCanvas(256), g = c.getContext('2d');
    g.fillStyle = 'rgb(' + base + ',' + base + ',' + base + ')'; g.fillRect(0, 0, 256, 256);
    blotches(g, 256, 30, '255,255,255', vary / 255, 20, 70);
    blotches(g, 256, 30, '0,0,0', vary / 255, 20, 70);
    grain(g, 256, 40);
    return tex(c, false, rx, rx);
  }

  // grey height maps (<= 512 px) for bump mapping in 'real'
  function makeBumpSolid() {
    var S = 256, c = mkCanvas(S), g = c.getContext('2d'), i;
    g.fillStyle = 'rgb(170,170,170)'; g.fillRect(0, 0, S, S);
    blotches(g, S, 16, '255,255,255', 0.25, 12, 50);
    blotches(g, S, 16, '0,0,0', 0.25, 12, 50);
    grain(g, S, 46);
    g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineWidth = 3;
    for (i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, i * 64); g.lineTo(S, i * 64); g.stroke(); }
    g.lineWidth = 5; g.strokeRect(2, 2, S - 4, S - 4);
    return tex(c, false, 1, 1);
  }
  function makeBumpFloor() {
    var S = 512, c = mkCanvas(S), g = c.getContext('2d');
    g.fillStyle = 'rgb(160,160,160)'; g.fillRect(0, 0, S, S);
    blotches(g, S, 30, '255,255,255', 0.2, 20, 80);
    blotches(g, S, 30, '0,0,0', 0.2, 20, 80);
    grain(g, S, 60);
    g.strokeStyle = 'rgba(0,0,0,0.95)'; g.lineWidth = 6;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(S, 0); g.moveTo(0, 256); g.lineTo(S, 256); g.moveTo(0, 0); g.lineTo(0, S); g.moveTo(256, 0); g.lineTo(256, S); g.stroke();
    return tex(c, false, 21, 21);
  }

  function makeCrateTexture() {
    var S = 256, c = mkCanvas(S), g = c.getContext('2d'), i, k;
    g.fillStyle = 'rgb(238,232,222)'; g.fillRect(0, 0, S, S);
    for (i = 0; i < 4; i++) {
      var t = Math.round(rnd(-14, 6));
      g.fillStyle = 'rgba(' + (t < 0 ? '60,40,20' : '255,255,255') + ',' + (Math.abs(t) / 60).toFixed(2) + ')';
      g.fillRect(0, i * 64, S, 64);
      for (k = 0; k < 16; k++) {
        var y = i * 64 + rnd(3, 61);
        g.strokeStyle = 'rgba(90,60,35,' + rnd(0.05, 0.16).toFixed(2) + ')'; g.lineWidth = rnd(0.6, 1.6);
        g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(S * 0.3, y + rnd(-3, 3), S * 0.6, y + rnd(-3, 3), S, y + rnd(-2, 2)); g.stroke();
      }
      g.strokeStyle = 'rgba(40,28,16,0.55)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, i * 64); g.lineTo(S, i * 64); g.stroke();
    }
    // frame and brace
    g.fillStyle = 'rgba(0,0,0,0.17)';
    g.fillRect(0, 0, S, 20); g.fillRect(0, S - 20, S, 20); g.fillRect(0, 0, 20, S); g.fillRect(S - 20, 0, 20, S);
    g.strokeStyle = 'rgba(0,0,0,0.15)'; g.lineWidth = 22;
    g.beginPath(); g.moveTo(14, 14); g.lineTo(S - 14, S - 14); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 2;
    g.strokeRect(21, 21, S - 42, S - 42);
    g.fillStyle = 'rgba(30,24,20,0.7)';
    [[10, 10], [S - 10, 10], [10, S - 10], [S - 10, S - 10]].forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], 3, 0, 6.3); g.fill(); });
    blotches(g, S, 14, '60,45,30', 0.12, 12, 40);
    grain(g, S, 20);
    return tex(c, true);
  }

  function makeWallTexture() {
    var S = 256, c = mkCanvas(S), g = c.getContext('2d');
    g.fillStyle = 'rgb(238,238,240)'; g.fillRect(0, 0, S, S);
    blotches(g, S, 26, '70,72,80', 0.12, 20, 70);
    blotches(g, S, 18, '255,255,255', 0.2, 15, 55);
    grain(g, S, 22);
    g.strokeStyle = 'rgba(30,32,40,0.38)'; g.lineWidth = 3;
    g.strokeRect(1.5, 1.5, S - 3, S - 3);
    g.strokeStyle = 'rgba(255,255,255,0.3)'; g.lineWidth = 1.5;
    g.strokeRect(5, 5, S - 10, S - 10);
    g.fillStyle = 'rgba(40,40,50,0.55)';
    [[16, 16], [S - 16, 16], [16, S - 16], [S - 16, S - 16]].forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], 3.2, 0, 6.3); g.fill(); });
    return tex(c, true);
  }

  function makeGroundTexture() {
    var S = 256, c = mkCanvas(S), g = c.getContext('2d');
    g.fillStyle = 'rgb(128,168,112)'; g.fillRect(0, 0, S, S);
    blotches(g, S, 50, '90,130,80', 0.3, 12, 50);
    blotches(g, S, 40, '170,200,130', 0.25, 10, 40);
    grain(g, S, 36);
    return tex(c, true, 80, 80);
  }

  var realTex = null;
  function getRealTex() {
    if (realTex) return realTex;
    realTex = { crate: makeCrateTexture(), wall: makeWallTexture(), crateRough: makeRoughMap(1, 175, 70), wallRough: makeRoughMap(1, 195, 60), bump: makeBumpSolid() };
    return realTex;
  }
  var solidMats = {};
  function solidMat(color, type) {
    var key = color + type;
    if (solidMats[key]) return solidMats[key];
    var T = getRealTex();
    var m = VA.toon(color, { roughness: 1, metalness: 0.03 });
    m.map = type === 'crate' ? T.crate : T.wall;
    m.roughnessMap = type === 'crate' ? T.crateRough : T.wallRough;
    m.bumpMap = T.bump; m.bumpScale = 0.6;
    m.needsUpdate = true;
    solidMats[key] = m;
    return m;
  }
  function texturedBox(w, h, d, tile) {
    var g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
    var f = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    var ou = Math.random(), ov = Math.random();
    for (var face = 0; face < 6; face++) {
      for (var v = 0; v < 4; v++) {
        var i = face * 4 + v;
        uv.setXY(i, uv.getX(i) * f[face][0] / tile + ou, uv.getY(i) * f[face][1] / tile + ov);
      }
    }
    return g;
  }

  var blobTex = null, blobMat = null, blobGeo = null;
  function contactShadow(cx, cz, w, d) {
    if (!blobMat) {
      var c = mkCanvas(64), g = c.getContext('2d');
      var gr = g.createRadialGradient(32, 32, 6, 32, 32, 32);
      gr.addColorStop(0, 'rgba(0,0,0,0.7)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      blobTex = new THREE.CanvasTexture(c);
      blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      blobMat.toneMapped = false;
      blobGeo = new THREE.PlaneGeometry(1, 1);
    }
    var b = new THREE.Mesh(blobGeo, blobMat);
    b.rotation.x = -Math.PI / 2;
    b.position.set(cx, 0.012, cz);
    b.scale.set(w + 1.8, d + 1.8, 1);
    b.renderOrder = 1;
    scene.add(b);
  }

  // Solid box: centre (cx,cz), size w x h x d, bottom y0. Registers AABB.
  function solid(cx, cz, w, h, d, color, y0, thick) {
    y0 = y0 || 0;
    color = vary(color, 0.09); // per-object colour variation
    var m;
    if (isReal()) {
      var type = (Math.max(w, d) <= 3.2 && h <= 3.2) ? 'crate' : 'wall';
      m = new THREE.Mesh(texturedBox(w, h, d, type === 'crate' ? 2 : 3), solidMat(color, type));
      m.position.set(cx, y0 + h / 2, cz);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
      if (y0 === 0 && h < 5 && w < 20 && d < 20) contactShadow(cx, cz, w, d);
    } else {
      m = new THREE.Mesh(unitBox, mat(color));
      m.scale.set(w, h, d);
      m.position.set(cx, y0 + h / 2, cz);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
      VA.addOutline(m, thick || 0.05);
      // lighter top trim and darker base trim (decor only)
      var tr = new THREE.Mesh(unitBox, mat(lighten(color, 0.45)));
      tr.scale.set((w + 0.14) / w, 0.14 / h, (d + 0.14) / d);
      tr.position.y = 0.5 - 0.07 / h;
      tr.receiveShadow = true;
      m.add(tr);
      if (h > 1.0) {
        var bs = new THREE.Mesh(unitBox, mat(darken(color, 0.35)));
        bs.scale.set((w + 0.1) / w, 0.28 / h, (d + 0.1) / d);
        bs.position.y = -0.5 + 0.14 / h;
        m.add(bs);
      }
    }
    VA.colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minY: y0, maxY: y0 + h, minZ: cz - d / 2, maxZ: cz + d / 2 });
    return m;
  }

  // ------------------------------------------------------------------ sky
  var PAL = {
    toon: { top: 0x1668ff, mid: 0x4aa8ff, hor: 0xb8e2ff, bot: 0xffe9cf },
    real: { top: 0x3b78c2, mid: 0x8cbae4, hor: 0xc9dcec, bot: 0xe4d9c8 }
  };
  var cloudGroup = null;

  function skyMaterial(linear, sunK) {
    var p = PAL[isReal() ? 'real' : 'toon'];
    function col(h) { var c = new THREE.Color(h); if (linear) c.convertSRGBToLinear(); return c; }
    return new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: col(p.top) }, mid: { value: col(p.mid) }, hor: { value: col(p.hor) }, bot: { value: col(p.bot) },
        sunDir: { value: new THREE.Vector3(30, 50, 20).normalize() },
        sunK: { value: sunK }
      },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: [
        'uniform vec3 top; uniform vec3 mid; uniform vec3 hor; uniform vec3 bot; uniform vec3 sunDir; uniform float sunK; varying vec3 vD;',
        'void main(){',
        '  vec3 d = normalize(vD); float h = d.y;',
        '  vec3 c = mix(hor, mid, smoothstep(0.0, 0.25, h));',
        '  c = mix(c, top, smoothstep(0.2, 0.9, h));',
        '  c = mix(c, bot, smoothstep(0.0, -0.3, h));',
        '  float s = max(dot(d, normalize(sunDir)), 0.0);',
        '  c += vec3(1.0, 0.92, 0.7) * (pow(s, 700.0) * 1.3 + smoothstep(0.99935, 0.99975, s) * 1.6 + pow(s, 40.0) * 0.28 + pow(s, 6.0) * 0.12) * sunK;',
        '  gl_FragColor = vec4(c, 1.0);',
        '}'
      ].join('\n')
    });
  }

  // Environment map for real mode: PMREM of the sky gradient
  function buildEnvironment() {
    try {
      var envScene = new THREE.Scene();
      var dome = new THREE.Mesh(new THREE.SphereGeometry(100, 16, 12), skyMaterial(true, 0.35));
      envScene.add(dome);
      var pm = new THREE.PMREMGenerator(renderer);
      var rt = pm.fromScene(envScene, 0, 1, 1000);
      envTex = rt.texture;
      pm.dispose();
      dome.geometry.dispose(); dome.material.dispose();
    } catch (e) {
      envTex = null;
      if (window.console) console.warn('PMREM environment failed', e);
    }
  }

  function makeCloudTexture() {
    var c = mkCanvas(256, 128), g = c.getContext('2d'), pass, i;
    var blobs = [];
    for (i = 0; i < 11; i++) {
      var u = i / 10;
      blobs.push([40 + u * 176 + rnd(-8, 8), 78 - Math.sin(u * Math.PI) * 26 + rnd(-6, 6), 20 + Math.sin(u * Math.PI) * 24 + rnd(0, 8)]);
    }
    for (pass = 0; pass < 2; pass++) {
      for (i = 0; i < blobs.length; i++) {
        var b = blobs[i], yy = b[1] + (pass === 0 ? 7 : 0);
        var gr = g.createRadialGradient(b[0], yy, 0, b[0], yy, b[2]);
        var rgb = pass === 0 ? '176,200,232' : '255,255,255';
        gr.addColorStop(0, 'rgba(' + rgb + ',0.95)');
        gr.addColorStop(0.6, 'rgba(' + rgb + ',0.6)');
        gr.addColorStop(1, 'rgba(' + rgb + ',0)');
        g.fillStyle = gr;
        g.fillRect(b[0] - b[2], yy - b[2], b[2] * 2, b[2] * 2);
      }
    }
    var t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  // One camera-facing quad batch (replaces dozens of Sprite draw calls and
  // the custom sky shader's per-pixel work with one cheap textured mesh).
  function buildBillboard(items, tex, additive, encode, opacityMul) {
    if (!items.length) return null;
    var n = items.length;
    var pos = new Float32Array(n * 4 * 3), corner = new Float32Array(n * 4 * 2), col = new Float32Array(n * 4 * 4), size = new Float32Array(n * 4 * 2), uv = new Float32Array(n * 4 * 2);
    var idx = new Uint16Array(n * 6);
    var cs = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
    for (var i = 0; i < n; i++) {
      var it = items[i];
      for (var k = 0; k < 4; k++) {
        var v = i * 4 + k;
        pos[v * 3] = it.x; pos[v * 3 + 1] = it.y; pos[v * 3 + 2] = it.z;
        corner[v * 2] = cs[k][0]; corner[v * 2 + 1] = cs[k][1];
        uv[v * 2] = cs[k][0] + 0.5; uv[v * 2 + 1] = cs[k][1] + 0.5;
        size[v * 2] = it.sx; size[v * 2 + 1] = it.sy;
        col[v * 4] = it.r; col[v * 4 + 1] = it.g; col[v * 4 + 2] = it.b; col[v * 4 + 3] = it.a * (opacityMul === undefined ? 1 : opacityMul);
      }
      idx[i * 6] = i * 4; idx[i * 6 + 1] = i * 4 + 1; idx[i * 6 + 2] = i * 4 + 2;
      idx[i * 6 + 3] = i * 4; idx[i * 6 + 4] = i * 4 + 2; idx[i * 6 + 5] = i * 4 + 3;
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aCorner', new THREE.BufferAttribute(corner, 2));
    g.setAttribute('aUv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 2));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 4));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    var mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, uEnc: { value: encode ? 1 : 0 } },
      transparent: true, depthWrite: false, fog: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: [
        'attribute vec2 aCorner; attribute vec2 aUv; attribute vec2 aSize; attribute vec4 aColor;',
        'varying vec2 vUv; varying vec4 vColor;',
        'void main() {',
        '  vUv = aUv; vColor = aColor;',
        '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
        '  mv.xy += aCorner * aSize;',
        '  gl_Position = projectionMatrix * mv;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform sampler2D map; uniform float uEnc;',
        'varying vec2 vUv; varying vec4 vColor;',
        'void main() {',
        '  vec4 t = texture2D(map, vUv);',
        '  vec3 c = vColor.rgb * t.rgb;',
        '  if (uEnc > 0.5) c = pow(max(c, vec3(0.0)), vec3(0.4545));',
        '  gl_FragColor = vec4(c, vColor.a * t.a);',
        '}'
      ].join('\n')
    });
    var mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = additive ? 2 : -9;
    mesh.userData.billboard = { items: items, pos: pos, col: col, size: size, geo: g };
    return mesh;
  }

  var cloudBatch = null, cloudItems = [];
  function buildClouds() {
    cloudItems.length = 0;
    var real = isReal();
    for (var i = 0; i < 14; i++) {
      var a = (i / 14) * Math.PI * 2 + (i % 3) * 0.2;
      var e = 0.14 + ((i * 37) % 10) / 10 * 0.42;
      var R = 215, ce = Math.cos(e);
      var sc = 80 + ((i * 53) % 7) * 12;
      cloudItems.push({ x: Math.cos(a) * ce * R, y: Math.sin(e) * R, z: Math.sin(a) * ce * R, sx: sc, sy: sc * 0.45, r: 1, g: 1, b: 1, a: 1 });
    }
    cloudBatch = buildBillboard(cloudItems, makeCloudTexture(), false, false, real ? 0.62 : 0.95);
    if (cloudBatch) { cloudBatch.renderOrder = -9; cloudGroup = cloudBatch; sky.add(cloudBatch); }
  }

  // Sky gradient painted into a small canvas texture. The old fragment shader
  // mixed four colours per pixel on a full-screen sphere, which was one of the
  // most expensive draws on slow GPUs. Mood changes repaint the canvas.
  var skyCanvas = null, skyCtx = null, skyTex = null, skyMat = null;
  function mixHexSRGB(a, b, k) {
    var ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
    var br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
    return [ar + (br - ar) * k, ag + (bg - ag) * k, ab + (bb - ab) * k];
  }
  function sstep(e0, e1, x) { var t = (x - e0) / (e1 - e0); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  function mixRGB(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function paintSkyTexture(base, boss, k) {
    if (!skyCanvas) { skyCanvas = mkCanvas(8, 160); skyCtx = skyCanvas.getContext('2d'); }
    var top = mixHexSRGB(base.top, boss.top, k), mid = mixHexSRGB(base.mid, boss.mid, k),
        hor = mixHexSRGB(base.hor, boss.hor, k), bot = mixHexSRGB(base.bot, boss.bot, k);
    var H = skyCanvas.height, W = skyCanvas.width;
    for (var y = 0; y < H; y++) {
      var h = Math.cos((y / (H - 1)) * Math.PI);
      var c = mixRGB(mixRGB(hor, mid, sstep(0, 0.25, h)), top, sstep(0.2, 0.9, h));
      c = mixRGB(c, bot, sstep(0, -0.3, h));
      skyCtx.fillStyle = 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')';
      skyCtx.fillRect(0, y, W, 1);
    }
    if (skyTex) skyTex.needsUpdate = true;
    return skyCanvas;
  }
  // The sky is a CSS gradient behind a transparent canvas: painting a
  // full-screen sky mesh cost a full-screen pass on slow GPUs for no benefit.
  // The sky mesh itself is kept (invisible) as the parent for sun, rays and
  // clouds so those still follow the camera.
  function applySkyCSS(base, boss, k) {
    var top = mixHexSRGB(base.top, boss.top, k), mid = mixHexSRGB(base.mid, boss.mid, k),
        hor = mixHexSRGB(base.hor, boss.hor, k), bot = mixHexSRGB(base.bot, boss.bot, k);
    function rgb(a) { return 'rgb(' + Math.round(a[0]) + ',' + Math.round(a[1]) + ',' + Math.round(a[2]) + ')'; }
    document.body.style.background = 'linear-gradient(to bottom, ' + rgb(top) + ' 0%, ' + rgb(mid) + ' 30%, ' + rgb(hor) + ' 52%, ' + rgb(bot) + ' 100%)';
  }
  function buildSky() {
    skyMat = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, depthWrite: false, fog: false });
    skyMat.visible = false;
    sky = new THREE.Mesh(new THREE.SphereGeometry(250, 24, 16), skyMat);
    sky.renderOrder = -10;
    sky.frustumCulled = false;
    scene.add(sky);
    applySkyCSS(isReal() ? MOOD.real : MOOD.normal, MOOD.boss, 0);
    buildClouds();
  }

  // Big arena billboard: navy panel, cyan frame, white VANGUARD over cyan ARENA.
  function makeBigSign() {
    var c = mkCanvas(1024, 256), g = c.getContext('2d');
    g.fillStyle = '#1a1f72'; g.fillRect(0, 0, 1024, 256);
    g.strokeStyle = '#19d3c5'; g.lineWidth = 12; g.strokeRect(10, 10, 1004, 236);
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 3; g.strokeRect(26, 26, 972, 204);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.font = '900 104px Rajdhani, Arial, sans-serif';
    g.fillText('VANGUARD', 512, 92);
    g.fillStyle = '#35e0ff';
    g.font = '900 92px Rajdhani, Arial, sans-serif';
    g.fillText('ARENA', 512, 190);
    var t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function buildArena() {
    var cols = VA.colliders;
    cols.length = 0;
    unitBox = new THREE.BoxGeometry(1, 1, 1);

    // Vivid toy-box palette from the reference art: saturated crates and
    // platforms against deep blue-violet architecture with cyan neon.
    var CORAL = 0xff6b4a, TEAL = 0x18c8c0, YEL = 0xffc42e, VIO = 0x6a4cff, SKY = 0x3d7bff, MINT = 0x4fd97a, PINK = 0xff5fa2, CREAM = 0xfff0d6;
    var WALL_BLUE = 0x3b46b8, WALL_VIO = 0x4a3fb8, NEON = 0x19d3c5;

    // floor
    var floorMat;
    if (isReal()) {
      floorMat = new THREE.MeshStandardMaterial({ map: makeConcreteFloor(), roughnessMap: makeRoughMap(21, 200, 60), bumpMap: makeBumpFloor(), bumpScale: 0.8, roughness: 1, metalness: 0.02, envMapIntensity: 0.5 });
      if (envTex) floorMat.envMap = envTex;
    } else {
      // Unlit textured floor: the flat floor got no visible shading from the
      // toon lights anyway, and the toon shader is costly per pixel.
      floorMat = new THREE.MeshBasicMaterial({ map: makeFloorTexture() });
      floorMat.toneMapped = false;
    }
    var floor = new THREE.Mesh(new THREE.PlaneGeometry(84, 84), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // outer ground (darker apron beyond walls)
    var apronMat;
    if (isReal()) {
      apronMat = new THREE.MeshStandardMaterial({ map: makeGroundTexture(), roughness: 1, metalness: 0, envMapIntensity: 0.3 });
      if (envTex) apronMat.envMap = envTex;
    } else apronMat = mat(0x3fae6a);
    var apron = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), apronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.05;
    scene.add(apron);

    // spawn pad (visual only)
    var pad = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.4, 40), basicMat(0xffc93c));
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(VA.SPAWN.x, 0.02, VA.SPAWN.z);
    scene.add(pad);
    var pad2 = new THREE.Mesh(new THREE.CircleGeometry(1.9, 32), basicMat(0xfff3c2, { transparent: true, opacity: 0.55, depthWrite: false }));
    pad2.rotation.x = -Math.PI / 2;
    pad2.position.set(VA.SPAWN.x, 0.015, VA.SPAWN.z);
    scene.add(pad2);

    // perimeter walls (6 high, 2 thick, inner face at +-40) - deep blue-violet
    solid(0, -41, 88, 6, 2, WALL_BLUE, 0, 0.08);
    solid(0, 41, 88, 6, 2, WALL_BLUE, 0, 0.08);
    solid(-41, 0, 2, 6, 80, WALL_VIO, 0, 0.08);
    solid(41, 0, 2, 6, 80, WALL_VIO, 0, 0.08);

    // glowing cyan neon strips along the inner wall faces (reference: bright
    // light bars running around the arena) with soft additive glow sprites.
    function neon(cx, cy, cz, w, h, d, hex) {
      var m = new THREE.Mesh(unitBox, basicMat(hex === undefined ? NEON : hex));
      m.scale.set(w, h, d);
      m.position.set(cx, cy, cz);
      scene.add(m);
      return m;
    }
    neon(0, 4.9, -39.86, 78, 0.22, 0.12);
    neon(0, 4.9, 39.86, 78, 0.22, 0.12);
    neon(-39.86, 4.9, 0, 0.12, 0.22, 78);
    neon(39.86, 4.9, 0, 0.12, 0.22, 78);
    neon(0, 0.9, -39.86, 78, 0.12, 0.1);
    neon(0, 0.9, 39.86, 78, 0.12, 0.1);
    neon(-39.86, 0.9, 0, 0.1, 0.12, 78);
    neon(39.86, 0.9, 0, 0.1, 0.12, 78);
    for (var gi = -36; gi <= 36; gi += 9) {
      glowSprite(gi, 4.9, -39.6, NEON, 2.6);
      glowSprite(gi, 4.9, 39.6, NEON, 2.6);
      glowSprite(-39.6, 4.9, gi, NEON, 2.6);
      glowSprite(39.6, 4.9, gi, NEON, 2.6);
    }

    // Big VANGUARD ARENA billboard on the back wall (and one on each side wall).
    var signTex = makeBigSign();
    var signMat = new THREE.MeshBasicMaterial({ map: signTex });
    signMat.toneMapped = false;
    var signBack = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.5), signMat);
    signBack.position.set(-30.5, 3.5, -39.8);
    scene.add(signBack);
    var signL = new THREE.Mesh(new THREE.PlaneGeometry(13, 3.25), signMat);
    signL.position.set(-39.8, 3.5, -24); signL.rotation.y = Math.PI / 2;
    scene.add(signL);
    var signR = new THREE.Mesh(new THREE.PlaneGeometry(13, 3.25), signMat);
    signR.position.set(39.8, 3.5, -24); signR.rotation.y = -Math.PI / 2;
    scene.add(signR);

    // central tower with stair blocks (each step 1.2 high, jumpable)
    solid(0, -16, 9, 3.6, 9, VIO);
    neon(0, 3.45, -11.44, 9.2, 0.16, 0.14);
    neon(0, 3.45, -20.56, 9.2, 0.16, 0.14);
    neon(-4.56, 3.45, -16, 0.14, 0.16, 9.2);
    neon(4.56, 3.45, -16, 0.14, 0.16, 9.2);
    neon(0, 1.2, -11.44, 9.2, 0.12, 0.12, 0xffd23f);
    solid(0, -10.5, 5, 2.4, 2, PINK);
    solid(0, -8.5, 5, 1.2, 2, YEL);
    solid(-2, -19.8, 4, 1.0, 0.6, CORAL, 3.6);
    solid(3.6, -14, 0.6, 1.0, 3, CORAL, 3.6);

    // side platforms with steps
    solid(-22, -4, 6, 2.4, 6, TEAL);
    solid(-18, -4, 2, 1.2, 4, YEL);
    solid(22, -8, 6, 2.4, 6, CORAL);
    solid(18, -8, 2, 1.2, 4, YEL);

    // crates and stair crates
    solid(-10, -5, 2.2, 2.2, 2.2, CORAL);
    solid(-12.4, -5.6, 1.6, 1.4, 1.6, YEL);
    solid(11, -2, 2, 1.2, 2, MINT);
    solid(13, -2, 2, 2.4, 2, SKY);
    solid(-30, -18, 2.4, 2.4, 2.4, VIO);
    solid(-27.8, -19.5, 1.6, 1.4, 1.6, CORAL);
    solid(30, -20, 2.4, 2.4, 2.4, TEAL);
    solid(0, 26, 2.2, 2.2, 2.2, PINK);

    // tall pillars with a vertical neon strip on the front face
    solid(-16, 14, 1.8, 6, 1.8, VIO);
    solid(16, 14, 1.8, 6, 1.8, CORAL);
    solid(-16, -26, 1.8, 6, 1.8, TEAL);
    solid(16, -26, 1.8, 6, 1.8, YEL);
    neon(-16, 3.2, 13.06, 0.3, 4.6, 0.1);
    neon(16, 3.2, 13.06, 0.3, 4.6, 0.1);
    neon(-16, 3.2, -25.06, 0.3, 4.6, 0.1);
    neon(16, 3.2, -25.06, 0.3, 4.6, 0.1);

    // low cover walls
    solid(-7, 0.5, 6, 1.3, 0.9, YEL);
    solid(7, 0.5, 6, 1.3, 0.9, MINT);
    solid(-12, 28, 6, 1.3, 0.9, SKY);
    solid(12, 28, 6, 1.3, 0.9, PINK);
    solid(0, -3.2, 7, 1.4, 1.0, CREAM);

    // long and L-shaped walls
    solid(-28, 18, 0.9, 2.6, 10, TEAL);
    solid(28, 18, 0.9, 2.6, 10, VIO);
    solid(-25.6, 13, 5, 2.6, 0.9, TEAL);
    solid(26, 13, 4, 2.6, 0.9, VIO);
    solid(-32, 6, 3, 3, 3, MINT);
  }

  // Beyond the walls: stylised blue/violet towers with glowing bands and
  // masts, plus round green trees - the reference art's skyline.
  function buildScenery() {
    var real = isReal();
    var i, a, r, h, w;
    var towerCols = real ? [0x4a5a8a, 0x5a4a8a, 0x3f5a7a] : [0x3b46c8, 0x5a3fd0, 0x2f3aa8, 0x4a3fb8];
    var glowCols = [0x19d3c5, 0x19d3c5, 0xffd23f, 0x8a5cff];
    for (i = 0; i < 16; i++) {
      a = (i / 16) * Math.PI * 2 + 0.18;
      r = 62 + (i % 4) * 9;
      h = 18 + ((i * 7) % 5) * 6;
      w = 7 + ((i * 3) % 3) * 2;
      var grp = new THREE.Group();
      grp.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      grp.rotation.y = -a;
      var base = new THREE.Mesh(unitBox, mat(towerCols[i % towerCols.length]));
      base.scale.set(w, h, w); base.position.y = h / 2;
      grp.add(base);
      var cap = new THREE.Mesh(unitBox, mat(lighten(towerCols[i % towerCols.length], 0.22)));
      cap.scale.set(w * 1.18, 1.2, w * 1.18); cap.position.y = h + 0.6;
      grp.add(cap);
      var band = new THREE.Mesh(unitBox, basicMat(glowCols[i % glowCols.length]));
      band.scale.set(w * 1.04, 0.55, w * 1.04); band.position.y = h - 2.4;
      grp.add(band);
      var mast = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 6, 6), mat(0x2a2f6a));
      mast.position.y = h + 4;
      grp.add(mast);
      scene.add(grp);
      glowSprite(Math.cos(a) * r, h + 7.2, Math.sin(a) * r, glowCols[i % glowCols.length], 4.5);
    }
    var leafCols = real ? [0x4f7a55, 0x5a8a5f] : [0x2fbf5e, 0x3fd06e, 0x25a86a];
    for (i = 0; i < 22; i++) {
      a = (i / 22) * Math.PI * 2 + 0.31;
      r = 47 + (i % 3) * 4;
      var tx = Math.cos(a) * r, tz = Math.sin(a) * r;
      var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 2.6, 6), mat(0x7a5230));
      trunk.position.set(tx, 1.3, tz);
      scene.add(trunk);
      var lc = leafCols[i % leafCols.length];
      var l1 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.0, 0), mat(lc));
      l1.position.set(tx, 4.0, tz); l1.scale.set(1, 1.1, 1);
      scene.add(l1);
      var l2 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 0), mat(lighten(lc, 0.12)));
      l2.position.set(tx + 0.9, 5.2, tz - 0.4);
      scene.add(l2);
    }
  }

  // Burst debris: one InstancedMesh instead of up to 120 meshes/materials.
  var popMesh = null, popPrev = 0;
  var _popM = new THREE.Matrix4(), _popP = new THREE.Vector3(), _popS = new THREE.Vector3(), _popQ = new THREE.Quaternion(), _popE = new THREE.Euler(), _popC = new THREE.Color();
  function buildPops() {
    popGeo = new THREE.BoxGeometry(1, 1, 1);
    var pm = new THREE.MeshBasicMaterial({ color: 0xffffff });
    pm.toneMapped = false;
    popMesh = new THREE.InstancedMesh(popGeo, pm, POP_MAX);
    popMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    popMesh.frustumCulled = false;
    popMesh.count = 0;
    scene.add(popMesh);
    for (var i = 0; i < POP_MAX; i++) {
      World.pops.push({ on: false, life: 0, max: 1, size: 0.2, vx: 0, vy: 0, vz: 0, x: 0, y: 0, z: 0, rx: 0, ry: 0, r: 1, g: 1, b: 1 });
    }
  }

  var popCursor = 0;
  World.spawnBurst = function (x, y, z, hexColor, count) {
    var n = count === undefined ? 10 : count;
    var pops = World.pops;
    if (!pops.length) return;
    if (n > 40) n = 40;
    _popC.setHex(hexColor === undefined ? 0xffffff : hexColor).convertSRGBToLinear();
    for (var i = 0; i < n; i++) {
      var u = pops[popCursor];
      popCursor = (popCursor + 1) % pops.length;
      var a = Math.random() * Math.PI * 2;
      var up = Math.random() * 0.9 + 0.1;
      var sp = 2 + Math.random() * 4;
      u.vx = Math.cos(a) * sp * (1 - up * 0.4);
      u.vz = Math.sin(a) * sp * (1 - up * 0.4);
      u.vy = 2 + up * 5;
      u.max = u.life = 0.45 + Math.random() * 0.35;
      u.size = 0.1 + Math.random() * 0.12;
      u.r = _popC.r; u.g = _popC.g; u.b = _popC.b;
      u.x = x; u.y = y; u.z = z;
      u.rx = Math.random() * 3; u.ry = Math.random() * 3;
      u.on = true;
    }
  };

  function updatePops(dt) {
    var pops = World.pops;
    if (!popMesh) return;
    var k = 0;
    for (var i = 0; i < pops.length; i++) {
      var u = pops[i];
      if (!u.on) continue;
      u.life -= dt;
      if (u.life <= 0) { u.on = false; continue; }
      u.vy -= 14 * dt;
      u.x += u.vx * dt; u.y += u.vy * dt; u.z += u.vz * dt;
      if (u.y < 0.05) { u.y = 0.05; u.vy *= -0.3; u.vx *= 0.6; u.vz *= 0.6; }
      var sc = u.size * (0.3 + 0.7 * (u.life / u.max));
      _popQ.setFromEuler(_popE.set(u.rx, u.ry, 0));
      _popM.compose(_popP.set(u.x, u.y, u.z), _popQ, _popS.set(sc, sc, sc));
      popMesh.setMatrixAt(k, _popM);
      _popC.setRGB(u.r, u.g, u.b);
      popMesh.setColorAt(k, _popC);
      k++;
    }
    popMesh.count = k;
    popMesh.instanceMatrix.needsUpdate = true;
    if (popMesh.instanceColor) popMesh.instanceColor.needsUpdate = true;
  }

  // ------------------------------------------------------------ dressing
  var lampGlowTex = null;
  function getGlowTex() {
    if (lampGlowTex) return lampGlowTex;
    var c = mkCanvas(64), g = c.getContext('2d');
    var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)');
    gr.addColorStop(0.4, 'rgba(255,255,255,0.5)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    lampGlowTex = new THREE.CanvasTexture(c);
    return lampGlowTex;
  }
  var glowItems = [];
  function glowSprite(x, y, z, hex, scale) {
    // Static glows are collected and drawn as one additive quad batch.
    var c = new THREE.Color(hex);
    c.convertSRGBToLinear();
    glowItems.push({ x: x, y: y, z: z, sx: scale, sy: scale, r: c.r, g: c.g, b: c.b, a: 1 });
  }
  function buildGlowBatch() {
    if (!glowItems.length) return;
    var b = buildBillboard(glowItems, getGlowTex(), true, true, 1);
    if (b) { b.renderOrder = 2; scene.add(b); }
    glowItems.length = 0;
  }

  // thin cylindrical prop; registers a box-shaped AABB collider approximation
  function solidCyl(cx, cz, r, h, color, y0) {
    y0 = y0 || 0;
    var m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, isTouch ? 8 : 12), mat(vary(color, 0.08)));
    m.position.set(cx, y0 + h / 2, cz);
    m.castShadow = true; m.receiveShadow = true;
    if (!isReal()) VA.addOutline(m, 0.035);
    scene.add(m);
    VA.colliders.push({ minX: cx - r, maxX: cx + r, minY: y0, maxY: y0 + h, minZ: cz - r, maxZ: cz + r });
    return m;
  }

  function buildBarrel(cx, cz, hex) {
    var g = solidCyl(cx, cz, 0.42, 0.95, hex, 0);
    var band = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.12, isTouch ? 8 : 12), mat(darken(hex, 0.4)));
    band.position.y = 0.2; g.add(band);
    var band2 = band.clone(); band2.position.y = -0.1; g.add(band2);
  }

  function buildTyreStack(cx, cz, n) {
    var grp = new THREE.Group();
    grp.position.set(cx, 0, cz);
    for (var i = 0; i < n; i++) {
      var t = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.16, 6, isTouch ? 8 : 12), mat(0x24242c));
      t.rotation.x = Math.PI / 2;
      t.position.y = 0.18 + i * 0.3;
      t.castShadow = true; t.receiveShadow = true;
      grp.add(t);
    }
    scene.add(grp);
  }

  function buildBush(cx, cz, scale) {
    var real = isReal();
    var hex = real ? 0x4f7a55 : 0x3fbf6e;
    var geo = new THREE.IcosahedronGeometry(0.55, 0);
    var grp = new THREE.Group();
    grp.position.set(cx, 0, cz);
    for (var i = 0; i < 3; i++) {
      var m = new THREE.Mesh(geo, mat(vary(hex, 0.12)));
      m.position.set(sr(-0.25, 0.25), 0.35 + i * 0.18 + sr(-0.05, 0.05), sr(-0.25, 0.25));
      m.scale.setScalar((0.6 + i * 0.22) * scale);
      m.castShadow = false; m.receiveShadow = true;
      if (!real) VA.addOutline(m, 0.03);
      grp.add(m);
    }
    scene.add(grp);
  }

  function buildBench(cx, cz, rotY) {
    var hex = 0x8a6a46;
    var grp = new THREE.Group();
    grp.position.set(cx, 0, cz);
    grp.rotation.y = rotY || 0;
    var seat = new THREE.Mesh(unitBox, mat(hex));
    seat.scale.set(1.6, 0.1, 0.5); seat.position.y = 0.42;
    seat.castShadow = true; seat.receiveShadow = true;
    if (!isReal()) VA.addOutline(seat, 0.03);
    grp.add(seat);
    [-0.65, 0.65].forEach(function (lx) {
      var leg = new THREE.Mesh(unitBox, mat(darken(hex, 0.3)));
      leg.scale.set(0.1, 0.42, 0.45); leg.position.set(lx, 0.21, 0);
      leg.castShadow = true; leg.receiveShadow = true;
      grp.add(leg);
    });
    scene.add(grp);
  }

  function buildLightPole(cx, cz, hex) {
    solidCyl(cx, cz, 0.1, 4.2, 0x3a3f4a, 0);
    glowSprite(cx, 4.35, cz, hex, 1.1);
    var lamp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.3), basicMat(hex));
    lamp.position.set(cx, 4.2, cz);
    scene.add(lamp);
  }

  function makeSignTexture(label, hex) {
    var c = mkCanvas(128, 64), g = c.getContext('2d');
    g.fillStyle = '#' + (new THREE.Color(hex)).getHexString();
    g.fillRect(0, 0, 128, 64);
    g.fillStyle = 'rgba(255,255,255,0.92)';
    g.font = 'bold 34px Rajdhani, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(label, 64, 34);
    var t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function buildSign(cx, cz, rotY, label, hex) {
    solidCyl(cx, cz, 0.07, 2.2, 0x3a3f4a, 0);
    var board = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.65), new THREE.MeshBasicMaterial({ map: makeSignTexture(label, hex), side: THREE.DoubleSide }));
    board.position.set(cx, 2.1, cz);
    board.rotation.y = rotY || 0;
    scene.add(board);
  }

  function groundMark(cx, cz, r, hex, opacity) {
    var m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), basicMat(hex, { transparent: true, opacity: opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(cx, 0.016, cz);
    m.renderOrder = 1;
    scene.add(m);
  }

  function buildDressing() {
    var BARREL = [0xff9f1c, 0x2ec4b6, 0xff5d5d];
    var barrelSpots = [
      [-8, -8], [-8.9, -9.2], [9, -4.6], [19.5, -9], [-19, -9],
      [5.5, 24.5], [-5.5, 25.5], [-29, -21.5], [29.5, -22],
      [14.8, 12], [-14.8, 16], [0, -22.5]
    ];
    var i;
    for (i = 0; i < barrelSpots.length; i++) buildBarrel(barrelSpots[i][0], barrelSpots[i][1], BARREL[i % BARREL.length]);

    var tyreSpots = [[-21.6, -2.2, 2], [21.8, -6.4, 3], [-9.6, -3.4, 2], [12.5, 27.2, 2]];
    for (i = 0; i < tyreSpots.length; i++) buildTyreStack(tyreSpots[i][0], tyreSpots[i][1], tyreSpots[i][2]);

    var bushSpots = [[-36, 2], [36, -4], [-33, 22], [34, 20], [-6, 34], [8, -36], [-34, -30], [33, 32], [2, 36]];
    for (i = 0; i < bushSpots.length; i++) buildBush(bushSpots[i][0], bushSpots[i][1], sr(0.85, 1.25));

    buildBench(-9, 4.5, Math.PI * 0.5);
    buildBench(9.5, 4.2, -Math.PI * 0.5);
    buildBench(0, 30.5, Math.PI);

    // sandbag cover walls
    solid(-4, -24, 3.4, 0.6, 1.0, 0xc2b280);
    solid(4, -24, 3.4, 0.6, 1.0, 0xc2b280);
    solid(24, 4, 1.0, 0.6, 3.4, 0xc2b280);
    solid(-24, 4, 1.0, 0.6, 3.4, 0xc2b280);

    var poleSpots = [[-24, -2, 0xffd23f], [24, -2, 0x2ec4b6], [0, 12, 0xff5d5d], [-18, -22, 0xffd23f], [18, 24, 0x8a5cff]];
    for (i = 0; i < poleSpots.length; i++) buildLightPole(poleSpots[i][0], poleSpots[i][1], poleSpots[i][2]);

    buildSign(-5, -0.4, Math.PI * 0.5, 'A', 0xff5d5d);
    buildSign(5, -0.4, -Math.PI * 0.5, 'B', 0x2ec4b6);
    buildSign(0, -13.6, 0, 'TOWER', 0xffd23f);

    var markSpots = [[0, 8, 3.2], [-16, -4, 2.6], [16, -4, 2.6], [0, -16, 3.5], [-22, 16, 2.4], [22, 16, 2.4]];
    for (i = 0; i < markSpots.length; i++) groundMark(markSpots[i][0], markSpots[i][1], markSpots[i][2], 0x000000, 0.1);

    // small rainbow crate piles - toy-box clusters of varied size/colour stacked
    // two or three high, scattered where they don't block existing dressing/lanes.
    var CRATE = [0x8a5cff, 0xff7fb3, 0xffc93c, 0xff6b5e, 0x25c9b4, 0x7be0a4, 0x4db8ff];
    var cci = 0;
    function cNext() { return CRATE[(cci++) % CRATE.length]; }
    function cratePile(cx, cz) {
      var s1 = sr(1.0, 1.3), s2 = sr(0.7, 0.95), s3 = sr(0.55, 0.75);
      solid(cx, cz, s1, s1, s1, cNext(), 0);
      solid(cx + s1 * 0.55, cz + sr(-0.1, 0.1), s2, s2, s2, cNext(), 0);
      if (srnd() > 0.35) solid(cx + sr(-0.15, 0.2), cz + s1 * 0.5, s3, s3, s3, cNext(), s1 * 0.5);
    }
    var cratePileSpots = [[10, -20], [-10.5, 19], [25.5, -14.5], [-25, 14.5], [-2.5, 19.5]];
    for (i = 0; i < cratePileSpots.length; i++) cratePile(cratePileSpots[i][0], cratePileSpots[i][1]);
  }

  // ------------------------------------------------------------ atmosphere
  var dustPoints = null, godRayGroup = null, sunDisc = null;

  function buildSunDisc() {
    var sm = new THREE.SpriteMaterial({ map: getGlowTex(), color: 0xfff3c2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    sm.toneMapped = false;
    sm.color.convertSRGBToLinear();
    sunDisc = new THREE.Sprite(sm);
    var d = new THREE.Vector3(30, 50, 20).normalize().multiplyScalar(220);
    sunDisc.position.copy(d);
    sunDisc.scale.set(26, 26, 1);
    sunDisc.renderOrder = -8;
    sky.add(sunDisc);

    godRayGroup = new THREE.Group();
    for (var i = 0; i < 4; i++) {
      var sm2 = new THREE.SpriteMaterial({ map: getGlowTex(), color: 0xfff6d8, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.16 });
      sm2.toneMapped = false;
      sm2.color.convertSRGBToLinear();
      var sp = new THREE.Sprite(sm2);
      var rr = 150 + i * 18;
      sp.position.copy(d.clone().normalize().multiplyScalar(rr));
      sp.scale.set(70 + i * 20, 170 + i * 30, 1);
      godRayGroup.add(sp);
    }
    sky.add(godRayGroup);
  }

  function buildDust() {
    var N = isTouch ? 140 : 260;
    var geo = new THREE.BufferGeometry();
    var pos = new Float32Array(N * 3);
    for (var i = 0; i < N; i++) {
      var a = srnd() * Math.PI * 2, r = 4 + srnd() * 34;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 0.3 + srnd() * 4.2;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var mtl = new THREE.PointsMaterial({ size: 0.05, map: getGlowTex(), transparent: true, depthWrite: false, opacity: isReal() ? 0.28 : 0.4, blending: THREE.AdditiveBlending, color: 0xfff6e0 });
    mtl.toneMapped = false;
    mtl.color.convertSRGBToLinear();
    dustPoints = new THREE.Points(geo, mtl);
    dustPoints.frustumCulled = false;
    dustPoints.renderOrder = 1;
    scene.add(dustPoints);
  }

  function buildAtmosphere() {
    buildSunDisc();
    buildDust();
  }

  function qualityTier() {
    return (VA.settings && (VA.settings.quality === 'low' || VA.settings.quality === 'medium')) ? VA.settings.quality : 'high';
  }

  function updateAtmosphere(dt) {
    var qt = qualityTier();
    if (dustPoints) {
      dustPoints.visible = (qt !== 'low');
      if (dustPoints.visible) {
        dustPoints.position.x = camera.position.x;
        dustPoints.position.z = camera.position.z;
        dustPoints.rotation.y += dt * 0.03;
      }
    }
    if (godRayGroup) godRayGroup.visible = (qt === 'high');
  }

  // ------------------------------------------------------------ bullet decals
  var decalPool = [], decalCursor = 0, decalGeo = null, scorchTex = null;
  var DECAL_MAX = 28;
  function getScorchTex() {
    if (scorchTex) return scorchTex;
    var c = mkCanvas(32), g = c.getContext('2d');
    var gr = g.createRadialGradient(16, 16, 0, 16, 16, 15);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)');
    gr.addColorStop(0.55, 'rgba(255,255,255,0.6)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    scorchTex = new THREE.CanvasTexture(c);
    return scorchTex;
  }
  function buildDecalPool() {
    decalGeo = new THREE.PlaneGeometry(0.22, 0.22);
    for (var i = 0; i < DECAL_MAX; i++) {
      var m = new THREE.MeshBasicMaterial({
        map: getScorchTex(), transparent: true, depthWrite: false, opacity: 0,
        polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, fog: false
      });
      m.toneMapped = false;
      var mesh = new THREE.Mesh(decalGeo, m);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      mesh.userData = { life: 0, max: 1 };
      scene.add(mesh);
      decalPool.push(mesh);
    }
  }
  var decalQ = new THREE.Quaternion(), decalZAxis = new THREE.Vector3(0, 0, 1), decalN = new THREE.Vector3();
  VA.World.spawnDecal = function (x, y, z, nx, ny, nz, hex) {
    if (!decalPool.length) return;
    var d = decalPool[decalCursor];
    decalCursor = (decalCursor + 1) % decalPool.length;
    decalN.set(nx || 0, ny || 0, nz || 1);
    if (decalN.lengthSq() < 1e-6) decalN.set(0, 1, 0); else decalN.normalize();
    decalQ.setFromUnitVectors(decalZAxis, decalN);
    d.quaternion.copy(decalQ);
    d.rotateZ(Math.random() * 6.28);
    d.position.set(x + decalN.x * 0.012, y + decalN.y * 0.012, z + decalN.z * 0.012);
    var sc = 0.8 + Math.random() * 0.6;
    d.scale.set(sc, sc, 1);
    d.material.color.setHex(hex === undefined ? 0x151210 : hex).convertSRGBToLinear();
    d.material.opacity = 0.85;
    d.userData.life = d.userData.max = 9 + Math.random() * 4;
    d.visible = true;
  };
  function updateDecals(dt) {
    for (var i = 0; i < decalPool.length; i++) {
      var d = decalPool[i];
      if (!d.visible) continue;
      d.userData.life -= dt;
      if (d.userData.life <= 0) { d.visible = false; continue; }
      var f = d.userData.life / d.userData.max;
      d.material.opacity = Math.min(0.85, f * 1.6) * 0.85;
    }
  }

  // ------------------------------------------------------------ sky mood + fireworks
  var MOOD = {
    normal: { top: 0x1668ff, mid: 0x4aa8ff, hor: 0xb8e2ff, bot: 0xffe9cf, fog: 0xb8e2ff },
    real:   { top: 0x3b78c2, mid: 0x8cbae4, hor: 0xc9dcec, bot: 0xe4d9c8, fog: 0xc9dcec },
    boss:   { top: 0x240a3a, mid: 0x6a1240, hor: 0xff5a3c, bot: 0xffb066, fog: 0xf07a58 }
  };
  var moodTarget = 0, moodK = 0, moodApplied = -1;
  var moodA = new THREE.Color(), moodB = new THREE.Color();
  World.setMood = function (name) { moodTarget = name === 'boss' ? 1 : 0; };
  function mixCol(out, baseHex, bossHex, k, linear) {
    out.setHex(baseHex);
    if (linear) out.convertSRGBToLinear();
    moodB.setHex(bossHex);
    if (linear) moodB.convertSRGBToLinear();
    out.lerp(moodB, k);
  }
  function updateMood(dt) {
    if (!sky) return;
    if (moodK !== moodTarget) {
      var d = moodTarget - moodK, step = dt * 0.9;
      moodK += d > 0 ? Math.min(d, step) : -Math.min(-d, step);
    }
    if (moodApplied === moodK) return;
    moodApplied = moodK;
    var base = isReal() ? MOOD.real : MOOD.normal, boss = MOOD.boss;
    paintSkyTexture(base, boss, moodK);
    applySkyCSS(base, boss, moodK);
    if (scene.fog) mixCol(scene.fog.color, base.fog, boss.fog, moodK, false);
  }

  // Fireworks: one additive quad batch instead of up to 112 sprites/materials.
  var fwPool = [], fwCursor = 0, fwQueue = [], fwMesh = null, fwItems = [], _fwC = new THREE.Color();
  var FW_COLS = [0xffd23f, 0x19d3c5, 0xff5d5d, 0x8a5cff, 0x4fd97a];
  function buildFireworks() {
    fwItems = [];
    for (var i = 0; i < 112; i++) {
      fwItems.push({ x: 0, y: 0, z: 0, sx: 0, sy: 0, r: 1, g: 1, b: 1, a: 0 });
      fwPool.push({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, r: 1, g: 1, b: 1 });
    }
    fwMesh = buildBillboard(fwItems, getGlowTex(), true, true, 1);
    if (fwMesh) { fwMesh.renderOrder = 3; fwMesh.userData.billboard.fw = true; scene.add(fwMesh); }
  }
  World.fireworks = function (x, y, z, hex) {
    if (!fwPool.length) return;
    var hx = hex === undefined ? FW_COLS[(Math.random() * FW_COLS.length) | 0] : hex;
    _fwC.setHex(hx).convertSRGBToLinear();
    for (var i = 0; i < 20; i++) {
      var u = fwPool[fwCursor];
      var it = fwItems[fwCursor];
      fwCursor = (fwCursor + 1) % fwPool.length;
      var a = Math.random() * Math.PI * 2, elev = Math.random() * Math.PI - Math.PI / 2;
      var s = 4.5 + Math.random() * 5.0;
      u.vx = Math.cos(a) * Math.cos(elev) * s;
      u.vy = Math.sin(elev) * s + 1.5;
      u.vz = Math.sin(a) * Math.cos(elev) * s;
      u.max = u.life = 0.9 + Math.random() * 0.6;
      u.r = _fwC.r; u.g = _fwC.g; u.b = _fwC.b;
      var sz = 1.5 + Math.random() * 1.1;
      it.x = x; it.y = y; it.z = z; it.sx = sz; it.sy = sz;
      it.r = u.r; it.g = u.g; it.b = u.b; it.a = 1;
    }
  };
  function syncFireworks() {
    if (!fwMesh) return;
    var b = fwMesh.userData.billboard, n = fwPool.length, i;
    for (i = 0; i < n; i++) {
      var u = fwPool[i], it = b.items[i];
      if (u.life > 0) { it.x = it.x; it.a = Math.min(1, u.life / u.max * 1.8); } else { it.sx = 0; it.sy = 0; it.a = 0; }
    }
    // copy item values into the quad buffers (4 verts per item)
    for (i = 0; i < n; i++) {
      var it2 = b.items[i];
      for (var k = 0; k < 4; k++) {
        var v = i * 4 + k;
        b.pos[v * 3] = it2.x; b.pos[v * 3 + 1] = it2.y; b.pos[v * 3 + 2] = it2.z;
        b.size[v * 2] = it2.sx; b.size[v * 2 + 1] = it2.sy;
        b.col[v * 4] = it2.r; b.col[v * 4 + 1] = it2.g; b.col[v * 4 + 2] = it2.b; b.col[v * 4 + 3] = it2.a;
      }
    }
    b.geo.attributes.position.needsUpdate = true;
    b.geo.attributes.aSize.needsUpdate = true;
    b.geo.attributes.aColor.needsUpdate = true;
  }
  // Expanding ring on the floor each time a new wave starts.
  var waveRing = null, waveRingMat = null, waveRingT = -1;
  function buildWaveRing() {
    waveRingMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    waveRingMat.toneMapped = false;
    waveRing = new THREE.Mesh(new THREE.RingGeometry(0.965, 1, 72), waveRingMat);
    waveRing.rotation.x = -Math.PI / 2;
    waveRing.position.set(0, 0.06, 0);
    waveRing.visible = false;
    waveRing.renderOrder = 2;
    waveRing.frustumCulled = false;
    scene.add(waveRing);
  }
  function startWaveRing(n) {
    if (!waveRing) return;
    waveRingMat.color.setHex(FW_COLS[(n * 2) % FW_COLS.length]).convertSRGBToLinear();
    waveRingT = 0;
    waveRing.visible = true;
  }
  function updateWaveRing(dt) {
    if (!waveRing || waveRingT < 0) return;
    waveRingT += dt / 1.15;
    if (waveRingT >= 1) { waveRingT = -1; waveRing.visible = false; return; }
    var t = waveRingT, sc = 2 + t * 44;
    waveRing.scale.set(sc, sc, 1);
    waveRingMat.opacity = (1 - t) * (1 - t) * 0.85;
  }
  function waveShow(n) {
    startWaveRing(n);
    if (VA.settings && VA.settings.quality === 'low') return;
    var c1 = FW_COLS[(n * 2) % FW_COLS.length], c2 = FW_COLS[(n * 2 + 1) % FW_COLS.length];
    for (var i = 0; i < 4; i++) {
      fwQueue.push({
        t: 0.15 + i * 0.28,
        x: (Math.random() - 0.5) * 46,
        y: 12 + Math.random() * 8,
        z: (Math.random() - 0.5) * 46,
        hex: i % 2 ? c2 : c1
      });
    }
  }
  function updateFireworks(dt) {
    var i;
    for (i = fwQueue.length - 1; i >= 0; i--) {
      var q = fwQueue[i];
      q.t -= dt;
      if (q.t <= 0) { fwQueue.splice(i, 1); World.fireworks(q.x, q.y, q.z, q.hex); }
    }
    for (i = 0; i < fwPool.length; i++) {
      var u = fwPool[i];
      if (u.life <= 0) continue;
      u.life -= dt;
      if (u.life <= 0) { u.life = 0; continue; }
      u.vy -= 5.5 * dt;
      var it = fwItems[i];
      it.x += u.vx * dt; it.y += u.vy * dt; it.z += u.vz * dt;
    }
    syncFireworks();
  }

  // ---------------------------------------------------- static geometry merge
  // The arena is built from hundreds of small meshes (each solid is a box +
  // top trim + base trim + outline = 4 draw calls) and each draw call costs
  // real time on slow GPUs. Every static, colour-only mesh is baked once into
  // three big buffers: lit toon, unlit basic (neon/lamps) and ink outlines.
  // Dynamic pools (pops, decals), textured signs, sprites and the sky stay as
  // they are. The 'real' style uses textured materials, so it is left alone.
  function mergeStaticWorld() {
    if (STYLE === 'real') return;
    var exclude = [], i;
    for (i = 0; i < World.pops.length; i++) exclude.push(World.pops[i]);
    for (i = 0; i < decalPool.length; i++) exclude.push(decalPool[i]);
    for (i = 0; i < fwPool.length; i++) exclude.push(fwPool[i]);
    scene.updateMatrixWorld(true);
    var toonList = [], basicList = [], outList = [];
    scene.traverse(function (o) {
      if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh) return;
      if (o.parent === camera) return;
      if (exclude.indexOf(o) >= 0) return;
      var m = o.material;
      if (!m || Array.isArray(m)) return;
      if (o.userData.isOutline && m.isShaderMaterial) { outList.push(o); return; }
      if (m.isMeshToonMaterial && !m.map && !m.transparent) { toonList.push(o); return; }
      if (m.isMeshBasicMaterial && !m.map && !m.transparent && m.blending === THREE.NormalBlending) { basicList.push(o); return; }
    });
    if (!toonList.length && !basicList.length && !outList.length) return;

    var toonB = { p: [], n: [], c: [] }, basicB = { p: [], c: [] }, outB = { p: [], n: [] };
    var bv = new THREE.Vector3(), bn = new THREE.Vector3(), bm = new THREE.Matrix3();
    function litShade(nx, ny, nz) {
      // Same 4-step toon banding + hemisphere fill the lights gave, baked per vertex.
      var ndl = nx * 0.483 + ny * 0.805 + nz * 0.322;
      var u = ndl * 0.5 + 0.5;
      var band = u < 0.25 ? 0.36 : (u < 0.5 ? 0.55 : (u < 0.75 ? 0.74 : 0.92));
      var hemi = 0.42 + 0.28 * (ny * 0.5 + 0.5);
      var s = hemi + band * 0.5;
      return s > 1.12 ? 1.12 : s;
    }
    function bake(batch, geo, mat4, color, thick, withNormals, lit) {
      var pos = geo.attributes.position;
      if (!pos) return;
      var nrm = geo.attributes.normal;
      bm.getNormalMatrix(mat4);
      var idx = geo.index, count = idx ? idx.count : pos.count, k, vi;
      for (k = 0; k < count; k++) {
        vi = idx ? idx.getX(k) : k;
        bv.set(pos.getX(vi), pos.getY(vi), pos.getZ(vi));
        if (nrm) bn.set(nrm.getX(vi), nrm.getY(vi), nrm.getZ(vi)).applyMatrix3(bm).normalize(); else bn.set(0, 1, 0);
        if (thick) {
          // outline shell: push the world position along the world normal
          bv.applyMatrix4(mat4).addScaledVector(bn, thick);
        } else {
          bv.applyMatrix4(mat4);
        }
        batch.p.push(bv.x, bv.y, bv.z);
        if (batch.c) {
          var sh = lit ? litShade(bn.x, bn.y, bn.z) : 1;
          batch.c.push(color.r * sh, color.g * sh, color.b * sh);
        }
        if (batch.n && withNormals) batch.n.push(bn.x, bn.y, bn.z);
      }
    }
    function geoOf(b) {
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
      if (b.n) g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      if (b.c) g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
      g.computeBoundingSphere();
      return g;
    }
    for (i = 0; i < toonList.length; i++) { bake(toonB, toonList[i].geometry, toonList[i].matrixWorld, toonList[i].material.color, 0, false, true); toonList[i].parent.remove(toonList[i]); }
    for (i = 0; i < basicList.length; i++) { bake(basicB, basicList[i].geometry, basicList[i].matrixWorld, basicList[i].material.color, 0, false, false); basicList[i].parent.remove(basicList[i]); }
    for (i = 0; i < outList.length; i++) {
      var om = outList[i].material, th = (om.uniforms && om.uniforms.uThick) ? om.uniforms.uThick.value : 0.045;
      bake(outB, outList[i].geometry, outList[i].matrixWorld, null, th, false, false);
      outList[i].parent.remove(outList[i]);
    }
    var sg = new THREE.Group(); sg.name = 'staticBatch';
    if (toonB.p.length) {
      // Unlit material with the light baked into the vertex colours: the toon
      // shader on a full-screen mesh was the single most expensive draw.
      var tm = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
      tm.toneMapped = false;
      var tmesh = new THREE.Mesh(geoOf(toonB), tm);
      tmesh.frustumCulled = false;
      sg.add(tmesh);
    }
    if (basicB.p.length) {
      var bmatS = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
      bmatS.toneMapped = false;
      var meshB = new THREE.Mesh(geoOf(basicB), bmatS);
      meshB.frustumCulled = false;
      sg.add(meshB);
    }
    if (outB.p.length) {
      var octx = new THREE.Color(OUTLINE_HEX).convertSRGBToLinear();
      var omatS = new THREE.MeshBasicMaterial({ color: octx, side: THREE.BackSide, fog: false });
      omatS.toneMapped = false;
      var meshO = new THREE.Mesh(geoOf(outB), omatS);
      meshO.frustumCulled = false;
      sg.add(meshO);
    }
    scene.add(sg);
  }

  // -------------------------------------------------------------- settings
  var isTouch = false;
  var appliedQuality = null, appliedShadows = null, appliedMapSize = 0;
  var qualityPr = 1, autoPr = 1; // autoPr: automatic resolution scale when frames run slow

  function refreshMaterials() {
    var seen = [];
    scene.traverse(function (o) {
      var m = o.material;
      if (!m) return;
      if (Array.isArray(m)) { for (var i = 0; i < m.length; i++) m[i].needsUpdate = true; }
      else if (seen.indexOf(m) < 0) { seen.push(m); m.needsUpdate = true; }
    });
  }

  World.applySettings = function () {
    if (!renderer || !camera) return;
    var st = VA.settings || {};
    var dpr = window.devicePixelRatio || 1;
    var fov = Number(st.fov);
    if (fov >= 60 && fov <= 100 && camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }

    var q = st.quality === 'low' || st.quality === 'medium' ? st.quality : 'high';
    if (q !== appliedQuality) {
      var pr, fn, ff;
      // Pixel ratio is capped well below the raw device ratio: on high-DPI
      // phones/slow GPUs the fill cost grows with the square of this number.
      if (q === 'low') { pr = Math.min(dpr, 1); fn = 30; ff = 110; }
      else if (q === 'medium') { pr = Math.min(dpr, 1); fn = 40; ff = 150; }
      else { pr = Math.min(dpr, 1.25); fn = 55; ff = 260; }
      appliedQuality = q;
      qualityPr = pr;
      autoPr = 1;
      renderer.setPixelRatio(pr);
      renderer.setSize(window.innerWidth, window.innerHeight);
      scene.fog.near = fn; scene.fog.far = ff;
    }
    updateFpsVisibility();
  };

  // Adaptive resolution: if the frame rate stays low while playing, step the
  // render resolution down a notch (never below 72% of the quality setting).
  var perfAcc = 0, perfFrames = 0, perfLast = 0;
  function tickAdaptive() {
    var now = (window.performance && performance.now) ? performance.now() : Date.now();
    if (!perfLast) { perfLast = now; return; }
    var d = (now - perfLast) / 1000; perfLast = now;
    if (d > 0.5) return; // long hitch or background tab: not a frame-rate signal
    perfAcc += d; perfFrames++;
    if (perfAcc >= 2) {
      var fps = perfFrames / perfAcc;
      perfAcc = 0; perfFrames = 0;
      if (fps < 26 && autoPr > 0.72 && qualityPr > 0.8 && appliedQuality && appliedQuality !== 'low' && VA.state && VA.state.playing) {
        autoPr = Math.max(0.72, autoPr - 0.14);
        renderer.setPixelRatio(qualityPr * autoPr);
        renderer.setSize(window.innerWidth, window.innerHeight);
      }
    }
  }

  // FPS counter (lazy)
  var fpsEl = null, fpsAcc = 0, fpsFrames = 0, fpsLast = 0;
  function updateFpsVisibility() {
    var on = !!(VA.settings && VA.settings.showFps);
    if (on && !fpsEl) {
      fpsEl = document.createElement('div');
      fpsEl.style.cssText = 'position:fixed;left:8px;top:calc(env(safe-area-inset-top,0px) + 64px);z-index:50;padding:2px 7px;border-radius:6px;' +
        'background:rgba(20,16,43,0.6);color:#fff;font:700 13px/1.4 Rajdhani,system-ui,sans-serif;' +
        'pointer-events:none;user-select:none;-webkit-user-select:none;';
      fpsEl.textContent = '-- FPS';
      document.body.appendChild(fpsEl);
    }
    if (fpsEl) fpsEl.style.display = on ? 'block' : 'none';
    if (!on) { fpsAcc = 0; fpsFrames = 0; fpsLast = 0; }
  }
  function tickFps() {
    if (!fpsEl || fpsEl.style.display === 'none') return;
    // real wall-clock time: the game loop clamps dt for the simulation, so a
    // frame-rate taken from it would over-report slow frames.
    var now = (window.performance && performance.now) ? performance.now() : Date.now();
    if (!fpsLast) fpsLast = now;
    fpsAcc += (now - fpsLast) / 1000; fpsLast = now; fpsFrames++;
    if (fpsAcc >= 0.5) {
      fpsEl.textContent = Math.round(fpsFrames / fpsAcc) + ' FPS';
      fpsAcc = 0; fpsFrames = 0;
    }
  }

  // ------------------------------------------------------------------ init
  World.needsReload = false;

  World.init = function (canvasEl) {
    isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    STYLE = styleNow();
    var real = STYLE === 'real';
    World.style = STYLE;
    // antialias off + no real-time shadow map: both cost far more on slow GPUs
    // than the picture they add (MSAA multiplies every pixel, the 4k shadow
    // map is re-rendered and sampled per pixel every frame).
    renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: false, stencil: false, alpha: true, powerPreference: 'high-performance' });
    renderer.setClearColor(0x000000, 0);
    canvasEl.style.background = 'transparent';
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputEncoding = THREE.sRGBEncoding;
    // Toon style: no filmic tone mapping, so the saturated palette renders as
    // authored (ACES + high exposure was washing every colour out to pastel).
    renderer.toneMapping = real ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = false;
    VA.renderer = renderer;

    scene = VA.scene = new THREE.Scene();
    var pal = PAL[real ? 'real' : 'toon'];
    // fog is applied after tone mapping/encoding, so it takes the display colour = sky horizon
    scene.fog = new THREE.Fog(pal.hor, 55, 260);
    camera = VA.camera = new THREE.PerspectiveCamera(78, window.innerWidth / window.innerHeight, 0.05, 300);
    camera.position.set(0, 9, 30);
    camera.lookAt(0, 2, 0);

    if (real) buildEnvironment();

    // lights: warm sun + cool hemisphere (+ soft rim in toon)
    var hemi = real ? new THREE.HemisphereLight(0xb8d4ff, 0x8d7e6a, 0.5) : new THREE.HemisphereLight(0xe4f2ff, 0xffe8c8, 0.72);
    scene.add(hemi);
    sun = new THREE.DirectionalLight(real ? 0xffe2b5 : 0xfff6e0, real ? 1.7 : 0.62);
    sun.position.set(30, 50, 20);
    var ms = isTouch ? 1024 : 4096;
    sun.castShadow = false;
    sun.shadow.mapSize.set(ms, ms);
    var sc = sun.shadow.camera;
    sc.left = -52; sc.right = 52; sc.top = 52; sc.bottom = -52; sc.near = 10; sc.far = 130;
    sun.shadow.bias = real ? -0.0004 : -0.0006;
    sun.shadow.normalBias = real ? 0.05 : 0.04;
    sun.target.position.set(0, 0, 0);
    scene.add(sun);
    scene.add(sun.target);
    if (!real) {
      var rim = new THREE.DirectionalLight(0xbfe0ff, 0.16);
      rim.position.set(-30, 22, -34);
      scene.add(rim);
    }

    buildSky();
    buildArena();
    buildScenery();
    buildPops();
    buildDressing();
    buildAtmosphere();
    buildDecalPool();
    buildFireworks();
    buildWaveRing();
    buildGlowBatch();
    try { mergeStaticWorld(); } catch (e) { if (window.console) console.warn('static merge skipped', e); }
    if (VA.bus && VA.bus.on) {
      VA.bus.on('wave', function (n) {
        World.setMood((n % 5 === 0 || (VA.profile && VA.profile.mode === 'bossrush')) ? 'boss' : 'normal');
        waveShow(n);
      });
      VA.bus.on('start', function () { World.setMood('normal'); });
      VA.bus.on('gameover', function () { World.setMood('normal'); });
    }

    // Bloom composer is disabled on purpose. In three r128 the EffectComposer
    // renders into a linear render target and the final copy pass writes it to
    // the screen without sRGB encoding, which washed the whole frame out to
    // near-white. The plain renderer.render() path below keeps the bright toon
    // palette correct. (Glow is done with additive sprites instead.)
    composer = null; bloomPass = null;

    appliedQuality = null; appliedShadows = true; appliedMapSize = ms;
    World.applySettings();
    if (VA.bus && VA.bus.on) VA.bus.on('settings', function () {
      // style is applied at load: flag a reload when the chosen style differs from the one in use
      World.needsReload = styleNow() !== STYLE;
      try { World.applySettings(); } catch (e) { if (window.console) console.error('settings', e); }
    });

    window.addEventListener('resize', World.resize);
    window.addEventListener('orientationchange', function () { setTimeout(World.resize, 200); });
  };

  World.resize = function () {
    if (!renderer) return;
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (composer) { try { composer.setSize(w, h); } catch (e) { /* ignore */ } }
  };

  World.render = function (dt) {
    if (!renderer) return;
    if (!(dt > 0) || dt > 0.25) dt = 0.016;
    try {
      tickFps();
      tickAdaptive();
      if (!(VA.state && VA.state.playing)) {
        orbitAngle += dt * 0.15;
        camera.position.set(Math.cos(orbitAngle) * 32, 9, Math.sin(orbitAngle) * 32);
        camera.lookAt(0, 2, 0);
      }
      updatePops(dt);
      updateDecals(dt);
      updateAtmosphere(dt);
      updateMood(dt);
      updateFireworks(dt);
      updateWaveRing(dt);
      sky.position.copy(camera.position);
      if (cloudGroup) cloudGroup.rotation.y += dt * 0.004;
      if (composer) composer.render(dt); else renderer.render(scene, camera);
    } catch (e) {
      if (window.console) console.error('World.render', e);
    }
  };
})();
