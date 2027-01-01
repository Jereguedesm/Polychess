// Medición en Chromium (informe de optimización): carga de la página, dibujo del tablero por jugada y memoria tras una partida larga.
// Uso: python3 -m http.server 8099 (en la raíz), después PLAYWRIGHT_PATH=... CHROMIUM_PATH=... node tools/bench_chromium.js http://127.0.0.1:8099 [--json]
// Mediana de 5 corridas, CPU sin limitar (la misma máquina para antes y ahora) y también con la CPU 4 veces más lenta (teléfono).
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const BASE = (process.argv[2] || 'http://127.0.0.1:8099').replace(/\/+$/, ''), PAGE = process.argv.find(a => a.startsWith('--page='))?.slice(7) || 'index.html'; // --page=versiones/polychess_v9.0.1.html mide una versión vieja
const med = a => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
  const res = {};
  const root = path.join(__dirname, '..'), idx = fs.readFileSync(path.join(root, PAGE));
  res.htmlKB = idx.length / 1024; res.htmlGzKB = zlib.gzipSync(idx, { level: 9 }).length / 1024;
  for (const [tag, slow] of [['pc', 1], ['tel', 4]]) {
    const load = [], startCross = [], renderCross = [], renderDuo = [], moveCross = [], heap = [];
    for (let rep = 0; rep < 5; rep++) {
      const ctx = await b.newContext({ viewport: tag === 'pc' ? { width: 1366, height: 768 } : { width: 390, height: 844 } });
      const p = await ctx.newPage();
      const cdp = await ctx.newCDPSession(p);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
      await p.addInitScript(() => { if (!sessionStorage.getItem('b')) { sessionStorage.setItem('b', '1'); localStorage.setItem('polychess_prefs', JSON.stringify({ players: 4, variant: 'ffa', board: '' })); localStorage.removeItem('polychess_v2'); } });
      const t0 = Date.now();
      await p.goto(BASE + '/' + PAGE, { waitUntil: 'load' });
      await p.waitForFunction(() => window.__polychess && !document.getElementById('menu').classList.contains('hidden'));
      load.push(await p.evaluate(() => performance.now()));
      // empezar una partida de 4 y medir hasta el tablero dibujado
      const t = await p.evaluate(async () => { const t0 = performance.now(); document.getElementById('btnWizard').click(); document.getElementById('btnStart').click(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return performance.now() - t0; });
      startCross.push(t);
      // dibujo por jugada: jugadas al azar aplicadas con la función de la página (que dibuja todo)
      const r = await p.evaluate(async () => {
        const P = window.__polychess, E = P.E; let s = P.state, times = [], mt = [];
        let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < 160 && !E.isOver(s); i++) {
          const ms = E.allLegal(s, s.turn); if (!ms.length) break;
          const m = ms[Math.floor(rnd() * ms.length)];
          const t0 = performance.now(); s = E.applyMove(s, m, m.promo ? 'Q' : null); const t1 = performance.now();
          P.load(s); void document.body.offsetHeight; times.push(performance.now() - t1); mt.push(t1 - t0); // dibujo + diagramación (layout), que el navegador hace igual antes de pintar
        }
        await new Promise(r => requestAnimationFrame(r));
        if (window.gc) window.gc();
        const sorted = a => a.slice().sort((x, y) => x - y);
        return { render: sorted(times)[times.length >> 1], move: sorted(mt)[mt.length >> 1], heap: performance.memory ? performance.memory.usedJSHeapSize / 1048576 : null };
      });
      renderCross.push(r.render); moveCross.push(r.move); heap.push(r.heap);
      // 1 contra 1
      await p.evaluate(() => { localStorage.setItem('polychess_prefs', JSON.stringify({ players: 2, opponent: 'human', board: '' })); localStorage.removeItem('polychess_v2'); });
      await p.goto(BASE + '/' + PAGE, { waitUntil: 'load' });
      await p.waitForFunction(() => window.__polychess && !document.getElementById('menu').classList.contains('hidden'));
      await p.evaluate(() => { document.getElementById('btnWizard').click(); document.getElementById('btnStart').click(); });
      const d = await p.evaluate(async () => {
        const P = window.__polychess, E = P.E; let s = P.state;
        const times = []; let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < 120 && !E.isOver(s); i++) { const ms = E.allLegal(s, s.turn); if (!ms.length) break; const m = ms[Math.floor(rnd() * ms.length)]; s = E.applyMove(s, m, m.promo ? 'Q' : null); const t = performance.now(); P.load(s); void document.body.offsetHeight; times.push(performance.now() - t); }
        return times.sort((x, y) => x - y)[times.length >> 1];
      });
      renderDuo.push(d);
      await ctx.close();
    }
    res[tag] = { loadMs: med(load), startCrossMs: med(startCross), renderCrossMs: med(renderCross), renderDuoMs: med(renderDuo), moveCrossMs: med(moveCross), heapMB: med(heap) };
  }
  await b.close();
  if (process.argv.includes('--json')) console.log(JSON.stringify(res)); else console.log(JSON.stringify(res, null, 1));
})().catch(e => { console.error(e); process.exit(1); });
