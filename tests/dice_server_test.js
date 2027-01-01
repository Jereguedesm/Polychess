// Dice Chess contra el servidor de salas (v9.0): fase de compra, niebla de la compra, colores por material y fin por tiempo.
// Uso: (en server/) npx wrangler dev --port 8787 --var IP_MAX:1000 --var GATE_PER_MIN:100000 --var GATE_PER_DAY:1000000 --var GATE_CREATES:100000
//      JSDOM_PATH=... node tests/dice_server_test.js index.html [http://127.0.0.1:8787]
// Tarda unos 50 s: espera una vez a que se acaben los 40 s de compra.
const fs = require('fs'), crypto = require('crypto');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
const BASE = (process.argv[3] || 'http://127.0.0.1:8787').replace(/\/+$/, ''), WS = BASE.replace(/^http/, 'ws');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok  : ' : 'FAIL: ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 5000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (f()) return true; } catch (e) {} await sleep(20); } return false; };
const tag = crypto.randomBytes(5).toString('hex');
const code = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[crypto.randomInt(32)]).join('');
const F = (...p) => { const f = new Array(16).fill(null); for (let i = 0; i < p.length; i += 2) f[p[i]] = p[i + 1]; return f; };
function client(room, name) {
  return new Promise(res => {
    const ws = new WebSocket(`${WS}/ws/${room}`), c = { ws, msgs: [], token: ('dc' + name + tag).padEnd(20, 'x'),
      send(m) { ws.send(JSON.stringify(m)); }, last(t) { return [...c.msgs].reverse().find(m => m.type === t); },
      async wait(p, ms = 5000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const m = [...c.msgs].reverse().find(p); if (m) return m; await sleep(15); } return null; } };
    ws.onmessage = e => c.msgs.push(JSON.parse(e.data)); ws.onopen = () => res(c); ws.onerror = () => {};
  });
}
(async () => {
  const h = await (await fetch(BASE + '/health')).json();
  ok(h.version === '9.1', 'servidor 9.1: ' + h.version);
  // ---------- protocolo ----------
  const room = code(), A = await client(room, 'A'), B = await client(room, 'B'), C = await client(room, 'C');
  A.send({ type: 'create', token: A.token, name: 'Ana', opts: { layout: 'duo', dice: true, rules: 'polychess', c960: 'same' } });
  await A.wait(m => m.type === 'lobby');
  B.send({ type: 'hello', token: B.token, name: 'Beto' }); C.send({ type: 'hello', token: C.token, name: 'Caro' });
  await B.wait(m => m.type === 'lobby');
  ok(A.last('lobby').dice === true && A.last('lobby').c960 === null, 'la sala queda como Dice Chess (sin 960)');
  A.send({ type: 'claim', seat: 0 }); B.send({ type: 'claim', seat: 2 });
  await A.wait(m => m.type === 'lobby' && m.seats[0] && m.seats[2]);
  A.send({ type: 'start' });
  const ba = await A.wait(m => m.type === 'buy'), bb = await B.wait(m => m.type === 'buy'), bc = await C.wait(m => m.type === 'buy');
  ok(ba && bb && bc, 'empieza la compra para todos');
  ok(ba.buy.seat === 0 && bb.buy.seat === 2 && ba.buy.roll.length === 0 && ba.buy.left === null && ba.buy.rollLeft > 8000 && ba.buy.rollLeft <= 10000, 'cada uno recibe su lugar, sin dados tirados y con 10 s para tirar');
  A.send({ type: 'buyRoll' });
  const r1 = await A.wait(m => m.type === 'buy' && m.buy.roll.length === 1);
  ok(r1 && r1.buy.roll[0] >= 1 && r1.buy.roll[0] <= 6 && r1.buy.rollLeft > 8000, 'tirar a mano: el servidor muestra un dado y da otros 10 s para el próximo');
  ok(!B.msgs.some(m => m.type === 'buy' && m.buy.roll && m.buy.roll.length), 'a Beto no le llega el dado de Ana');
  A.send({ type: 'buyRoll', all: true }); B.send({ type: 'buyRoll', all: true });
  const a3 = await A.wait(m => m.type === 'buy' && m.buy.roll.length === 3), b3 = await B.wait(m => m.type === 'buy' && m.buy.roll.length === 3);
  const okRoll = r => Array.isArray(r) && r.length === 3 && r.every(n => n >= 1 && n <= 6);
  ok(a3 && b3 && okRoll(a3.buy.roll) && okRoll(b3.buy.roll) && a3.buy.roll[0] === r1.buy.roll[0], 'con los tres dados tirados (3 tiradas de un dado)');
  ok(a3.buy.form.join() === F(4, 'K').join() && a3.buy.left > 38000 && a3.buy.left <= 40000 && a3.buy.rollLeft === null, 'formación inicial con el rey solo; los 40 s arrancan después de tirar');
  ok(bc.buy.seat === -1 && bc.buy.roll === null && bc.buy.form === null, 'quien mira no ve dados ni formaciones');
  A.send({ type: 'buyEnd', form: F(4, 'K') }); await sleep(300);
  ok(!A.last('state'), 'un "se acabó el tiempo" antes de hora no termina la compra');
  B.send({ type: 'buyForm', form: F(4, 'K', 0, 'Q', 1, 'Q', 2, 'Q') }); // 27 puntos: más de lo que puede salir
  A.send({ type: 'buyForm', form: F(4, 'K', 8, 'P', 9, 'P', 10, 'P') }); await sleep(200);
  A.send({ type: 'buyOk', form: F(4, 'K', 8, 'P') });
  const rv = await B.wait(m => m.type === 'buy' && m.buy.rivalOk);
  ok(rv && !rv.buy.ok, 'Beto ve que Ana ya está listo');
  ok(!JSON.stringify(B.msgs).includes('"P"'), 'ningún mensaje a Beto lleva la formación de Ana');
  A.send({ type: 'buyForm', form: F(4, 'K') }); // después del listo no se cambia
  B.send({ type: 'buyOk', form: F(3, 'K', 8, 'P', 15, 'P') });
  const sa = await A.wait(m => m.type === 'state'), sb = await B.wait(m => m.type === 'state');
  ok(sa && sb && sa.state.opts.dice, 'con los dos listos, empieza la partida');
  ok(sa.seats[0].token === A.token && sa.seats[2].name === 'Beto', 'Ana gastó menos (1 contra 2): juega con blancas');
  ok(sa.state.dice.spent.join() === '1,2', 'gastos: ' + JSON.stringify(sa.state.dice));
  const at = (st, sq) => st.board[(8 - +sq[1]) * 8 + sq.charCodeAt(0) - 97];
  ok(at(sa.state, 'a2').p === 0 && at(sa.state, 'e1').t === 'K' && !at(sa.state, 'b2') && !at(sa.state, 'c2'), 'blancas con la formación del listo (no la que mandó después)');
  ok(at(sa.state, 'e8').t === 'K' && at(sa.state, 'h7').p === 2 && at(sa.state, 'a7').p === 2, 'negras giradas media vuelta (rey d1→e8, peones a2→h7 y h2→a7)');
  B.send({ type: 'move', mv: { fr: 1, fc: 7, tr: 2, tc: 7 } });
  ok(!!(await B.wait(m => m.type === 'error' && /turno/.test(m.msg))), 'empieza blancas');
  // ---------- otra partida, que termina por tiempo ----------
  A.send({ type: 'resign' }); await A.wait(m => m.type === 'state' && m.state.over);
  A.send({ type: 'again' });
  const b2 = await B.wait(m => m.type === 'buy' && m.buy.form.join() === F(4, 'K').join() && m.buy.roll.length === 0 && m.buy.rollLeft > 8000, 8000);
  ok(!!b2, '"Jugar de nuevo" abre otra compra');
  A.send({ type: 'buyRoll', all: true }); B.send({ type: 'buyRoll', all: true });
  await A.wait(m => m.type === 'buy' && m.buy.roll.length === 3);
  const n0 = A.msgs.length;
  console.log('… espero los 40 s de la compra');
  await sleep(40500);
  A.send({ type: 'buyEnd', form: F(4, 'K', 9, 'P') });
  const s2 = await A.wait(m => m.type === 'state' && A.msgs.indexOf(m) >= n0, 6000);
  if (!s2) console.log('DEBUG', JSON.stringify(A.msgs.slice(n0 - 2).map(m => m.type === 'buy' ? { t: 'buy', b: m.buy } : { t: m.type, msg: m.msg }))); 
  ok(s2 && s2.state.opts.dice, 'a los 40 s empieza con lo que había (sin listo de nadie)');
  ok(s2 && s2.state.board.filter(x => x && x.p === (s2.seats[0].token === A.token ? 0 : 2)).length === 2, 'la formación que llega con el fin del tiempo cuenta si no había listo');
  ok(s2 && s2.state.board.filter(x => x && x.p === (s2.seats[0].token === A.token ? 2 : 0)).length > 1, 'quien no puso ninguna pieza recibe una formación al azar (Jere)');
  [A, B, C].forEach(c => c.ws.close());

  // ---------- la página contra el servidor ----------
  const win = (prefs) => {
    const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/?servidor=' + BASE,
      beforeParse(w) { w.localStorage.setItem('polychess_prefs', JSON.stringify(prefs)); } });
    const w = dom.window, d = w.document;
    return { w, d, $: id => d.getElementById(id), click: el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })), pc: () => w.__polychess, vis: id => !d.getElementById(id).classList.contains('hidden') };
  };
  const PRE = { players: 2, c960: 'dice', opponent: 'human', board: '' };
  const P = win(PRE), Q = win(PRE);
  await sleep(100);
  P.click(P.$('btnWizard')); await sleep(10); P.click(P.$('btnWizOnline')); P.$('nameInput').value = 'Pía'; P.click(P.$('btnCreate'));
  await until(() => P.vis('lobby') && /^[A-Z2-9]{5}$/.test(P.$('lobbyCode').textContent));
  Q.click(Q.$('btnOnline')); Q.$('nameInput').value = 'Quique'; Q.$('codeInput').value = P.$('lobbyCode').textContent; Q.click(Q.$('btnJoin'));
  await until(() => Q.vis('lobby'));
  P.click(P.d.querySelector('.seatbtn[data-q="0"][data-a="claim"]')); await until(() => Q.d.querySelector('.seatbtn[data-q="2"][data-a="claim"]'));
  Q.click(Q.d.querySelector('.seatbtn[data-q="2"][data-a="claim"]')); await until(() => !P.$('btnLobbyStart').disabled);
  P.click(P.$('btnLobbyStart'));
  ok(await until(() => P.vis('buyOverlay') && Q.vis('buyOverlay')), 'página: la compra se abre en los dos dispositivos');
  for (const X of [P, Q]) for (let i = 0; i < 3; i++) { X.click(X.$('btnRoll')); await until(() => X.pc().buy.roll.length === i + 1 && (X.pc().buy.anim === null || X.pc().buy.anim === undefined), 4000); }
  ok(P.pc().buy.roll.length === 3 && Q.pc().buy.roll.length === 3, 'página: cada uno tira sus tres dados con el botón');
  Q.click(Q.d.querySelector('#buyPal [data-t="P"]')); Q.click(Q.d.querySelector('#buyBoard [data-j="11"]')); await sleep(400);
  Q.click(Q.$('btnBuyOk'));
  ok(await until(() => P.$('buyRival').textContent.includes('listo')), 'página: se ve que el rival está listo');
  P.click(P.$('btnBuyOk'));
  ok(await until(() => P.vis('game') && Q.vis('game')), 'página: empieza la partida en los dos');
  const st = P.pc().state;
  ok(st && st.opts.dice && P.pc().net.seats[0].name === 'Pía' && st.board.filter(Boolean).length === 3, 'página: Pía (gastó 0) juega con blancas; el peón de Quique está en el tablero');
  P.w.close(); Q.w.close();
  console.log(fails ? `\n${fails} FALLAS` : '\nTodo OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
