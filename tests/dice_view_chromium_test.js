// Dice Chess en Chromium (v9.0.1): cada jugador ve su formación tal cual la armó, casilla por casilla, desde su lado; y el
// botón de girar el tablero no rompe nada (en la compra, en la partida, en este dispositivo, contra Stockfish y en línea).
// Uso: servidor local en 8787 (ver dice_server_test.js) y python3 -m http.server 8099; después
//   PLAYWRIGHT_PATH=... CHROMIUM_PATH=... node tests/dice_view_chromium_test.js http://127.0.0.1:8099 [http://127.0.0.1:8787]
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const BASE = (process.argv[2] || 'http://127.0.0.1:8099').replace(/\/+$/, ''), SRV = (process.argv[3] || 'http://127.0.0.1:8787').replace(/\/+$/, '');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok  : ' : 'FAIL: ') + m); if (!c) fails++; };
const F = (...p) => { const f = new Array(16).fill(null); for (let i = 0; i < p.length; i += 2) f[p[i]] = p[i + 1]; return f; };
// Lo que ve la pantalla: las casillas ordenadas por su posición real (con el giro aplicado), de arriba abajo y de izquierda a
// derecha; para cada una, la pieza que tiene (tipo y dueño). Devuelve las dos filas de abajo y las dos de arriba.
const view = p => p.evaluate(() => {
  const st = window.__polychess.state, sqs = [...document.querySelectorAll('#board .sq')].map((e, i) => { const r = e.getBoundingClientRect(); return { i, x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  sqs.sort((a, b) => Math.round(a.y - b.y) || a.x - b.x);
  const rows = []; for (let k = 0; k < 8; k++) rows.push(sqs.slice(k * 8, k * 8 + 8).sort((a, b) => a.x - b.x).map(s => st.board[s.i] ? st.board[s.i].t + st.board[s.i].p : '.'));
  return rows;
});
// formación vista desde abajo: fila 1 = abajo de todo (índices 0-7, de izquierda a derecha), fila 2 = la de arriba de esa
const seen = (rows, q, bottom) => { const r1 = bottom ? rows[7] : rows[0].slice().reverse(), r2 = bottom ? rows[6] : rows[1].slice().reverse();
  return r1.concat(r2).map(x => x !== '.' && x.endsWith(String(q)) ? x[0] : null); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const forceRoll = (p, vals) => p.evaluate(vals => { const P = window.__polychess, b = P.buy, lb = b.local.b, q = b.local.q; lb.roll[q] = vals.slice(); lb.shown[q] = 3; lb.next[q] = null;
  lb.until[q] = Date.now() + 40000; b.roll = vals.slice(); b.until = lb.until[q]; b.rollUntil = null; P.renderBuy(); }, vals); // dados fijos (en este dispositivo)
async function rollAll(p) { for (let i = 0; i < 3; i++) { await p.click('#btnRoll'); await p.waitForFunction(n => { const b = window.__polychess.buy; return b.roll.length === n && (b.anim === null || b.anim === undefined); }, i + 1, { timeout: 5000 }); } }
async function buyForm(p, form, online) { // arma la formación tocando la pantalla de compra
  if (online) await rollAll(p); else await forceRoll(p, [6, 6, 6]);
  const k = form.indexOf('K'); if (k !== 4) { await p.click('#buyBoard [data-j="4"]'); await p.click(`#buyBoard [data-j="${k}"]`); }
  for (let j = 0; j < 16; j++) { const t = form[j]; if (!t || t === 'K') continue;
    if (!(await p.evaluate(t => window.__polychess.buy.sel === t, t))) await p.click(`#buyPal [data-t="${t}"]`);
    await p.click(`#buyBoard [data-j="${j}"]`); }
  return p.evaluate(() => window.__polychess.buy.form.slice());
}
const turn180 = async p => { const a0 = await p.evaluate(() => document.getElementById('board').style.transform); await p.click('#btnView180'); await p.waitForTimeout(700); return a0 !== await p.evaluate(() => document.getElementById('board').style.transform); };
async function clickMove(p) { // una jugada legal tocando las casillas en pantalla (con el tablero girado o no)
  const mv = await p.evaluate(() => { const s = window.__polychess.state, ms = window.__polychess.E.allLegal(s, s.turn).filter(m => !m.promo); return ms[0] || null; });
  const n0 = await p.evaluate(() => window.__polychess.state.moveNo);
  await p.locator('#board .sq').nth(mv.fr * 8 + mv.fc).click(); await p.locator('#board .sq').nth(mv.tr * 8 + mv.tc).click();
  return p.waitForFunction(n => window.__polychess.state.moveNo > n, n0, { timeout: 5000 }).then(() => true, () => false);
}
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
  const page = async (prefs, url) => { const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.addInitScript(x => localStorage.setItem('polychess_prefs', JSON.stringify(x)), prefs); await p.goto(url); return p; };
  const XA = F(0, 'Q', 1, 'N', 6, 'K', 9, 'P', 14, 'B'), XB = F(2, 'K', 8, 'P', 12, 'P');
  // ---------- 1. En línea (servidor local) ----------
  {
    const PRE = { players: 2, c960: 'dice', opponent: 'human', board: '' };
    const P = await page(PRE, BASE + '/index.html?servidor=' + SRV), Q = await page(PRE, BASE + '/index.html?servidor=' + SRV);
    await P.click('#btnWizard'); await P.click('#btnWizOnline'); await P.fill('#nameInput', 'Pía'); await P.click('#btnCreate');
    await P.waitForFunction(() => /^[A-Z2-9]{5}$/.test(document.getElementById('lobbyCode').textContent));
    const code = await P.textContent('#lobbyCode');
    await Q.click('#btnOnline'); await Q.fill('#nameInput', 'Quique'); await Q.fill('#codeInput', code); await Q.click('#btnJoin');
    await Q.waitForSelector('.seatbtn[data-q="2"][data-a="claim"]');
    await P.click('.seatbtn[data-q="0"][data-a="claim"]'); await Q.waitForSelector('.seatbtn[data-q="2"][data-a="claim"]');
    await Q.click('.seatbtn[data-q="2"][data-a="claim"]'); await P.waitForFunction(() => !document.getElementById('btnLobbyStart').disabled);
    await P.click('#btnLobbyStart'); await P.waitForSelector('#buyOverlay:not(.hidden)'); await Q.waitForSelector('#buyOverlay:not(.hidden)');
    await P.evaluate(() => document.getElementById('btnView180').click()); // durante la compra no hay tablero que girar: no pasa nada
    // en línea los dados salen del servidor: formaciones que entran en la tirada más baja posible (4 puntos)
    const OA = F(0, 'P', 6, 'K', 9, 'P', 10, 'P'), OB = F(2, 'K', 8, 'P'); // entran en la tirada más baja (3 puntos)
    const fa = await buyForm(P, OA, true), fb = await buyForm(Q, OB, true);
    ok(same(fa, OA) && same(fb, OB), 'en línea: cada uno arma su formación tocando la pantalla');
    await Q.click('#btnBuyOk'); await P.click('#btnBuyOk');
    await P.waitForFunction(() => window.__polychess.state && !document.getElementById('game').classList.contains('hidden'));
    await Q.waitForFunction(() => window.__polychess.state && !document.getElementById('game').classList.contains('hidden'));
    await P.waitForTimeout(800);
    const seatP = await P.evaluate(() => window.__polychess.net.seats.findIndex(s => s && s.name === 'Pía')), seatQ = seatP === 0 ? 2 : 0;
    ok(seatP === 2, 'en línea: Pía gastó más (3 contra 1) y juega con negras');
    let vp = await view(P), vq = await view(Q);
    ok(same(seen(vp, seatP, true), OA), 'en línea: Pía (negras) ve su formación abajo, casilla por casilla, tal cual la armó');
    ok(same(seen(vq, seatQ, true), OB), 'en línea: Quique (blancas) ve la suya abajo, tal cual la armó');
    ok(same(seen(vq, seatP, false), OA) && same(seen(vp, seatQ, false), OB), 'en línea: y cada uno ve la del rival arriba, como la ve el rival desde su lado');
    ok(await turn180(P), 'en línea: girar el tablero en la partida cambia la vista');
    vp = await view(P);
    ok(same(seen(vp, seatP, false), OA) && same(seen(vp, seatQ, true), OB), 'en línea: girado, Pía ve las dos formaciones del otro lado, sin cambios');
    ok(await turn180(Q), 'en línea: Quique también gira su vista');
    ok(await clickMove(Q), 'en línea: con el tablero girado, Quique juega tocando las casillas');
    ok(await clickMove(P), 'en línea: Pía, también girada, responde');
    await turn180(P); await turn180(Q);
    vp = await view(P);
    const pcs = await P.evaluate(() => ({ dom: document.querySelectorAll('#board .sq .pc').length, st: window.__polychess.state.board.filter(Boolean).length, n: window.__polychess.state.moveNo }));
    ok(pcs.dom === pcs.st && pcs.st >= 4 && pcs.n === 2, `en línea: después de girar ida y vuelta, todo sigue igual (${pcs.st} piezas en pantalla y en la partida, ${pcs.n} jugadas)`);
    ok(!P.errs.length && !Q.errs.length, 'en línea: sin errores ' + JSON.stringify(P.errs.concat(Q.errs)));
    await P.close(); await Q.close();
  }
  // ---------- 2. Contra Stockfish ----------
  for (let attempt = 0; attempt < 1; attempt++) {
    const P = await page({ players: 2, c960: 'dice', opponent: 'bot', botLevel: 1 }, BASE + '/index.html');
    await P.click('#btnWizard'); await P.click('#btnStart'); await P.waitForSelector('#buyOverlay:not(.hidden)');
    await P.evaluate(() => document.getElementById('btnView180').click());
    const fa = await buyForm(P, XA); await P.click('#btnBuyOk');
    await P.waitForFunction(() => window.__polychess.state && window.__polychess.state.opts.dice); await P.waitForTimeout(800);
    const bot = await P.evaluate(() => window.__polychess.state.opts.bot.seat), me = bot === 0 ? 2 : 0;
    let v = await view(P);
    ok(same(seen(v, me, true), fa), `contra Stockfish: con ${me === 0 ? 'blancas' : 'negras'}, ves tu formación abajo tal cual la armaste`);
    ok(await turn180(P), 'contra Stockfish: girar el tablero cambia la vista');
    v = await view(P);
    ok(same(seen(v, me, false), fa), 'contra Stockfish: girado, tu formación queda arriba, sin cambios');
    if (me === 0 || (await P.waitForFunction(() => window.__polychess.state.moveNo >= 1, null, { timeout: 25000 }).then(() => true, () => false))) {
      ok(await clickMove(P), 'contra Stockfish: con el tablero girado, jugás tocando las casillas');
      ok(await P.waitForFunction(() => { const s = window.__polychess.state; return s.turn !== s.opts.bot.seat || s.over; }, null, { timeout: 25000 }).then(() => true, () => false), 'contra Stockfish: el motor responde');
    }
    ok(!P.errs.length, 'contra Stockfish: sin errores ' + JSON.stringify(P.errs));
    await P.close();
  }
  // ---------- 3. De a dos en este dispositivo ----------
  {
    const P = await page({ players: 2, c960: 'dice', opponent: 'human' }, BASE + '/index.html');
    await P.click('#btnWizard'); await P.click('#btnStart'); await P.click('#btnCurtain');
    const f1 = await buyForm(P, XA); await P.click('#btnBuyOk'); await P.click('#btnCurtain');
    const f2 = await buyForm(P, XB); await P.click('#btnBuyOk');
    await P.waitForFunction(() => window.__polychess.state && window.__polychess.state.opts.dice); await P.waitForTimeout(800);
    // Jugador 2 gastó menos: blancas, abajo; Jugador 1 (negras) juega desde el otro lado de la mesa
    let v = await view(P);
    ok(same(seen(v, 0, true), f2) && same(seen(v, 2, false), f1), 'en este dispositivo: cada formación se ve tal cual la armó su dueño, desde su lado del tablero');
    ok(await turn180(P), 'en este dispositivo: girar el tablero cambia la vista');
    v = await view(P);
    ok(same(seen(v, 2, true), f1) && same(seen(v, 0, false), f2), 'en este dispositivo: girado, negras ve la suya abajo tal cual la armó');
    ok(await clickMove(P), 'en este dispositivo: con el tablero girado se juega tocando las casillas (blancas)');
    ok(await turn180(P) && await clickMove(P), 'en este dispositivo: girado otra vez, juega negras');
    ok(!P.errs.length, 'en este dispositivo: sin errores ' + JSON.stringify(P.errs));
    await P.close();
  }
  await b.close();
  console.log(fails ? `\n${fails} FALLAS` : '\nTodo OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
