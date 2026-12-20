/* Blood on screen when the player is hit: splatters that run down the lens,
   plus a wet red edge and slow drips while health is low. Stylised, deep red. */
(function () {
  'use strict';
  var VA = window.VA; if (!VA || !VA.bus) return;
  var cv = document.createElement('canvas');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:4;';
  document.body.appendChild(cv);
  var g = cv.getContext('2d'), W = 0, H = 0, splats = [], frac = 1, running = false, last = 0, lowT = 0;
  function size() { W = cv.width = Math.ceil(innerWidth / 2); H = cv.height = Math.ceil(innerHeight / 2); }
  size(); addEventListener('resize', size);

  function splat(x, y, big) {
    var blobs = [], n = 5 + ((Math.random() * 6) | 0);
    for (var i = 0; i < n; i++) blobs.push({ dx: (Math.random() - .5) * big * 1.6, dy: (Math.random() - .5) * big * 1.3, r: big * (0.15 + Math.random() * 0.45) });
    splats.push({ x: x, y: y, big: big, blobs: blobs, life: 1, age: 0, dripV: 6 + Math.random() * 16, dripL: 0, dripX: x + (Math.random() - .5) * big * .6, dripW: 1.5 + Math.random() * 2.5 });
    if (splats.length > 14) splats.shift();
    start();
  }
  function onHit(dx, dz) {
    var hurt = 1 - frac, n = 1 + (Math.random() < .5 ? 1 : 0);
    var side = (dx || 0) * 0 + (Math.random() < .5 ? -1 : 1);
    for (var i = 0; i < n; i++) {
      var edge = Math.random() < .7;
      var x = edge ? (side > 0 ? W * (.65 + Math.random() * .35) : W * Math.random() * .35) : W * (.2 + Math.random() * .6);
      var y = H * (edge ? Math.random() * .9 : Math.random() * .5);
      splat(x, y, 8 + Math.random() * 14 + hurt * 8);
    }
  }
  function draw(dt) {
    g.clearRect(0, 0, W, H);
    // wet edge when hurt
    var hurt = Math.max(0, (0.55 - frac) / 0.55);
    if (hurt > 0.02) {
      var pulse = 0.75 + Math.sin(performance.now() / (260 - hurt * 120)) * 0.25;
      var gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .32, W / 2, H / 2, Math.max(W, H) * .72);
      gr.addColorStop(0, 'rgba(120,0,12,0)'); gr.addColorStop(1, 'rgba(120,0,12,' + (0.55 * hurt * pulse) + ')');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      lowT -= dt;
      if (lowT <= 0) { lowT = 0.9 - hurt * 0.55; splat(Math.random() * W, Math.random() * H * .25, 6 + hurt * 10); }
    }
    for (var i = splats.length - 1; i >= 0; i--) {
      var s = splats[i]; s.age += dt; s.life = 1 - s.age / 7;
      if (s.life <= 0) { splats.splice(i, 1); continue; }
      var a = Math.min(1, s.life * 1.6) * 0.78;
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
    if (splats.length || frac < .55) requestAnimationFrame(loop); else { running = false; g.clearRect(0, 0, W, H); }
  }
  function start() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); } }
  function clear() { splats.length = 0; frac = 1; g.clearRect(0, 0, W, H); }

  VA.bus.on('damaged', onHit);
  VA.bus.on('health', function (cur, max) { frac = max ? Math.max(0, Math.min(1, cur / max)) : 1; if (frac < .55) start(); });
  VA.bus.on('start', clear);
  VA.bus.on('gameover', function () { frac = 1; });
  VA.Blood = { hit: onHit, clear: clear };
})();
