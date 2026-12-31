// Dice Chess en Chromium de verdad (v9.0): la pantalla de compra entra sin scroll en teléfonos y PC, y la partida arranca.
// Uso: python3 -m http.server 8099 (en la raíz), después PLAYWRIGHT_PATH=... CHROMIUM_PATH=... node tests/dice_chromium_test.js http://127.0.0.1:8099
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const BASE = (process.argv[2] || 'http://127.0.0.1:8099').replace(/\/+$/, '');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok  : ' : 'FAIL: ') + m); if (!c) fails++; };
const SIZES = [[360, 640], [360, 740], [390, 844], [412, 915], [768, 1024], [1280, 720], [1366, 768], [1920, 1080]];
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
  for (const [w, h] of SIZES) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => localStorage.setItem('polychess_prefs', JSON.stringify({ players: 2, c960: 'dice', opponent: 'bot', botLevel: 1 })));
    await p.goto(BASE + '/index.html');
    await p.click('#btnWizard'); await p.click('#btnStart'); await p.waitForTimeout(150);
    // la compra más cargada: dados altos y las 16 casillas ocupadas
    await p.evaluate(() => { const b = window.__polychess.buy; b.roll[0][0] = b.roll[0][1] = b.roll[1][0] = b.roll[1][1] = 6; });
    await p.click('#buyBoard [data-j="4"]'); await p.click('#buyBoard [data-j="4"]'); // tocar el rey dos veces vuelve a dibujar con los dados nuevos
    for (const [t, j] of [['Q', 3], ['R', 0], ...[8, 9, 10, 11, 12, 13, 14].map(j => ['P', j])]) {
      await p.click(`#buyPal [data-t="${t}"]`).catch(() => {}); // si ya estaba elegida, la segunda vez la suelta: se vuelve a elegir
      if (!(await p.evaluate(t => window.__polychess.buy.sel === t, t))) await p.click(`#buyPal [data-t="${t}"]`);
      await p.click(`#buyBoard [data-j="${j}"]`);
    }
    const m = await p.evaluate(() => {
      const d = document.querySelector('#buyOverlay .dialog'), r = d.getBoundingClientRect(), bb = document.getElementById('buyBoard').getBoundingClientRect();
      const sq = document.querySelector('#buyBoard .sq').getBoundingClientRect();
      return { scroll: d.scrollHeight - d.clientHeight, out: Math.max(0, r.bottom - innerHeight, -r.top, r.right - innerWidth, -r.left), cell: sq.width,
               boardOut: Math.max(0, bb.right - r.right, r.left - bb.left), pieces: document.querySelectorAll('#buyBoard .pc').length, okBtn: document.getElementById('btnBuyOk').getBoundingClientRect().bottom <= innerHeight };
    });
    ok(m.scroll <= 1 && m.out <= 1 && m.boardOut <= 1 && m.okBtn, `${w}×${h}: la compra entra sin scroll (sobra ${m.scroll} px, fuera ${m.out} px), casillas de ${Math.round(m.cell)} px`);
    ok(m.pieces === 10 && m.cell >= 26, `${w}×${h}: 10 piezas puestas y casillas tocables`);
    await p.click('#btnBuyOk');
    ok(await p.waitForFunction(() => { const s = window.__polychess.state; return s && s.opts.dice && !document.getElementById('game').classList.contains('hidden'); }, null, { timeout: 5000 }).then(() => true, () => false), `${w}×${h}: empieza la partida`);
    if (w === 1280) {
      // el motor juega una jugada con una formación que Stockfish no admite tal cual (peones en la primera fila)
      const moved = await p.waitForFunction(() => { const s = window.__polychess.state; return s.moveNo >= 1 || s.opts.bot.seat !== 0; }, null, { timeout: 25000 }).then(() => true, () => false);
      ok(moved, 'con su lado a mover, el motor juega (o espera la jugada propia)');
    }
    ok(errs.length === 0, `${w}×${h}: sin errores ${JSON.stringify(errs)}`);
    await p.close();
  }
  // Contra Stockfish con peones propios en la primera fila: el motor no se cae y sigue jugando
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('polychess_prefs', JSON.stringify({ players: 2, c960: 'dice', opponent: 'bot', botLevel: 4 })));
  await p.goto(BASE + '/index.html');
  await p.click('#btnWizard'); await p.click('#btnStart'); await p.waitForTimeout(150);
  await p.evaluate(() => { const b = window.__polychess.buy; b.roll[0][0] = b.roll[0][1] = 6; b.roll[1][0] = b.roll[1][1] = 1; }); // 14 puntos
  await p.click('#buyBoard [data-j="4"]'); await p.click('#buyBoard [data-j="4"]');
  await p.click('#buyPal [data-t="P"]');
  for (const j of [0, 1, 2, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]) await p.click(`#buyBoard [data-j="${j}"]`);
  await p.click('#btnBuyOk');
  await p.waitForFunction(() => window.__polychess.state && window.__polychess.state.opts.dice, null, { timeout: 5000 });
  const sq = (r, c) => p.locator('#board .sq').nth(r * 8 + c);
  let plies = 0;
  for (let i = 0; i < 8; i++) {
    const st = await p.evaluate(() => { const s = window.__polychess.state; return { turn: s.turn, bot: s.opts.bot.seat, n: s.moveNo, over: s.over }; });
    if (st.over) break;
    if (st.turn === st.bot) { await p.waitForFunction(n => window.__polychess.state.moveNo > n || window.__polychess.state.over, st.n, { timeout: 25000 }).catch(() => {}); continue; }
    const mv = await p.evaluate(() => { const s = window.__polychess.state, E = window.__polychess.E, ms = E.allLegal(s, s.turn); return ms.length ? ms[Math.floor(Math.random() * ms.length)] : null; });
    if (!mv) break;
    await sq(mv.fr, mv.fc).click(); await sq(mv.tr, mv.tc).click(); // el tablero gira con CSS: el orden de las casillas no cambia
    await p.waitForTimeout(100); plies++;
  }
  const fin = await p.evaluate(() => ({ n: window.__polychess.state.moveNo, banner: document.getElementById('banner').classList.contains('hidden') ? '' : document.getElementById('banner').textContent }));
  ok(fin.n >= 4 && !/no se pudo|no acepta/i.test(fin.banner), `con 14 peones (en la primera fila incluso), Stockfish sigue jugando: ${fin.n} jugadas`);
  ok(errs.length === 0, 'sin errores ' + JSON.stringify(errs));
  await b.close();
  console.log(fails ? `\n${fails} FALLAS` : '\nTodo OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
