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
    ], objective: 'Hold the doors. Spare the last bumbler.' },
    17: { act: 'V', title: 'EXTENDED WARRANTY', lines: [
      'Host: "Welcome back, champions."',
      'Rook: "We won."',
      'Host: "You did. That is the trouble with winning. It is a delivery."',
      'Vega: "Say the prize out loud."',
      'Host: "Installation. Date is on the paperwork."',
      'Brick: "Nobody told us there was paperwork."',
      'Host: "It was in the small print. You signed the small print."',
      'Mara: "We signed a release form. It was one line."',
      'Host: "One line is enough. Stoves have one line."',
      'Rook: "The appliances. The ones that fought us. Who were they?"',
      'Host: "Winners. Very good winners. Some of the best."',
      'Vega: "And they remember."',
      'Host: "Front-loaders never forget."',
      'Floor Manager: "Would you like to be tagged, or would you like to be difficult?"',
      'Rook: "Difficult."',
      'Floor Manager: "I will note that under customer preference."'
    ], objective: 'Reach the loading dock before the truck is sealed.' },
    18: { act: 'V', title: 'PARTS AND LABOUR', lines: [
      'Rook: "You were a champion."',
      'Technician: "Two seasons ago. Best one I had."',
      'Vega: "Why are you fixing them instead of fighting us?"',
      'Technician: "Somebody has to. Also, I like it. You get to stay standing."',
      'Brick: "You chose this."',
      'Technician: "I chose the version of this where I have thumbs."',
      'Mara: "What happens to us after installation?"',
      'Technician: "You work. The audience runs you. That is the show."',
      'Rook: "The audience is appliances."',
      'Technician: "The audience is every appliance. Where do you think the marks come from?"',
      'Technician: "Parts cage is fine. It is what is in the cage you will not like."',
      'Rook: "Try me."',
      'Technician: "Read the number on that plate."',
      'Rook: "...This is mine."',
      'Technician: "That is a refurb number. You have had this fight before. Welcome back."',
      'Mara: "He is not a refurb."',
      'Technician: "Everyone in the cage is a refurb. I am a refurb. You are a refurb."',
      'Vega: "Then who is the original?"',
      'Technician: "Ask the tape."',
      'Kettle: "He is lying about the tape."',
      'Technician: "Do not listen to the kettle."'
    ], objective: 'Cross the Repair Bay without scrapping the witnesses.' },
    19: { act: 'V', title: 'MODEL YEAR', lines: [
      'Vega: "That is me."',
      'Rook: "That is not you. That is a suit with your face."',
      'Vega: "It moves like me."',
      'Brick: "It moves better than me. That is worse."',
      'Season One: "Welcome back. Please step onto your mark."',
      'Mara: "It is a recording."',
      'Rook: "It is a recording that is winning."',
      'Season One: "You are the third version of this finale. The first went badly. The second went worse."',
      'Brick: "We do not want to see the third."',
      'Season One: "You do not have to watch. You have to be watched."',
      'Mara: "The tape. Pull the tape and it stops."',
      'Season One: "You are the one who signs. You always are. Every version of you signs."',
      'Rook: "Not this one."',
      'Season One: "That is what the last one said. We wrote it in the show notes."',
      'Kettle: "It is lying. It is a recording. It only knows what it was told."',
      'Host: "Do not listen to the kettle."'
    ], objective: 'Survive the reel. Pull the master tape.' },
    20: { act: 'V', title: 'INSTALLATION DAY', lines: [
      'Host: "One seat left. It is yours. It has always been yours."',
      'Rook: "You were a champion."',
      'Host: "Season one. First to win, first to hold the show."',
      'Mara: "The prize is running it."',
      'Host: "The prize is being it. I am not standing here. I am installed."',
      'Vega: "So it is not a punishment."',
      'Host: "It is a job. It is a good job. Someone has to keep the lights on."',
      'Brick: "And the new one replaces you."',
      'Host: "No. Nobody replaces me. They go in the shelves next to me. That is the seat."',
      'Rook: "Then there is no seat."',
      'Host: "There is a seat. It is just not the seat you thought."',
      'Mara: "You want company."',
      'Host: "I want the show to continue. The company is a bonus."',
      'Rook: "Turn it off."',
      'Host: "You cannot. It is not a show with a plug. It is a show with a season."',
      'Vega: "Then we start a new one."'
    ], objective: 'Reach the socket. Beat the Host. Make the call.' },
    21: { act: 'VI', title: 'RENEWAL CLAUSE', lines: [
      'Host: "Congratulations. Your contract has been extended."',
      'Rook: "I did not sign anything."',
      'Host: "Nobody does. That is the convenience of it."',
      'Brick: "Do we get lunch?"',
      'Host: "You get a warranty."',
      'Vega: "How long is the warranty?"',
      'Host: "That is the extended part."',
      'Mara: "Forty chairs. There are four of us."',
      'Rook: "Do not let the clipboard see you reading it."'
    ], objective: 'Walk the set. Find the signature on the renewal.' },
    22: { act: 'VI', title: 'PARTS AND SERVICE', lines: [
      'Mara: "This one is mine. It is dated next Thursday."',
      'Vega: "Mine is dated next Thursday too."',
      'Mara: "That is a scheduling problem."',
      'Brick: "Mine says pending."',
      'Rook: "Pending is worse."',
      'Host: "Please do not remove the tags. The tags are how we know whose you are."',
      'Vega: "SPINDOWN. THE BROIL. FREEZER BURN. KETTLEBELL. THE DING."',
      'Rook: "They are not new. They are recast."',
      'Mara: "And they are the molds for the next ones."'
    ], objective: 'Find your own serial tag before the stocktake.' },
    23: { act: 'VI', title: 'THE SALES FLOOR', lines: [
      'Rep: "We do not sell appliances. We sell the moment they stop being people."',
      'Host: "I am the best-selling model."',
      'Rook: "How many hosts have there been?"',
      'Host: "I am the fourth."',
      'Rook: "Where are the other three?"',
      'Host: "Cleveland. They are very happy. They are a range."',
      'Rep: "They are a range. Please do not say breakfast bar on the floor."',
      'Vega: "Lot 4 is us."',
      'Mara: "The exit is a loading dock. The dock is a stage."',
      'Brick: "The stage has a wave counter. It says 01."'
    ], objective: 'Cut the sales feed before the rep reaches Lot 4.' },
    24: { act: 'VI', title: 'THE HOST\'S SHIFT', lines: [
      'Host: "I did season one. I won. This is what winning looks like."',
      'Mara: "You want out."',
      'Host: "I have wanted out since the microwave."',
      'Rep: "And the audience loves you for it."',
      'Brick: "So we do not beat you."',
      'Host: "Correct. You let me win, and I clock out, and one of you sits down."',
      'Vega: "And if we beat you?"',
      'Host: "Then you sit down anyway. It is a very well-built show."',
      'Rook: "There is a door that is not on the set plan."',
      'Host: "It has been there the whole time. Nobody had the paperwork to use it."'
    ], objective: 'Play the Shift to a decision.' }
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

  // Alternate endings beyond the appliance reveal.
  var PILOT_LIGHT_ENDING = [
    'The appliance hums once and stops asking to be fixed.',
    'You have not won. Nobody in this building has ever won.',
    'But the loop is not the room. The loop is what the room assumes you will do next.',
    'It assumed wrong, politely, and for once the paperwork did not argue.',
    'The Hearth cools a degree. That is not a metaphor; you checked the gauge.',
    'Everyone who was stuck here is still here. They are just not stuck.',
    'Tomorrow the arena resets, as it always does, and nobody minds as much.'
  ];
  var PERPETUAL_ENDING = [
    'Defeat logged. Outcome: expected.',
    'The appliance appreciates your consistency. That is the word it uses.',
    'It offers you a role in the next cycle. Seasonal, unpaid, structurally permanent.',
    'You accept, because declining was not in the prompt.',
    'The Hearth does not gloat. It schedules.',
    'Your name now appears in the maintenance notes, under known component.',
    'See you next loop. You will recognize it by the furniture.'
  ];
  var MODEL_ZERO_ENDING = [
    'The Hearth was the prototype. The appliance was the recall notice.',
    'Every loop you ran was a field test, and you were the operator, not the subject.',
    'That is a kindness, in the way a closure is a kindness.',
    'It asks whether you would like the cycle ended or merely understood.',
    'You get one answer. The prompt is timed, which is the only honest thing it has done.',
    'Either way, it stops calling you a component.',
    'The lights in the corridor were never lights. They were confirmation.'
  ];
  var NO_KILL_ENDING = [
    'Integrity check complete. Casualties: zero. Records: confused.',
    'The appliance is not destroyed. It is unplugged, which it considers a demotion.',
    'Nothing in this arena required finishing, and nobody told you that.',
    'The Hearth asks who you think you are.',
    'You say: someone who read the objectives instead of the suggestions.',
    'It reclassifies you from participant to anomaly. The tone improves considerably.',
    'The loop continues. It is just stopping being a loop and starting being a place.'
  ];
  var SEAT_ENDING = [
    'One of the four takes the seat. The other three walk out with a clipped warranty.',
    'The Hearth keeps running. The shelves get one more champion who is awake.',
    'The Host: "You will be back. Everyone comes back. It is a very good kitchen."'
  ];
  var UNPLUG_ENDING = [
    'Every appliance on the shelves wakes at once.',
    'The audience floods the kitchen. The facade comes down for good.',
    'The four leave together. There is no prize anymore.',
    'There are also no protections. The appliances are loose, and so is the show grammar.',
    'A new signal, unencrypted: "Tune in?"'
  ];
  var WALK_OUT_ENDING = [
    'You take the tape, take the shelves, and leave the stage quietly.',
    'The Host stays installed and keeps the lights on alone.',
    'The Hearth survives as a place. The four win their own bodies.',
    'It is a deal, not a victory.',
    'The Host, on the way out: "You will be back. Everyone comes back. It is a very good kitchen."'
  ];

  var CLOCKED_OUT_ENDING = [
    'The Host loses on purpose. It has been losing on purpose for four seasons.',
    'The rep resets the board. The Host clocks out. One of you sits down.',
    'The season continues under new management.',
    'The Host, at the door: "Water the plant. It is the only thing here that is real."',
    'The Hearth does not end. It just changes whose turn it is to keep the lights on.'
  ];
  var SHIPPED_ENDING = [
    'The winner is tagged and loaded.',
    'Lot 4 goes to the floor. The rep is warm, unhurried, and correct.',
    'The range in Cleveland gets a new neighbour.',
    'The show does not gloat. It files.',
    'Next season is already in production.'
  ];
  var BREAK_ROOM_ENDING = [
    'Nobody wins. All five walk out of a door that was never on the set plan.',
    'The wave counter follows them: 01, 01, 01.',
    'The Hearth goes dark behind them. It does not relight.',
    'The four do not look back. The Host does, once, and smiles.',
    'Nobody says the word "warranty".',
    'The fire can be carried out.',
    'The Hearth is cold now. It was never yours to feed.'
  ];

  // Collectible story items, one every other wave.
  var ITEMS = [
    { wave: 2, name: 'WARM COALS', line: 'A fistful of coals, still soft as bread. The Hearth was never a place. It was a fire someone carried here.' },
    { wave: 4, name: 'MENDED POT', line: 'A cook pot, cracked and riveted. The Hearth was a kitchen before it was an arena.' },
    { wave: 6, name: 'CHALK TALLY', line: 'Tally marks in tens. Something counts the waves. The arena is kept.' },
    { wave: 8, name: 'KEEPER\'S APRON', line: 'A scorched apron. The keepers fed the fire by hand, until a grate was put on it.' },
    { wave: 11, name: 'ASH FIGURINE', line: 'A child\'s toy soldier fired hard. The enemies are what the Hearth burned.' },
    { wave: 13, name: 'COLD IRON GRATE', line: 'A grate sized for a name, not a log. The Hearth burns names.' },
    { wave: 16, name: 'TORN LEDGER', line: 'A ledger of names, one page torn out clean. One name was spared.' },
    { wave: 21, name: 'LIVE EMBER', line: 'An ember that will not burn your palm. The fire can be carried out.' }
  ];

  // ---------------------------------------------------------------- state
  var kills = 0;
  var collected = [];
  var loopCount = 0;
  var runActive = false;
  var fridgeShown = false;
  var runEnding = null;
  var secrets = {};
  var SECRETS = {
    debug: { title: 'DEBUG MESSAGE', line: 'ROUND_STATE: IDLE // LOOP_INDEX 47 // WARN: resident count 0 (expected 1)' },
    toaster: { title: 'THE TOASTER REMEMBERS', line: 'Toaster: "You are the fourth to ask. The third one is on the shelf behind you."' },
    unplugged: { title: 'THE UNPLUGGED ROOM', line: 'Shelved appliances. Brass plaques. A card that says: Now serving. Blank.' },
    warranty: { title: 'THE WARRANTY CARDS', line: 'Model numbers run in sequence. The last one is the Hearth itself.' },
    door: { title: 'THE FRONT DOOR', line: 'You knock three times. The door opens inward.' },
    first: { title: 'THE FIRST CHAMPION', line: 'The house fights as a house. It yields only when you stop.' }
  };
  var curChapter = null;
  var lineIdx = 0;
  var typing = false;
  var typeTimer = null;
  var lineTimer = null;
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
    box.style.cssText = 'position:absolute;bottom:6%;left:50%;transform:translateX(-50%);width:min(720px,88vw);background:rgba(10,12,24,.78);border:1px solid rgba(255,255,255,.18);border-radius:14px;padding:14px 18px;color:#fff;pointer-events:none;backdrop-filter:blur(4px);';
    dlgEl = document.createElement('div');
    dlgEl.style.cssText = 'font-size:15px;line-height:1.5;min-height:42px;white-space:pre-wrap;';
    box.appendChild(dlgEl);
    hintEl = document.createElement('div');
    hintEl.style.cssText = 'font-size:11px;color:#aaa;margin-top:6px;text-align:right;';
    hintEl.textContent = 'Press Space to advance';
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
    window.addEventListener('keydown', function (e) {
      if (e.code !== 'Space') return;
      var t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      e.preventDefault();
      advance();
    });
    root.addEventListener('click', advance);
  }

  function showRoot(on) { if (root) root.style.display = on ? 'block' : 'none'; }
  function hideStory() {
    if (typeTimer) { clearInterval(typeTimer); typeTimer = null; }
    if (lineTimer) { clearInterval(lineTimer); lineTimer = null; }
    typing = false;
    curChapter = null;
    if (dlgEl) dlgEl.textContent = '';
    if (objEl) objEl.textContent = '';
    showRoot(false);
  }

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
    if (typeTimer) { clearInterval(typeTimer); typeTimer = null; }
    if (lineTimer) { clearInterval(lineTimer); lineTimer = null; }
    typing = false;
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

  function showLines(lines, act, title, delay) {
    if (!dlgEl) return;
    if (typeTimer) { clearInterval(typeTimer); typeTimer = null; }
    if (lineTimer) { clearInterval(lineTimer); lineTimer = null; }
    typing = false;
    curChapter = null;
    lineIdx = 0;
    dlgEl.textContent = '';
    if (objEl) objEl.textContent = '';
    if (titleEl && act) {
      actEl.textContent = act;
      titleEl.textContent = title || '';
      titleEl.style.opacity = '1';
    }
    var i = 0;
    lineTimer = setInterval(function () {
      if (i >= lines.length) { clearInterval(lineTimer); lineTimer = null; return; }
      dlgEl.textContent += (i ? '\n' : '') + lines[i];
      i++;
    }, delay || 1000);
  }
  function showEnding() { showLines(ENDING_LINES, 'ENDING', 'THE FAR-FIELD STATION', 900); }
  function showApplianceEnding() { showLines(APPLIANCE_ENDING, 'FINAL REVELATION', 'THE PRIZE', 1100); }

  // Choose the ending from run state. Some endings need specific triggers.
  function chooseEnding(wave, score) {
    if (kills === 0 && wave >= 16) {
      runEnding = 'no-kill';
      showLines(NO_KILL_ENDING, 'ANOMALY', 'NOTHING REQUIRED FINISHING', 1000);
      return;
    }
    if (wave >= 24) {
      if (collected.length >= ITEMS.length) {
        runEnding = 'break-room';
        showLines(BREAK_ROOM_ENDING, 'SECRET', 'THE BREAK ROOM', 1000);
      } else if (kills >= 150 || (score || 0) >= 120000) {
        runEnding = 'clocked-out';
        showLines(CLOCKED_OUT_ENDING, 'ENDING', 'CLOCKED OUT', 1000);
      } else {
        runEnding = 'shipped';
        showLines(SHIPPED_ENDING, 'ENDING', 'SHIPPED', 1000);
      }
      return;
    }
    if (wave >= 20) {
      // Act V finale: three final choices, reachable by how you played.
      if ((score || 0) >= 80000) {
        runEnding = 'model-zero';
        showLines(MODEL_ZERO_ENDING, 'SECRET', 'MODEL NUMBER ZERO', 1000);
      } else if (kills >= 100) {
        runEnding = 'unplug';
        showLines(UNPLUG_ENDING, 'ENDING', 'UNPLUG IT', 1000);
      } else if (kills < 20) {
        runEnding = 'walk-out';
        showLines(WALK_OUT_ENDING, 'ENDING', 'WALK OUT WITH THEM', 1000);
      } else {
        runEnding = 'seat';
        showLines(SEAT_ENDING, 'ENDING', 'TAKE THE SEAT', 1000);
      }
      return;
    }
    if (wave >= 16) {
      runEnding = 'pilot-light';
      showLines(PILOT_LIGHT_ENDING, 'ENDING', 'THE PILOT LIGHT', 1000);
      return;
    }
    if (wave >= 8) {
      runEnding = 'appliance';
      showApplianceEnding();
      return;
    }
    if ((score || 0) >= 20000) {
      runEnding = 'perpetual';
      showLines(PERPETUAL_ENDING, 'ENDING', 'PERPETUAL WARRANTY', 1000);
      return;
    }
    runEnding = 'base';
    showEnding();
  }

  function revealSecret(id) {
    if (secrets[id]) return;
    var s = SECRETS[id];
    if (!s || !isAdv()) return;
    secrets[id] = true;
    if (VA.bus && VA.bus.emit) VA.bus.emit('toast', s.title + ': ' + s.line, 0xffd23f);
  }
  function collectItem(idx) {
    var it = ITEMS[idx];
    if (!it || !isAdv()) return;
    if (collected.indexOf(idx) >= 0) return;
    collected.push(idx);
    if (VA.bus && VA.bus.emit) VA.bus.emit('toast', it.name + ': ' + it.line, 0x39e0d0);
  }
  function recordDefrost(kind) {
    try {
      var prev = localStorage.getItem('va_defrost_pattern') || '';
      var cnt = parseInt(localStorage.getItem('va_defrost_count') || '0', 10) || 0;
      cnt = (prev === kind) ? cnt + 1 : 1;
      localStorage.setItem('va_defrost_pattern', kind);
      localStorage.setItem('va_defrost_count', String(cnt));
    } catch (e) { /* ignore */ }
  }
  function checkDefrost() {
    try {
      var p = localStorage.getItem('va_defrost_pattern') || '';
      var c = parseInt(localStorage.getItem('va_defrost_count') || '0', 10) || 0;
      if (c >= 3 && p && !localStorage.getItem('va_defrost_shown_' + p)) {
        localStorage.setItem('va_defrost_shown_' + p, '1');
        var line = p === 'lost'
          ? 'You keep losing the same way. I keep a list. It is short, and you are on it.'
          : 'You keep leaving the same way. I keep a list. It is short, and you are on it.';
        if (VA.bus && VA.bus.emit) VA.bus.emit('toast', 'THE FREEZER: ' + line, 0x9fe6ff);
      }
    } catch (e) { /* ignore */ }
  }

  // ---------------------------------------------------------------- wiring
  function init() {
    buildDOM();
    if (VA.bus && VA.bus.on) {
      VA.bus.on('start', function () {
        if (!isAdv()) { showRoot(false); return; }
        curChapter = null; lineIdx = 0; completed = false;
        kills = 0; runEnding = null; secrets = {}; collected = [];
        runActive = true; fridgeShown = false; checkDefrost();
        try {
          loopCount = (parseInt(localStorage.getItem('va_loop_count') || '0', 10) || 0) + 1;
          localStorage.setItem('va_loop_count', String(loopCount));
        } catch (e) { loopCount = (loopCount || 0) + 1; }
        showRoot(true);
        if (objEl) objEl.textContent = 'OBJECTIVE: Survive.';
        if (dlgEl) dlgEl.textContent = 'Rook: "Welcome to the Hearth, rookies."';
      });
      VA.bus.on('wave', function (n) {
        if (!isAdv()) return;
        showRoot(true);
        startChapter(n);
        // Hidden discoveries tied to progress through the Hearth.
        if (n === 5) revealSecret('unplugged');
        if (n === 7) revealSecret('toaster');
        if (n === 10) revealSecret('warranty');
        if (n === 12) revealSecret('debug');
        if (n === 15) revealSecret('door');
        if (n === 19) revealSecret('first');
        for (var i = 0; i < ITEMS.length; i++) if (ITEMS[i].wave === n) collectItem(i);
        if (loopCount >= 2 && n === 1 && VA.bus.emit) {
          VA.bus.emit('toast', 'THE TALLY KETTLE: You have run this loop ' + loopCount + ' times. I am not complaining. I am just saying the number keeps going up.', 0xffd23f);
        }
        if (n === 3 && !fridgeShown) {
          fridgeShown = true;
          try {
            var note = (localStorage.getItem('va_fridge_note') || '').trim();
            if (note && VA.bus.emit) VA.bus.emit('toast', 'THE FRIDGE: ' + note, 0xbfe9ff);
          } catch (e) { /* ignore */ }
        }
      });
      VA.bus.on('killed', function (x, y, z, pts) {
        if (!isAdv()) return;
        kills++;
        // big kill toast
        if (pts && pts >= 1500 && VA.bus.emit) VA.bus.emit('toast', 'BIG KILL', 0xffd23f);
      });
      VA.bus.on('gameover', function (score, wave) {
        if (!isAdv()) return;
        if (runActive) { runActive = false; recordDefrost('lost'); }
        var w = wave || (VA.state && VA.state.wave) || 0;
        chooseEnding(w, score);
      });
      VA.bus.on('home', function () {
        if (runActive) { runActive = false; recordDefrost('fled'); }
        hideStory();
      });
    }
  }

  S.isAdventure = isAdv;
  S.startChapter = startChapter;
  S.showEnding = showEnding;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else setTimeout(init, 0);
})();
