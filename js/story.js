/* Story + progression. You start alone; companions find you as you survive.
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

  var done = {};
  var BEATS = {
    2: function () {
      VA.Player.droneOwned = true; toast('PIP ONLINE', '#ffd23f');
      show('PIP', '#ffd23f', 'A dead maintenance drone reboots in the rubble. It scans you, beeps once, and decides you are worth following. Press F to pat it.');
    },
    4: function () {
      if (VA.Pets) VA.Pets.unlock('gawker'); toast('GAWKER JOINS', '#ff4a5a');
      show('GAWKER', '#ff4a5a', 'Something has been staring at you from the dark since wave one. Now it walks beside you and will not blink. [B] STARE freezes whatever it is looking at.');
    },
    6: function () {
      if (VA.Pets) VA.Pets.unlock('fuzzo'); toast('FUZZO JOINS', '#ffb347');
      show('FUZZO', '#ffb347', 'A grinning thing, stitched together and left behind, climbs out of the wreckage and decides you are its person. [Z] ROAR.');
    },
    8: function () { show('THE COLLECTOR', '#c4152f', 'Your footsteps are already in my collection. Soon the rest of you will be.', 5000); },
    10: function () { show('THE COLLECTOR', '#c4152f', 'Bring me the pets, little vanguard. I have lost so many.', 5200); }
  };
  VA.bus.on('start', function () {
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
  VA.Story = { beats: BEATS };
})();
