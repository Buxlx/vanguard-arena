/* Vanguard Arena - adventure mode: storyline, chapters, dialogue, objectives. */
(function () {
  'use strict';
  var VA = window.VA;
  if (!VA) return;

  var S = VA.Story = {};
  var isAdv = function () { return VA.profile && VA.profile.mode === 'adventure'; };

  // ---------------------------------------------------------------- story data
  // Chapters keyed by wave number. Each has act, title, lines (dialogue), objective.
  var CHAPTERS = {
    1:  { act: 'I', title: 'COLD OPEN', lines: [
      'Rook: "Welcome to the Hearth, rookies. Try not to die on camera."',
      'Vega: "The floor is warm. The crowd is... watching."',
      'Brick: "...Ready."',
      'Mara: "Eyes open. Something is already moving."'
    ], objective: 'Survive the first wave. Learn the basics.' },
    2:  { act: 'I', title: 'BREAKFAST OF CHAMPIONS', lines: [
      'Announcer: "Gunners inbound. Smile for the viewers."',
      'Brick: "I will hold the door."',
      'Mara: "Eleven minutes. I counted."'
    ], objective: 'Hold the line against gunners.' },
    3:  { act: 'I', title: 'THE LONG WATCH', lines: [
      'Vega: "Dead conduits. Someone built this place to be serviced."',
      'Mara: "Catwalk is mine. I do not blink."',
      'Rook: "First siege. Stay sharp."'
    ], objective: 'Survive the siege wave.' },
    4:  { act: 'I', title: 'BIG BUMBLE', lines: [
      'Boss: BIG BUMBLE, THE FIRST BATCH.',
      'Vega: "Its shell says PROPERTY OF THE HEARTH. Unit 001."',
      'Rook: "They are not monsters. They are appliances."'
    ], objective: 'Defeat Big Bumble.' },
    5:  { act: 'II', title: 'OVERCLOCK', lines: [
      'Vega: "I found a valve the size of a car. I am opening it."',
      'Rook: "Time is speeding up. Score is a rocket."',
      'Mara: "I forgot part of my own name."'
    ], objective: 'Overclocked wave. Burn the seconds.' },
    6:  { act: 'II', title: 'ZOOMKIN ALLEY', lines: [
      'Mara: "A zoomkin stopped. It tilted its head. It ran AWAY."',
      'Rook: "They know us."',
      'Vega: "They know what we are."'
    ], objective: 'Clear the zoomkin swarm.' },
    7:  { act: 'II', title: 'SESAME, THE FIRST RING', lines: [
      'Boss: SESAME, THE FIRST RING.',
      'Rook: "Names inside the shell. Previous operators."',
      'Vega: "The bagels are failed champions. Fused back into dough."'
    ], objective: 'Defeat Sesame.' },
    8:  { act: 'II', title: 'THE UNDERSTUDY', lines: [
      'Rook: "I recognize a name. It is mine."',
      'Mara: "You have died here before."',
      'Rook: "The season number is enormous."'
    ], objective: 'Face the truth about Rook.' },
    9:  { act: 'III', title: 'THE GAUNTLET', lines: [
      'Vega: "The archive. Every past champion, repainted."',
      'Mara: "Those faces are mine."',
      'Rook: "The show is a loop. The same four people losing."'
    ], objective: 'Survive the boss rush archive.' },
    10: { act: 'III', title: 'TOAST OF THE TOWN', lines: [
      'Boss: MARK ONE, SUNNY SIDE.',
      'Mark One: "HELP US. WE ARE THE CREW."',
      'Brick: "...Understood."'
    ], objective: 'Defeat the toaster bosses.' },
    11: { act: 'III', title: 'MARK ZERO', lines: [
      'Boss: MARK ZERO, THE HEARTH.',
      'Mark Zero: "Stay tuned."',
      'Vega: "The furnace is a person. The first volunteer."'
    ], objective: 'Defeat Mark Zero.' },
    12: { act: 'III', title: 'THE FURNACE', lines: [
      'Vega: "The audience is not real. A recording of losers."',
      'Rook: "We are a save file."',
      'Mara: "Then we stop being scored."'
    ], objective: 'Break the loop.' },
    13: { act: 'IV', title: 'TWO MINUTES', lines: [
      'Vega: "Overclocked. All four of us. Burn the seconds."',
      'Brick: "I carry the relay."',
      'Rook: "Brick...?"',
      'Brick: "I am still here. Go."'
    ], objective: 'Reach the signal tower.' },
    14: { act: 'IV', title: 'THE PRODUCER', lines: [
      'The Producer: "I edit reality. I rerun your best moments."',
      'Rook: "You offer us a name and no memory."',
      'Mara: "We refuse."'
    ], objective: 'Defeat The Producer.' },
    15: { act: 'IV', title: 'THE CHOICE', lines: [
      'Rook: "We stop fighting. Let the timer run out."',
      'Vega: "No champion. No applause to harvest."',
      'Mara: "The recording skips."'
    ], objective: 'Survive until the timer ends.' },
    16: { act: 'IV', title: 'THE LONG WATCH (REPRISE)', lines: [
      'Rook: "Hold the doors. The crew evacuates."',
      'Vega: "The fabricator starves. Waves thin."',
      'Rook: "The first enemy I killed... is the last I spare."',
      '... the bumbler sits down and switches itself off.'
    ], objective: 'Hold the doors. Spare the last bumbler.' }
  };

  var ENDING_LINES = [
    'The Hearth becomes the Vanguard far-field station.',
    'Real rules. No audience.',
    'Rook keeps the door and answers to his own name.',
    'Brick shows up for shifts.',
    'Mara teaches the freed crew to shoot things that want to be shot.',
    'Vega rewrites the last line of code: the audience lives when you survive.',
    'A new signal, unencrypted: "Tune in?"',
    'The four laugh. Then someone gets a countdown anyway.'
  ];

  // The hidden ending: winning the show means becoming an appliance.
  // Every appliance you destroyed all season was a former champion.
  var APPLIANCE_ENDING = [
    'You cleared the Hearth. The crowd roars. The podium lights up.',
    'Rook: "We won. We actually won."',
    'Vega: "Wait. Look at the trophies behind the win screen."',
    '...',
    'Each trophy has a name. A date. A kill count.',
    'Each one matches someone you killed this season.',
    'Brick: "...They won too."',
    'Mara: "The prizes are people. Retired. Repurposed. Kept in service."',
    'Rook: "We are not the first to stand here. We are the next to be shelved."',
    'The podium hums. A chassis slides out. A nameplate waits.',
    'It has your name on it.',
    '...',
    'The Hearth does not let anyone leave.',
    'It only changes what you are for.'
  ];

  // ---------------------------------------------------------------- state
  var curChapter = null;
  var lineIdx = 0;
  var typing = false;
  var typeTimer = null;
  var objective = '';
  var completed = false;

  // ---------------------------------------------------------------- DOM
  var root = null, titleEl = null, actEl = null, dlgEl = null, objEl = null, hintEl = null;
  function buildDOM() {
    if (root) return;
    root = document.createElement('div');
    root.id = 'va-story';
    root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:40;font-family:system-ui,sans-serif;';
    // chapter title banner (top center)
    var ban = document.createElement('div');
    ban.style.cssText = 'position:absolute;top:14%;left:50%;transform:translateX(-50%);text-align:center;pointer-events:none;';
    actEl = document.createElement('div');
    actEl.style.cssText = 'font-size:12px;letter-spacing:3px;color:#ffd23f;text-shadow:0 2px 6px #000;';
    ban.appendChild(actEl);
    titleEl = document.createElement('div');
    titleEl.style.cssText = 'font-size:26px;font-weight:800;color:#fff;text-shadow:0 3px 10px #000;margin-top:4px;opacity:0;transition:opacity .6s;';
    ban.appendChild(titleEl);
    root.appendChild(ban);
    // dialogue box (bottom)
    var box = document.createElement('div');
    box.style.cssText = 'position:absolute;bottom:6%;left:50%;transform:translateX(-50%);width:min(720px,88vw);background:rgba(10,12,24,.78);border:1px solid rgba(255,255,255,.18);border-radius:14px;padding:14px 18px;color:#fff;pointer-events:auto;backdrop-filter:blur(4px);';
    dlgEl = document.createElement('div');
    dlgEl.style.cssText = 'font-size:15px;line-height:1.5;min-height:42px;white-space:pre-wrap;';
    box.appendChild(dlgEl);
    hintEl = document.createElement('div');
    hintEl.style.cssText = 'font-size:11px;color:#aaa;margin-top:6px;text-align:right;';
    hintEl.textContent = 'Click or press Space to advance';
    box.appendChild(hintEl);
    root.appendChild(box);
    // objective (top right)
    objEl = document.createElement('div');
    objEl.style.cssText = 'position:absolute;top:6%;right:2%;background:rgba(10,12,24,.6);border:1px solid rgba(25,211,197,.4);border-radius:10px;padding:8px 12px;color:#19d3c5;font-size:12px;max-width:240px;pointer-events:none;';
    root.appendChild(objEl);
    document.body.appendChild(root);
    root.style.display = 'none';

    // advance on click/space
    function advance() {
      if (!isAdv() || !root || root.style.display === 'none') return;
      if (typing) { finishType(); return; }
      nextLine();
    }
    window.addEventListener('keydown', function (e) { if (e.code === 'Space') { e.preventDefault(); advance(); } });
    root.addEventListener('click', advance);
  }

  function showRoot(on) { if (root) root.style.display = on ? 'block' : 'none'; }

  // ---------------------------------------------------------------- typewriter
  function typeLine(text) {
    if (!dlgEl) return;
    typing = true;
    dlgEl.textContent = '';
    var i = 0;
    if (typeTimer) clearInterval(typeTimer);
    typeTimer = setInterval(function () {
      if (i >= text.length) { clearInterval(typeTimer); typeTimer = null; typing = false; return; }
      dlgEl.textContent += text.charAt(i);
      i++;
    }, 18);
  }
  function finishType() {
    if (!curChapter) return;
    if (typeTimer) { clearInterval(typeTimer); typeTimer = null; }
    typing = false;
    dlgEl.textContent = curChapter.lines[lineIdx - 1] || '';
  }

  function nextLine() {
    if (!curChapter) return;
    if (lineIdx >= curChapter.lines.length) {
      // chapter done; keep objective visible
      dlgEl.textContent = '';
      hintEl.textContent = 'Objective: ' + objective;
      return;
    }
    var t = curChapter.lines[lineIdx];
    lineIdx++;
    typeLine(t);
  }

  function startChapter(n) {
    var c = CHAPTERS[n];
    if (!c) return;
    curChapter = c;
    lineIdx = 0;
    objective = c.objective;
    if (titleEl) {
      actEl.textContent = 'ACT ' + c.act;
      titleEl.textContent = c.title;
      titleEl.style.opacity = '1';
      setTimeout(function () { if (titleEl) titleEl.style.opacity = '0'; }, 3200);
    }
    if (objEl) objEl.textContent = 'OBJECTIVE: ' + objective;
    if (dlgEl) dlgEl.textContent = '';
    nextLine();
  }

  function showEnding() {
    if (!dlgEl) return;
    curChapter = null;
    var i = 0;
    dlgEl.textContent = '';
    var t = setInterval(function () {
      if (i >= ENDING_LINES.length) { clearInterval(t); return; }
      dlgEl.textContent += (i ? '\n' : '') + ENDING_LINES[i];
      i++;
    }, 900);
  }
  function showApplianceEnding() {
    if (!dlgEl) return;
    curChapter = null;
    dlgEl.textContent = '';
    if (titleEl) { actEl.textContent = 'FINAL REVELATION'; titleEl.textContent = 'THE PRIZE'; titleEl.style.opacity = '1'; }
    var i = 0;
    var t = setInterval(function () {
      if (i >= APPLIANCE_ENDING.length) { clearInterval(t); return; }
      dlgEl.textContent += (i ? '\n' : '') + APPLIANCE_ENDING[i];
      i++;
    }, 1100);
  }

  // ---------------------------------------------------------------- wiring
  function init() {
    buildDOM();
    if (VA.bus && VA.bus.on) {
      VA.bus.on('start', function () {
        if (!isAdv()) { showRoot(false); return; }
        curChapter = null; lineIdx = 0; completed = false;
        showRoot(true);
        if (objEl) objEl.textContent = 'OBJECTIVE: Survive.';
        if (dlgEl) dlgEl.textContent = 'Rook: "Welcome to the Hearth, rookies."';
      });
      VA.bus.on('wave', function (n) {
        if (!isAdv()) return;
        showRoot(true);
        startChapter(n);
      });
      VA.bus.on('killed', function (x, y, z, pts) {
        if (!isAdv()) return;
        // big kill toast
        if (pts && pts >= 1500 && VA.bus.emit) VA.bus.emit('toast', 'BIG KILL', 0xffd23f);
      });
      VA.bus.on('gameover', function () {
        if (!isAdv()) return;
        // Show the hidden appliance ending if the player reached wave 8+.
        var w = (VA.state && VA.state.wave) || 0;
        if (w >= 8) showApplianceEnding();
        else showEnding();
      });
    }
  }

  S.isAdventure = isAdv;
  S.startChapter = startChapter;
  S.showEnding = showEnding;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else setTimeout(init, 0);
})();
