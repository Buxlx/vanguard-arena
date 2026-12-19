/*
 * Vanguard Arena browser benchmark.
 *
 * Run it inside the loaded game tab, for example:
 *   - paste this whole file into the browser console, or
 *   - Playwright: await page.addScriptTag({ path: 'scripts/bench.js' })
 *                 await page.evaluate(() => window.__vaBenchResult)
 *
 * It switches to third-person, clears enemies, waves and pickups so runs are
 * repeatable, then samples draw calls and FPS for idle, firing and moving
 * play. Set window.VA_BENCH_OPTS = { warmupMs, sampleMs, includeFiring }
 * before loading to change timing. The promise and JSON log hold the report.
 */
window.__vaBenchResult = (async function () {
  var opts = window.VA_BENCH_OPTS || {};
  var warmupMs = opts.warmupMs === undefined ? 2000 : opts.warmupMs;
  var sampleMs = opts.sampleMs === undefined ? 3000 : opts.sampleMs;
  var includeFiring = opts.includeFiring !== false;
  var includeEnemies = opts.includeEnemies !== false;
  var VA = window.VA;
  if (!VA || !VA.Player || !VA.Enemies || !VA.renderer) {
    throw new Error('Vanguard Arena is not ready');
  }

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function key(type, code) { window.dispatchEvent(new KeyboardEvent(type, { code: code })); }
  function stats(arr) {
    var a = arr.slice().sort(function (x, y) { return x - y; });
    var sum = 0;
    for (var i = 0; i < a.length; i++) sum += a[i];
    return {
      min: a[0], max: a[a.length - 1],
      median: a[Math.floor(a.length / 2)],
      avg: +(sum / a.length).toFixed(1)
    };
  }
  async function sample(ms, mode) {
    if (mode === 'move') key('keydown', 'KeyW');
    if (mode === 'fire') VA.input.fire = true;
    var calls = [], ts = [], t0 = performance.now();
    await new Promise(function (resolve) {
      function frame(t) {
        calls.push(VA.renderer.info.render.calls);
        ts.push(t);
        if (t - t0 >= ms) resolve(); else requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
    if (mode === 'move') key('keyup', 'KeyW');
    if (mode === 'fire') VA.input.fire = false;
    var seconds = (ts[ts.length - 1] - ts[0]) / 1000;
    return {
      frames: ts.length,
      seconds: +seconds.toFixed(2),
      fps: +((ts.length - 1) / seconds).toFixed(1),
      drawCalls: stats(calls)
    };
  }
  function pos() {
    return { x: +VA.Player.pos.x.toFixed(2), y: +VA.Player.pos.y.toFixed(2), z: +VA.Player.pos.z.toFixed(2) };
  }

  VA.settings.view = 'third';
  VA.Game.start();
  VA.Enemies.clear();
  VA.Enemies.stop();
  if (VA.Pickups && VA.Pickups.clear) VA.Pickups.clear();
  VA.input.moveX = 0; VA.input.moveY = 0; VA.input.fire = false;
  key('keyup', 'KeyW'); key('keyup', 'KeyA'); key('keyup', 'KeyS'); key('keyup', 'KeyD');
  await wait(warmupMs);

  var report = { view: 'third', warmupMs: warmupMs, sampleMs: sampleMs };
  var p0 = pos();
  report.idle = await sample(sampleMs, 'idle');
  report.idle.position = { start: p0, end: pos() };
  if (includeFiring) {
    report.firing = await sample(sampleMs, 'fire');
    report.firing.position = pos();
  }
  var p1 = pos();
  report.moving = await sample(sampleMs, 'move');
  var p2 = pos();
  report.moving.position = { start: p1, end: p2 };
  report.moving.moved = +Math.hypot(p2.x - p1.x, p2.z - p1.z).toFixed(2);
  if (includeEnemies && VA.Enemies.spawn) {
    // Fixed enemy mix for repeatable combat samples.
    VA.Game.start();
    VA.Enemies.clear(); VA.Enemies.stop();
    if (VA.Pickups && VA.Pickups.clear) VA.Pickups.clear();
    var mix = [
      ['bumbler', 4, 3], ['bumbler', -4, 3], ['bumbler', 6, 5], ['bumbler', -6, 5],
      ['gunner', 7, 1], ['gunner', -7, 1],
      ['zoomkin', 2, 0], ['zoomkin', -2, 0],
      ['lampwick', 0, 4], ['mortar', 9, 4], ['gauze', -9, 4], ['jelly', 0, 1]
    ];
    for (var mi = 0; mi < mix.length; mi++) {
      try { VA.Enemies.spawn(mix[mi][0], null, mix[mi][1], mix[mi][2]); } catch (err) { /* ignore */ }
    }
    await wait(1200);
    report.enemies = await sample(sampleMs, 'fire');
    report.enemies.count = VA.enemies.length;
  }
  console.log('[bench] ' + JSON.stringify(report));
  return report;
})();
