// Bytes que manda el servidor de salas por jugada (informe de optimización). Juega partidas al azar contra un servidor local
// con dos clases de dispositivo a la vez: uno que pide los mensajes por partes (v9.1) y uno que los recibe enteros (como
// antes). Uso: node tools/bench_net.js index.html [http://127.0.0.1:8787] [--json]
const fs = require('fs'), crypto = require('crypto');
const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
const BASE = (process.argv.find(a => a.startsWith('http')) || 'http://127.0.0.1:8787').replace(/\/+$/, ''), WS = BASE.replace(/^http/, 'ws');
const src = html.split('// ===================== ENGINE START =====================')[1].split('// ===================== ENGINE END =====================')[0];
const E = new Function(src + '; return Engine;')();
const sleep = ms => new Promise(r => setTimeout(r, ms));
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
async function game(opts, seats, plies) {
  const code = Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[crypto.randomInt(32)]).join(''), tag = crypto.randomBytes(4).toString('hex');
  const mk = (n, tail) => new Promise(res => { const ws = new WebSocket(`${WS}/ws/${code}`), c = { ws, tail, bytes: [], msgs: 0, token: ('bn' + n + tag).padEnd(20, 'x') };
    ws.onmessage = e => { if (e.data.includes('"type":"state"')) c.bytes.push(e.data.length); c.last = e.data; }; ws.onopen = () => res(c); });
  const cs = []; for (const [i, q] of seats.entries()) cs.push(await mk(i, i % 2 === 0));
  cs[0].ws.send(JSON.stringify({ type: 'create', token: cs[0].token, name: 'A', tail: true, opts }));
  await sleep(200);
  for (const c of cs.slice(1)) c.ws.send(JSON.stringify({ type: 'hello', token: c.token, name: 'B', tail: c.tail }));
  await sleep(200); seats.forEach((q, i) => cs[i].ws.send(JSON.stringify({ type: 'claim', seat: q }))); await sleep(300);
  cs[0].ws.send(JSON.stringify({ type: 'start' })); await sleep(400);
  let st = E.newGame(null, opts); const r = rng(77);
  for (let i = 0; i < plies && !E.isOver(st); i++) {
    const ms = E.allLegal(st, st.turn); if (!ms.length) break;
    const m = ms[Math.floor(r() * ms.length)], who = cs[seats.indexOf(st.turn)];
    who.ws.send(JSON.stringify({ type: 'move', mv: { fr: m.fr, fc: m.fc, tr: m.tr, tc: m.tc } }));
    st = E.applyMove(st, m, m.promo ? 'Q' : null); await sleep(seats.length === 2 ? 270 : 140);
  }
  await sleep(500); cs.forEach(c => c.ws.close());
  const tailC = cs.filter(c => c.tail), fullC = cs.filter(c => !c.tail), avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  const sum = cs2 => avg(cs2.map(c => c.bytes.reduce((x, y) => x + y, 0)));
  const lastN = cs2 => avg(cs2.map(c => avg(c.bytes.slice(-10))));
  return { plies: st.moveNo, tailTotalKB: sum(tailC) / 1024, fullTotalKB: sum(fullC) / 1024, tailLastB: lastN(tailC), fullLastB: lastN(fullC) };
}
(async () => {
  const res = { duo: await game({ layout: 'duo', rules: 'classic' }, [0, 2], 200), cross: await game({ layout: 'cross' }, [0, 1, 2, 3], 200) };
  if (process.argv.includes('--json')) console.log(JSON.stringify(res)); else console.log(JSON.stringify(res, null, 1));
  process.exit(0);
})();
