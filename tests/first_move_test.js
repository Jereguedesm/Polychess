// Regla de los 30 s (v9.1, Jere 1/1): en línea, quien no hace su primera jugada 30 s después de que le toca, pierde; después
// de la primera jugada de cada uno, la regla ya no cuenta. La hace cumplir el servidor (y quien creó la sala, sin servidor).
// Uso: servidor local en 8787 (ver dice_server_test.js); JSDOM_PATH=... node tests/first_move_test.js index.html [http://127.0.0.1:8787]
const fs = require('fs'), crypto = require('crypto');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
const BASE = (process.argv[3] || 'http://127.0.0.1:8787').replace(/\/+$/, ''), WS = BASE.replace(/^http/, 'ws');
const src = html.split('// ===================== ENGINE START =====================')[1].split('// ===================== ENGINE END =====================')[0];
const E = new Function(src + '; return Engine;')();
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok  : ' : 'FAIL: ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const tag = crypto.randomBytes(5).toString('hex');
const code = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[crypto.randomInt(32)]).join('');
function client(room, name) {
  return new Promise(res => { const ws = new WebSocket(`${WS}/ws/${room}`), c = { ws, msgs: [], token: ('fm' + name + tag).padEnd(20, 'x'), send(m) { ws.send(JSON.stringify(m)); },
    last(t) { return [...c.msgs].reverse().find(m => m.type === t); }, async wait(p, ms = 5000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const m = [...c.msgs].reverse().find(p); if (m) return m; await sleep(15); } return null; } };
    ws.onmessage = e => c.msgs.push(JSON.parse(e.data)); ws.onopen = () => res(c); });
}
async function room(opts, seats) {
  const r = code(), cs = []; for (const s of seats) cs.push(await client(r, 'p' + s));
  cs[0].send({ type: 'create', token: cs[0].token, name: 'P0', opts }); await cs[0].wait(m => m.type === 'lobby');
  for (const c of cs.slice(1)) c.send({ type: 'hello', token: c.token, name: 'P' });
  await sleep(150); seats.forEach((q, i) => cs[i].send({ type: 'claim', seat: q })); await sleep(250);
  cs[0].send({ type: 'start' }); await cs[0].wait(m => m.type === 'state');
  return cs;
}
(async () => {
  // A: blancas no juega; B: blancas juega y negras no; C: de a 4, el segundo no juega y la partida sigue; D: después de la primera jugada, esperar no hace perder
  const A = await room({ layout: 'duo', rules: 'classic' }, [0, 2]), B = await room({ layout: 'duo', rules: 'classic', clock: { base: 300000, inc: 0 } }, [0, 2]);
  const C = await room({ layout: 'cross' }, [0, 1, 2, 3]), D = await room({ layout: 'duo', rules: 'classic' }, [0, 2]);
  const mv = (c, st) => { const m = E.allLegal(st, st.turn)[0]; c.send({ type: 'move', mv: { fr: m.fr, fc: m.fc, tr: m.tr, tc: m.tc } }); };
  A[1].send({ type: 'idle' }); await sleep(300);
  ok(!E.isOver(A[0].last('state').state), 'antes de los 30 s, el aviso no hace nada');
  mv(B[0], B[0].last('state').state); mv(C[0], C[0].last('state').state); mv(D[0], D[0].last('state').state); await sleep(400);
  mv(D[1], D[1].last('state').state); await sleep(400);
  const dmid = D[0].last('state').state;
  ok(dmid.acted[0] && dmid.acted[2], 'D: los dos ya hicieron su primera jugada');
  console.log('… espero 30 s');
  await sleep(30600);
  A[1].send({ type: 'idle' }); B[0].send({ type: 'idle' }); C[2].send({ type: 'idle' }); D[1].send({ type: 'idle' });
  await sleep(600);
  const a = A[1].last('state').state, b = B[1].last('state').state, c = C[0].last('state').state, d = D[0].last('state').state;
  ok(E.isOver(a) && a.winner === 2 && a.out[0] === 'sin jugar en 30 s', 'A: blancas no hizo su primera jugada en 30 s y pierde (lo decide el servidor)');
  ok(E.isOver(b) && b.winner === 0 && b.out[2] === 'sin jugar en 30 s', 'B: con reloj, negras pierde igual aunque le quede tiempo en el reloj');
  ok(!E.isOver(c) && !c.alive[1] && c.out[1] === 'sin jugar en 30 s' && c.turn === 2, 'C: de a 4, cae el rey de quien no jugó y la partida sigue con el próximo');
  ok(!E.isOver(d) && d.alive.every((x, q) => !d.players.includes(q) || x), 'D: después de la primera jugada de cada uno, la regla ya no cuenta');
  ok(a.log.some(t => /sin jugar en 30 s/.test(t)), 'el registro lo dice');
  [A, B, C, D].flat().forEach(x => x.ws.close());
  // Sin servidor: quien creó la sala hace cumplir la regla
  {
    const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/?servidor=', beforeParse(w) { w.Peer = function () {}; } });
    const w = dom.window; await sleep(60);
    const P = w.__polychess; // se simula ser anfitrión de una partida ya empezada
    let st = E.newGame(null, { layout: 'duo', rules: 'classic' });
    w.eval('0'); P.net.seats = [{ token: 'x', name: 'A' }, null, { token: 'y', name: 'B' }, null];
    ok(typeof E.noShow === 'function' && E.noShow(st, 0).out[0] === 'sin jugar en 30 s' && E.noShow(E.applyMove(st, E.allLegal(st, 0)[0]), 0) === null, 'motor: la regla solo vale para quien todavía no jugó y tiene el turno');
    w.close();
  }
  console.log(fails ? `\n${fails} FALLAS` : '\nTodo OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
