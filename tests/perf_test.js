// Pruebas de las optimizaciones de la v9.1: que no cambien nada de lo que se ve ni de lo que se juega.
// Uso: JSDOM_PATH=... node tests/perf_test.js index.html [http://127.0.0.1:8787]
const fs = require('fs'), util = require('util'), crypto = require('crypto');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
const SRV = (process.argv[3] || 'http://127.0.0.1:8787').replace(/\/+$/, ''), WS = SRV.replace(/^http/, 'ws');
const src = html.split('// ===================== ENGINE START =====================')[1].split('// ===================== ENGINE END =====================')[0];
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok  : ' : 'FAIL: ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (f()) return true; } catch (e) {} await sleep(20); } return false; };
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
// El motor con la copia nueva y con la de antes (JSON): las mismas partidas tienen que dar los mismos estados
const E = new Function(src + '; return Engine;')();
const EJ = new Function(src.replace(/copy(?:State)?\((prev|state)\)/g, 'JSON.parse(JSON.stringify($1))') + '; return Engine;')();
const MODES = [{ layout: 'duo', rules: 'classic' }, { layout: 'cross' }, { layout: 'cross', variant: 'teams', fog: true }, { layout: 'tri' }, { layout: 'circ4' },
  { layout: 'codo', variant: 'teams' }, { layout: 'dobles', variant: 'teams' }, { layout: 'cross', allowPass: true, c960: 'mixed' }, { layout: 'duo', rules: 'polychess', clock: { base: 60000, inc: 0 } }];
let same = true, plies = 0, where = '';
for (const [mi, o] of MODES.entries()) for (let g = 0; g < 4 && same; g++) {
  const r1 = rng(99 + g * 7 + mi), r2 = rng(99 + g * 7 + mi);
  let a = E.newGame(null, { ...o, rand: r1 }), b = EJ.newGame(null, { ...o, rand: r2 }); const kept = [];
  for (let i = 0; i < 250 && !E.isOver(a); i++) {
    const ms = E.allLegal(a, a.turn);
    if (!ms.length) { a = E.passTurn(a); b = EJ.passTurn(b); if (!a) break; continue; }
    const m = ms[Math.floor(r1() * ms.length)]; r2();
    a = E.applyMove(a, m, m.promo ? 'Q' : null); b = EJ.applyMove(b, m, m.promo ? 'Q' : null); plies++;
    if (i % 40 === 7) { a = E.resign(a, a.turn) || a; b = EJ.resign(b, b.turn) || b; }
    if (i % 25 === 3) kept.push([a, JSON.stringify(a)]); // los estados viejos no cambian aunque compartan el registro con los nuevos
    if (!util.isDeepStrictEqual(a, b) || !util.isDeepStrictEqual(E.fogView(a, 0), EJ.fogView(b, 0))) { same = false; where = `${JSON.stringify(o)} jugada ${i}`; break; }
  }
  if (kept.some(([x, j]) => JSON.stringify(x) !== j)) { same = false; where = `${JSON.stringify(o)}: un estado viejo cambió`; }
}
ok(same && plies > 1500, `copia rápida del estado: ${plies} jugadas en 9 modos dan exactamente los mismos estados que la copia de antes ${where}`);
const cp = x => E.applyMove ? null : null;
const weird = { a: [1, undefined, null, NaN, , 'x', { b: undefined, c: [undefined] }], d: undefined, e: Infinity, f: { g: -0 } };
const stx = E.newGame(null, { layout: 'duo' }); stx.extra = weird;
ok(util.isDeepStrictEqual(E.resign(stx, 0).extra, JSON.parse(JSON.stringify(weird))), 'la copia trata undefined, huecos, NaN e Infinity igual que JSON');

