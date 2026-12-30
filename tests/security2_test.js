// Tirada 2 de seguridad (v8.9.3): ataques más intensos contra el cliente y el servidor propios. Uso:
//   (en server/) tres servidores locales:
//     npx wrangler dev --port 8789 --var IP_MAX:1000 --var GATE_PER_MIN:5 --var GATE_CREATES:3 --var ROOM_MSGS:60 --var ROOM_WRITES:15 --var CONN_MAX:40 --persist-to /tmp/wr3
//   JSDOM_PATH=... node tests/security2_test.js index.html [http://127.0.0.1:8789]
// Solo contra servidores locales: manda mensajes y conexiones en masa.
const fs = require('fs'), crypto = require('crypto');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const file = process.argv[2] || 'index.html', html = fs.readFileSync(file, 'utf8');
const BASE = (process.argv[3] || 'http://127.0.0.1:8789').replace(/\/+$/, ''), WS = BASE.replace(/^http/, 'ws');
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(BASE)) { console.log('Solo contra servidores locales.'); process.exit(1); }
const src = html.split('// ===================== ENGINE START =====================')[1].split('// ===================== ENGINE END =====================')[0];
const E = eval(src + ';Engine');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok  : ' : 'FAIL: ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(pred, ms = 5000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (pred()) return true; } catch (e) {} await sleep(15); } return false; }
const tag = crypto.randomBytes(6).toString('hex');
const code = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[crypto.randomInt(32)]).join('');
const tok = n => ('s2' + n + tag).padEnd(20, 'x');
const ipN = () => `10.${crypto.randomInt(250)}.${crypto.randomInt(250)}.${crypto.randomInt(250)}`;
function client(room, ip) {
  return new Promise(res => {
    const ws = new WebSocket(`${WS}/ws/${room}`, { headers: { 'CF-Connecting-IP': ip } });
    const c = { ws, msgs: [], closed: null, opened: false, last: null, send(m) { try { ws.send(typeof m === 'string' ? m : JSON.stringify(m)); } catch (e) {} },
      async wait(p, ms = 4000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const m = c.msgs.find(p); if (m) return m; await sleep(10); } return null; } };
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (er) { m = e.data; } c.msgs.push(m); c.last = m; };
    ws.onopen = () => { c.opened = true; res(c); }; ws.onclose = e => { c.closed = e.code; res(c); }; ws.onerror = () => {};
  });
}
// ---------- red falsa de PeerJS (para el anfitrión malicioso en la conexión directa) ----------
const bus = new Map();
class Em { constructor() { this.h = {}; } on(e, f) { (this.h[e] = this.h[e] || []).push(f); return this; } emit(e, ...a) { (this.h[e] || []).forEach(f => f(...a)); } }
class FConn extends Em { constructor(peer) { super(); this.peer = peer; this.open = false; this.other = null; }
  send(m) { if (!this.open) return; const o = this.other, d = JSON.parse(JSON.stringify(m)); setTimeout(() => o.open && o.emit('data', d), 2); } close() { this.open = false; } }
let anon = 0;
class FPeer extends Em { constructor(id) { super(); this.id = id || 'anon-' + (++anon); setTimeout(() => { bus.set(this.id, this); this.emit('open', this.id); }, 3); }
  connect(id) { const a = new FConn(id), b = new FConn(this.id); a.other = b; b.other = a;
    setTimeout(() => { const t = bus.get(id); if (!t) { this.emit('error', { type: 'peer-unavailable' }); return; } t.emit('connection', b); a.open = b.open = true; setTimeout(() => { b.emit('open'); a.emit('open'); }, 2); }, 3); return a; }
  reconnect() {} destroy() {} }
function win(url, before) {
  const errors = [];
  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url,
    beforeParse(w) { w.Peer = FPeer; w.addEventListener('error', e => errors.push(e.message)); if (before) before(w); } });
  const w = dom.window, d = w.document;
  return { w, d, errors, $: id => d.getElementById(id), click: el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })), pc: () => w.__polychess };
}
const evil = `<img src=x data-xss=1 onerror="window.__xss=1"><b data-xss=1>x</b>`;
const injected = P => P.d.querySelectorAll('[data-xss]').length > 0 || P.w.__xss === 1;

