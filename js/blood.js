/* Blood on the lens.
   1) When the player is hit: splatters that run down the glass, a wet red edge and slow drips while health is low.
   2) GORE (VA.gore, 0..1, set by gore.js while the Mimic is close): creeping bloodshot veins from the screen
      edges that pulse like a heartbeat, a heavy wet edge, and splatters that keep landing by themselves.
   Stylised, deep red. The bright look returns as soon as the shadow is gone. */
(function () {
  'use strict';
  var VA = window.VA; if (!VA || !VA.bus) return;
  var cv = document.createElement('canvas');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:4;';
  document.body.appendChild(cv);
  var g = cv.getContext('2d'), W = 0, H = 0, splats = [], frac = 1, running = false, last = 0, lowT = 0, goreT = 0;
  var veins = [];

  function makeVeins() {
    veins.length = 0;
    var n = 18, m = Math.min(W, H);
    for (var i = 0; i < n; i++) {
      var side = i % 4, t = (((i / 4) | 0) + Math.random()) / 5, x, y, a;
      if (side === 0) { x = W * t; y = -2; a = Math.PI / 2; }
      else if (side === 1) { x = W + 2; y = H * t; a = Math.PI; }
      else if (side === 2) { x = W * (1 - t); y = H + 2; a = -Math.PI / 2; }
      else { x = -2; y = H * (1 - t); a = 0; }
      var pts = [[x, y]], len = 9 + ((Math.random() * 9) | 0);
      for (var k = 0; k < len; k++) {
        a += (Math.random() - .5) * 0.95;
        var step = m * (0.032 - k * 0.0011);
        x += Math.cos(a) * step; y += Math.sin(a) * step;
        pts.push([x, y]);
      }
      veins.push({ pts: pts, w: 1.1 + Math.random() * 2.1, start: Math.random() * 0.5 });
      if (Math.random() < 0.7) {   // a thinner branch off the middle
        var mid = pts[(len / 2) | 0], b = [[mid[0], mid[1]]], ba = a + (Math.random() < .5 ? -1 : 1) * (0.7 + Math.random() * 0.6);
        for (var q = 0; q < 6; q++) { ba += (Math.random() - .5) * 0.8; mid = [mid[0] + Math.cos(ba) * m * 0.02, mid[1] + Math.sin(ba) * m * 0.02]; b.push(mid); }
        veins.push({ pts: b, w: 0.7 + Math.random(), start: 0.25 + Math.random() * 0.4 });
      }
    }
  }
  var curtain = [];   // blood running down from the top edge once the shadow is very close
  function makeCurtain() {
    curtain.length = 0;
    var n = Math.max(14, Math.round(W / 22));
    for (var i = 0; i < n; i++) curtain.push({ x: (i + Math.random() * 0.8) * (W / n), w: 1.6 + Math.random() * 3.4, len: Math.pow(Math.random(), 1.6) });
  }
  function size() { W = cv.width = Math.ceil(innerWidth / 2); H = cv.height = Math.ceil(innerHeight / 2); makeVeins(); makeCurtain(); }
  size(); addEventListener('resize', size);

  function splat(x, y, big) {
    var blobs = [], n = 5 + ((Math.random() * 6) | 0);
    for (var i = 0; i < n; i++) blobs.push({ dx: (Math.random() - .5) * big * 1.6, dy: (Math.random() - .5) * big * 1.3, r: big * (0.15 + Math.random() * 0.45) });
    splats.push({ x: x, y: y, big: big, blobs: blobs, life: 1, age: 0, dripV: 6 + Math.random() * 16, dripL: 0, dripX: x + (Math.random() - .5) * big * .6, dripW: 1.5 + Math.random() * 2.5 });
    var cap = 14 + (((VA.gore || 0) * 10) | 0);
    while (splats.length > cap) splats.shift();
    start();
  }
  function onHit(dx, dz) {
    var hurt = 1 - frac, n = Math.random() < .35 ? 2 : 1;
    var side = (dx || 0) * 0 + (Math.random() < .5 ? -1 : 1);
    for (var i = 0; i < n; i++) {
      var edge = Math.random() < .7;
      var x = edge ? (side > 0 ? W * (.65 + Math.random() * .35) : W * Math.random() * .35) : W * (.2 + Math.random() * .6);
      var y = H * (edge ? Math.random() * .9 : Math.random() * .5);
      splat(x, y, 6 + Math.random() * 9 + hurt * 5);
    }
  }

  function drawVeins(gl, pulse) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (var i = 0; i < veins.length; i++) {
      var v = veins[i], p = Math.max(0, Math.min(1, (gl - v.start) / 0.55));
      if (p <= 0) continue;
      var segs = (v.pts.length - 1) * p, full = Math.floor(segs), frac2 = segs - full;
      var w = v.w * (0.75 + pulse * 0.45) * (0.6 + gl * 0.95);
      g.beginPath(); g.moveTo(v.pts[0][0], v.pts[0][1]);
      for (var k = 1; k <= full; k++) g.lineTo(v.pts[k][0], v.pts[k][1]);
      if (full < v.pts.length - 1) {
        var a = v.pts[full], b = v.pts[full + 1];
        g.lineTo(a[0] + (b[0] - a[0]) * frac2, a[1] + (b[1] - a[1]) * frac2);
      }
      g.strokeStyle = 'rgba(92,0,12,' + (0.55 + 0.3 * gl) + ')'; g.lineWidth = w; g.stroke();
      g.strokeStyle = 'rgba(205,24,44,' + (0.32 * gl) + ')'; g.lineWidth = Math.max(0.5, w * 0.35); g.stroke();   // wet highlight
    }
  }

  function draw(dt) {
    g.clearRect(0, 0, W, H);
    var gl = VA.gore || 0, now = performance.now();
    // wet edge when hurt
    var hurt = Math.max(0, (0.55 - frac) / 0.55);
    if (hurt > 0.02) {
      var pulse = 0.75 + Math.sin(now / (260 - hurt * 120)) * 0.25;
      var gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .32, W / 2, H / 2, Math.max(W, H) * .72);
      gr.addColorStop(0, 'rgba(120,0,12,0)'); gr.addColorStop(1, 'rgba(120,0,12,' + (0.38 * hurt * pulse) + ')');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      lowT -= dt;
      if (lowT <= 0) { lowT = 1.8 - hurt * 0.8; splat(Math.random() * W, Math.random() * H * .25, 6 + hurt * 10); }
    }
    // gore: the shadow is near
    if (gl > 0.03) {
      var beat = 0.5 + 0.5 * Math.sin(now / 1000 * (5 + gl * 7));
      var grd = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * (.42 - gl * .14), W / 2, H / 2, Math.max(W, H) * .7);
      grd.addColorStop(0, 'rgba(110,0,10,0)'); grd.addColorStop(1, 'rgba(110,0,10,' + (0.5 * gl * (0.8 + 0.2 * beat)) + ')');
      g.fillStyle = grd; g.fillRect(0, 0, W, H);
      drawVeins(gl, beat);
      if (gl > 0.45) {                                   // very close: blood curtains down from the top of the lens
        var ck = Math.min(1, (gl - 0.45) / 0.5);
        g.fillStyle = 'rgba(92,0,12,' + (0.82 * ck) + ')';
        g.fillRect(0, 0, W, H * 0.022 * ck);
        for (var c2 = 0; c2 < curtain.length; c2++) {
          var cd = curtain[c2], L = H * (0.018 + cd.len * 0.2) * ck * (0.96 + 0.04 * beat);
          g.fillRect(cd.x - cd.w / 2, 0, cd.w, L);
          g.beginPath(); g.arc(cd.x, L, cd.w * 0.85, 0, 6.2832); g.fill();
        }
      }
      goreT -= dt;
      if (goreT <= 0) {
        goreT = Math.max(0.45, 2.4 - gl * 2.2) * (0.6 + Math.random() * 0.8);
        var ex = Math.random() < .5;
        splat(ex ? (Math.random() < .5 ? W * Math.random() * .25 : W * (.75 + Math.random() * .25)) : W * (.15 + Math.random() * .7),
              H * Math.random() * (ex ? .8 : .35), 5 + gl * 11 + Math.random() * 4);
      }
    }
    for (var i = splats.length - 1; i >= 0; i--) {
      var s = splats[i]; s.age += dt; s.life = 1 - s.age / 7;
      if (s.life <= 0) { splats.splice(i, 1); continue; }
      var a = Math.min(1, s.life * 1.6) * 0.7;
      g.fillStyle = 'rgba(' + (95 + ((s.big * 3) | 0) % 25) + ',0,10,' + a + ')';
      for (var b = 0; b < s.blobs.length; b++) { var o = s.blobs[b]; g.beginPath(); g.arc(s.x + o.dx, s.y + o.dy, o.r, 0, 6.2832); g.fill(); }
      g.fillStyle = 'rgba(150,6,20,' + a * 0.55 + ')';
      g.beginPath(); g.arc(s.x - s.big * .1, s.y - s.big * .1, s.big * .22, 0, 6.2832); g.fill();
      // drip running down the lens, slowing as it goes
      if (s.dripL < H * .55) { s.dripL += s.dripV * dt * (1.2 - s.age / 9); s.dripV *= 0.995; }
      g.fillStyle = 'rgba(100,0,12,' + a + ')';
      g.fillRect(s.dripX - s.dripW / 2, s.y, s.dripW, s.dripL);
      g.beginPath(); g.arc(s.dripX, s.y + s.dripL, s.dripW * .9, 0, 6.2832); g.fill();
    }
  }
  function loop(t) {
    var dt = Math.min(0.1, (t - last) / 1000 || 0.016); last = t;
    draw(dt);
    if (splats.length || frac < .55 || (VA.gore || 0) > 0.02) requestAnimationFrame(loop); else { running = false; g.clearRect(0, 0, W, H); }
  }
  function start() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); } }
  function clear() { splats.length = 0; frac = 1; g.clearRect(0, 0, W, H); }

  VA.bus.on('damaged', onHit);
  VA.bus.on('health', function (cur, max) { frac = max ? Math.max(0, Math.min(1, cur / max)) : 1; if (frac < .55) start(); });
  VA.bus.on('start', clear);
  VA.bus.on('gameover', function () { frac = 1; });
  VA.Blood = { hit: onHit, clear: clear, wake: start, veins: function () { return veins.length; } };
})();
