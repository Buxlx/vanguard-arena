/* Fear layer: screen dread, heartbeat and warnings, driven by VA.fear (0..1) from enemies.js. */
(function () {
  'use strict';
  var fear = 0, lastOp = -1, lastTxt = '', txtUntil = 0;
  var ctx = null, drone = null, droneGain = null, master = null, nextBeat = 0, ok = true;

  var vig = document.createElement('div');
  vig.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:4;opacity:0;' +
    'background:radial-gradient(ellipse at center,rgba(60,0,8,0) 28%,rgba(72,0,10,.55) 68%,rgba(20,0,4,.96) 100%);';
  var tint = document.createElement('div');
  tint.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:4;opacity:0;background:rgba(74,0,10,.62);mix-blend-mode:multiply;';
  var gray = document.createElement('div');
  gray.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:4;display:none;background:#808080;mix-blend-mode:saturation;';
  var msg = document.createElement('div');
  msg.style.cssText = 'position:fixed;left:0;right:0;top:22%;text-align:center;pointer-events:none;z-index:6;opacity:0;' +
    'font-family:Bungee,Impact,system-ui,sans-serif;font-size:clamp(18px,4vw,38px);letter-spacing:.14em;color:#ff2a4a;' +
    'text-shadow:0 0 18px #ff1f3d,3px 0 0 #19d3c5,-3px 0 0 #8a5cff;transition:opacity .15s;';
  document.body.appendChild(vig); document.body.appendChild(gray); document.body.appendChild(tint); document.body.appendChild(msg);

  function say(text, secs) { lastTxt = text; txtUntil = performance.now() + secs * 1000; msg.textContent = text; }

  function audioInit() {
    if (ctx || !ok) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { ok = false; return; }
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
      drone = ctx.createOscillator(); drone.type = 'sawtooth'; drone.frequency.value = 46;
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 140;
      droneGain = ctx.createGain(); droneGain.gain.value = 0;
      drone.connect(lp); lp.connect(droneGain); droneGain.connect(master); drone.start();
    } catch (e) { ok = false; ctx = null; }
  }
  function thump(t, vol) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(62, t); o.frequency.exponentialRampToValueAtTime(34, t + 0.16);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.22);
  }
  function sting() {
    if (!ctx) return;
    var t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(48, t + 1.3);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(2400, t); lp.frequency.exponentialRampToValueAtTime(120, t + 1.3);
    o.connect(lp); lp.connect(g); g.connect(master); o.start(t); o.stop(t + 1.5);
  }

  VA.bus.on('start', function () { audioInit(); if (ctx && ctx.state === 'suspended') ctx.resume(); fear = 0; nextBeat = 0; });
  VA.bus.on('mimic', function (what) {
    if (what === 'spawn') { say('IT HAS YOUR FOOTSTEPS', 3.2); sting(); }
    else if (what === 'dead') say('IT WILL COME BACK', 2.4);
  });

  var last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.1, (now - last) / 1000); last = now;
    var active = VA.state && VA.state.playing && !VA.state.paused;
    var f = active ? (VA.fear || 0) : 0;
    fear += (f - fear) * Math.min(1, dt * 6);
    var pulse = fear > 0.05 ? 0.5 + 0.5 * Math.sin(now / 1000 * (4 + fear * 8)) : 0;
    var op = fear < 0.03 ? 0 : Math.min(1, fear * (0.8 + 0.25 * pulse));
    if (Math.abs(op - lastOp) > 0.01) {
      lastOp = op; vig.style.opacity = op.toFixed(3); tint.style.opacity = (op * 0.7).toFixed(3);
      gray.style.display = op > 0.03 ? 'block' : 'none'; gray.style.opacity = Math.min(0.85, op * 0.9).toFixed(3);
    }

    var showTxt = now < txtUntil;
    var behind = active && VA.mimicBehind;
    if (behind) { msg.textContent = 'IT IS BEHIND YOU'; msg.style.opacity = (Math.random() < 0.15 ? 0.25 : 1); }
    else if (showTxt) { msg.textContent = lastTxt; msg.style.opacity = 1; }
    else msg.style.opacity = 0;

    if (ctx && ok) {
      if (droneGain) droneGain.gain.setTargetAtTime(active ? fear * 0.09 : 0, ctx.currentTime, 0.2);
      if (active && fear > 0.05 && ctx.state === 'running') {
        var t = ctx.currentTime;
        if (nextBeat < t) nextBeat = t + 0.05;
        if (t >= nextBeat) {
          var vol = 0.08 + fear * 0.3;
          thump(t, vol); thump(t + 0.17, vol * 0.7);
          nextBeat = t + (1.15 - 0.8 * fear);
        }
      }
    }
  }
  requestAnimationFrame(frame);
})();