(async () => {
  // ---------- 1. Anfitrión malicioso en la conexión directa: manda nombres, registro, resultados y estados armados ----------
  {
    const host = new FPeer('polychess-sala-EVILX');
    const st = E.newGame([evil, evil, evil, evil], { variant: 'teams' });
    Object.assign(st, { out: [evil, evil, null, null], alive: [false, false, true, true], drawReason: evil, log: [evil, evil], logBy: [0, -1], logMv: [{ p: 0, s: evil, l: evil }],
      colors: ['<b>', 'azul', 'negro', 'rojo'], styles: ['"><img data-xss=1>', 'x', 'y', 'z'], stats: E.newGame().stats, fens: ['x"; quit'], winner: null });
    const lobby = { type: 'lobby', code: '<b data-xss=1>', seats: [{ token: 't', name: evil, style: '"><b data-xss=1>' }, { token: 'u', name: evil }, null, null], colors: ['blanco', 'azul', 'negro', 'rojo'],
      chat: [{ name: evil, text: evil, q: 99, scope: 'team' }, null, 5, { name: { a: 1 }, text: ['x'] }], variant: 'teams', layout: 'cross' };
    host.on('connection', c => c.on('data', m => {
      if (m.type !== 'hello') return;
      c.send(lobby);
      setTimeout(() => c.send({ ...lobby, type: 'state', state: st }), 30);
      setTimeout(() => c.send({ ...lobby, type: 'state', state: { ...st, board: 'no' } }), 90); // estado roto: se ignora
      setTimeout(() => c.send({ ...lobby, type: 'state', state: { ...st, board: st.board.map((x, i) => i === 0 ? { p: 9, t: '<b>' } : x) } }), 120);
      setTimeout(() => c.send({ ...lobby, type: 'state', state: { ...st, over: true, winTeam: 7, vis: '<b>' } }), 150);
      setTimeout(() => c.send({ type: 'mark', kind: 'a', key: '<b>', col: 'g' }), 170);
    }));
    await sleep(20);
    const G = win('http://localhost/?servidor=');
    G.click(G.$('btnOnline')); G.$('nameInput').value = 'Gus'; G.$('codeInput').value = 'EVILX'; G.click(G.$('btnJoin'));
    await until(() => G.pc().state, 3000); await sleep(400);
    ok(G.pc().state && G.pc().state.names[0].includes('<img'), 'conexión directa: el estado del anfitrión llega (los nombres con HTML quedan como texto)');
    ok(!injected(G), 'anfitrión malicioso: ningún dato suyo se convierte en elementos de la página (nombres, motivos, registro, chat, sala, estilos)');
    ok(G.errors.length === 0, 'anfitrión malicioso: la página no se rompe con estados armados o rotos ' + JSON.stringify(G.errors.slice(0, 3)));
    ok(G.pc().state.board.every(x => !x || (x.p >= 0 && x.p < 4)) && G.pc().state.colors[0] === 'blanco' && G.pc().state.styles[0] === 'clasico', 'anfitrión malicioso: piezas, colores y estilos raros se descartan o se reemplazan');
    ok(!G.pc().state.fens || G.pc().state.fens.every(f => !/quit/.test(f)), 'anfitrión malicioso: no puede mandarle órdenes al Stockfish propio por el análisis');
    G.w.close();
  }
  // ---------- 2. Almacenamiento envenenado (lo comparten las páginas del sitio) ----------
  {
    const bad = E.newGame([evil, evil, evil, evil], {}); bad.out = [evil, null, null, null]; bad.alive[0] = false; bad.colors = ['<x>', 'azul', 'negro', 'rojo'];
    for (const [prefs, save, label] of [['[1,2,3]', JSON.stringify({ state: bad, history: [bad, 'x'] }), 'preferencias que no son objeto y partida con HTML'],
      [JSON.stringify({ name: { a: 1 }, colors: ['<b>', 1, 2, 3], styles: 'x', board: '<b>' }), '{"state":{"board":"x"}}', 'preferencias con tipos raros y partida rota'],
      ['no es json', 'null', 'basura']]) {
      const P = win('http://localhost/', w => { w.localStorage.setItem('polychess_prefs', prefs); w.localStorage.setItem('polychess_v2', save); });
      await sleep(100);
      const cont = !P.$('btnContinue').classList.contains('hidden');
      if (cont) { P.click(P.$('btnContinue')); await sleep(100); }
      ok(!injected(P) && P.errors.length === 0 && !!P.pc(), `almacenamiento envenenado (${label}): la página arranca, sin errores ni HTML inyectado` + (P.errors.length ? ' ' + P.errors[0] : ''));
      P.w.close();
    }
  }
  // ---------- 3. Servidor: caracteres invisibles o que dan vuelta el texto en nombres y chat ----------
  {
    const room = code(), ip = ipN(), A = await client(room, ip);
    A.send({ type: 'create', token: tok('u'), name: 'An\u202Ea\u200B\u0007', names: ['B\u2066x', 'a', 'b', 'c'] });
    const lob = await A.wait(m => m.type === 'lobby');
    A.send({ type: 'claim', seat: 0 }); await A.wait(m => m.type === 'lobby' && m.seats[0]);
    A.send({ type: 'chat', text: 'hola\u202E\u200Dmundo\u0000', scope: 'all' });
    const ch = await A.wait(m => m.type === 'lobby' && m.chat && m.chat.length);
    const seatName = A.last.seats[0] && A.last.seats[0].name;
    ok(seatName === 'Ana' && ch && ch.chat[0].text === 'holamundo', `servidor: saca los caracteres invisibles y los que dan vuelta el texto (nombre "${seatName}", chat "${ch && ch.chat[0].text}")`);
    A.ws.close();
  }
  // ---------- 4. Límites por dirección IP en todo el servidor (Gate) ----------
  {
    const ip = ipN(), cs = [];
    for (let i = 0; i < 7; i++) cs.push(await client(code(), ip));
    const refused = cs.filter(c => !c.opened).length;
    ok(refused === 2, `servidor: con tope de 5 conexiones por minuto y dirección, de 7 se rechazan ${refused}`);
    const other = await client(code(), ipN());
    ok(other.opened, 'servidor: el tope de una dirección no afecta a otra');
    cs.concat(other).forEach(c => { try { c.ws.close(); } catch (e) {} });
    const ip2 = ipN(); let created = 0, denied = 0;
    for (let i = 0; i < 4; i++) {
      const c = await client(code(), ip2); c.send({ type: 'create', token: tok('cr' + i), name: 'C' });
      const m = await c.wait(x => x.type === 'lobby' || (x.type === 'error' && /salas/.test(x.msg)));
      if (m && m.type === 'lobby') created++; else if (m) denied++;
      c.ws.close();
    }
    ok(created === 3 && denied === 1, `servidor: con tope de 3 salas nuevas por día y dirección, se crean ${created} y se rechaza ${denied}`);
  }
  // ---------- 5. Topes de la conexión y de la sala ----------
  {
    const room = code(), A = await client(room, ipN());
    A.send({ type: 'create', token: tok('cm'), name: 'M' }); await A.wait(m => m.type === 'lobby');
    for (let i = 0; i < 45; i++) A.send('basura');
    ok(await until(() => A.closed === 4008), `servidor: una conexión se corta al pasar su tope de mensajes de por vida (código ${A.closed})`);
    // tope de mensajes de la sala: 60 por día (2 + 45 ya usados); otra conexión agota el resto
    const B = await client(room, ipN()); B.send({ type: 'hello', token: tok('cm2'), name: 'N' });
    for (let i = 0; i < 25; i++) B.send('basura'); // 39 contados de A (el primero crea la sala; el 41 corta) + 21 = 60 justo: se pasa con unos más
    ok(await until(() => B.closed === 4009) && B.msgs.some(m => m.type === 'error' && /límite de hoy/.test(m.msg)), `servidor: la sala deja de atender al pasar su tope diario de mensajes (código ${B.closed})`);
    const C = await client(room, ipN()); C.send({ type: 'hello', token: tok('cm3'), name: 'O' });
    ok(await until(() => C.closed === 4009), 'servidor: y sigue cerrada para conexiones nuevas ese día');
    // tope de escrituras: 15 por día; tomar y soltar un lugar escribe cada vez
    const room2 = code(), D = await client(room2, ipN());
    D.send({ type: 'create', token: tok('w'), name: 'W' }); await D.wait(m => m.type === 'lobby');
    for (let i = 0; i < 9; i++) { D.send({ type: 'claim', seat: 0 }); D.send({ type: 'release', seat: 0 }); await sleep(20); }
    ok(!!await D.wait(m => m.type === 'error' && /límite de hoy/.test(m.msg)), 'servidor: al pasar el tope diario de escrituras de la sala, avisa y deja de escribir');
    for (const c of [A, B, C, D]) { try { c.ws.close(); } catch (e) {} }
  }
  console.log(fails ? `\n${fails} FALLAS` : '\nTodo OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