(async () => {
  // ---------- tablero: dibujar solo lo que cambia da lo mismo que dibujar todo ----------
  {
    const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/',
      beforeParse(w) { w.localStorage.setItem('polychess_prefs', JSON.stringify({ players: 4, variant: 'ffa', board: '' })); } });
    const w = dom.window, d = w.document; await sleep(50);
    d.getElementById('btnWizard').click(); d.getElementById('btnStart').click();
    const P = w.__polychess; let s = P.state, r = rng(5), okAll = true, okList = true;
    for (let i = 0; i < 150 && !E.isOver(s); i++) {
      const ms = E.allLegal(s, s.turn); if (!ms.length) break;
      const m = ms[Math.floor(r() * ms.length)]; s = E.applyMove(s, m, m.promo ? 'Q' : null); P.load(s);
      if (i % 10 === 9) {
        const cells = [...d.querySelectorAll('#board .sq')], G = E.geo(s);
        for (let rr = 0; rr < G.H; rr++) for (let cc = 0; cc < G.W; cc++) { if (!G.valid(rr, cc)) continue; const x = s.board[G.id(rr, cc)], el = cells[G.id(rr, cc)]; if (!!el.querySelector('.pc') !== !!x) okAll = false; }
        const before = cells.map(el => el.innerHTML); cells.forEach(el => { el._h = null; }); P.load(s); // dibujo completo, como antes
        if (cells.some((el, j) => el.innerHTML !== before[j])) okAll = false;
        const html1 = d.getElementById('log').innerHTML; d.getElementById('log')._rows = null; P.load(s); if (d.getElementById('log').innerHTML !== html1) okList = false;
      }
    }
    ok(okAll, 'tablero: tras 150 jugadas, cada casilla muestra las piezas de la partida y es idéntica a dibujarla entera');
    ok(okList, 'lista de jugadas: la que se arma por partes es idéntica a la armada entera');
    w.close();
  }
  // ---------- en línea: mensajes por partes, mismo estado que el servidor ----------
  let h = null; try { h = await (await fetch(SRV + '/health')).json(); } catch (e) {}
  if (!h) { console.log('(sin servidor local: se salta la parte en línea)'); }
  else {
    const tag = crypto.randomBytes(5).toString('hex'), code = Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[crypto.randomInt(32)]).join('');
    const mk = (name, tail) => new Promise(res => { const ws = new WebSocket(`${WS}/ws/${code}`), c = { ws, msgs: [], bytes: [], token: ('pf' + name + tag).padEnd(20, 'x'), send(m) { ws.send(JSON.stringify(m)); } };
      ws.onmessage = e => { c.bytes.push(e.data.length); c.msgs.push(JSON.parse(e.data)); }; ws.onopen = () => res(c); });
    const A = await mk('A'), B = await mk('B');
    A.send({ type: 'create', token: A.token, name: 'Ana', tail: true, opts: { layout: 'duo', rules: 'classic' } }); await sleep(200);
    B.send({ type: 'hello', token: B.token, name: 'Beto' }); await sleep(200); // Beto: cliente viejo, sin "tail"
    A.send({ type: 'claim', seat: 0 }); B.send({ type: 'claim', seat: 2 }); await sleep(200); A.send({ type: 'start' });
    await until(() => A.msgs.some(m => m.type === 'state'));
    const r = rng(11); let st = A.msgs.filter(m => m.type === 'state').pop().state, local = st;
    for (let i = 0; i < 60; i++) {
      const full = E.newGame(null, { layout: 'duo', rules: 'classic' }); // jugadas al azar sobre la copia que arma Ana con las partes
      const ms = E.allLegal(local, local.turn); if (!ms.length || E.isOver(local)) break;
      const m = ms[Math.floor(r() * ms.length)];
      const who = local.turn === 0 ? A : B, n0 = A.msgs.length;
      who.send({ type: 'move', mv: { fr: m.fr, fc: m.fc, tr: m.tr, tc: m.tc } });
      await until(() => A.msgs.length > n0);
      const last = A.msgs[A.msgs.length - 1];
      if (last.tail) { // igual que guestOnMsg: lo que no cambia se conserva, el tablero llega en texto y el registro por partes
        const mrg = { ...last.state }; for (const k of E.STATIC.concat(['stats'])) if (!(k in mrg) && k in local) mrg[k] = local[k];
        if (typeof mrg.bs === 'string') { mrg.board = E.unpackBoard(mrg.bs); delete mrg.bs; }
        for (const k of ['log', 'logBy', 'logMv', 'fens', 'sans', 'ucis']) if (last.state[k] || local[k]) mrg[k] = (local[k] || []).slice(0, last.tail[k] || 0).concat(last.state[k] || []); local = mrg; }
      else local = last.state;
      await sleep(270);
    }
    const lastB = B.msgs.filter(m => m.type === 'state').pop();
    ok(A.msgs.filter(m => m.type === 'state').slice(3).every(m => m.tail), 'en línea: a quien lo pide, el servidor le manda solo lo nuevo del registro');
    ok(B.msgs.filter(m => m.type === 'state').every(m => !m.tail), 'en línea: a un dispositivo con la versión anterior le sigue mandando todo (compatibilidad)');
    const strip = x => { const y = JSON.parse(JSON.stringify(x)); delete y.reps; delete y.stats; return y; }; // reps solo lo usa el servidor; stats llega al terminar
    ok(util.isDeepStrictEqual(strip(local), strip(lastB.state)), 'en línea: el estado rearmado con las partes es idéntico al entero (salvo lo que solo usa el servidor)');
    const ba = A.bytes.slice(-10).reduce((x, y) => x + y, 0) / 10, bb = B.bytes.slice(-10).reduce((x, y) => x + y, 0) / 10;
    ok(ba * 3 < bb, `en línea: mensajes por jugada al final de la partida: ${Math.round(ba)} B por partes contra ${Math.round(bb)} B enteros`);
    A.send({ type: 'resync' }); await sleep(300);
    ok(!A.msgs[A.msgs.length - 1].tail, 'en línea: si el dispositivo pide el estado entero, se lo manda entero');
    A.ws.close(); B.ws.close();
  }
  console.log(fails ? `\n${fails} FALLAS` : '\nTodo OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
