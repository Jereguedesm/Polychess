// Prueba del servidor de salas contra `wrangler dev` local.
// Uso: (en server/) npx wrangler dev --port 8787   y después   node tests/server_test.js [http://127.0.0.1:8787]
// Simula cuatro dispositivos con WebSockets reales y juega partidas completas a través del servidor.
const fs = require('fs');
const path = require('path');
const { engineModule, out } = require('../tools/build-engine.js');
const BASE = process.argv[2] || 'http://127.0.0.1:8787';
const WS = BASE.replace(/^http/, 'ws');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok  : ' : 'FAIL: ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Motor para elegir jugadas desde el cliente de prueba (el mismo que usa el servidor).
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const E = new Function(html.split('// ===================== ENGINE START =====================')[1]
  .split('// ===================== ENGINE END =====================')[0] + '; return Engine;')();

let sent = 0; // mensajes entrantes al servidor (los que cobra Cloudflare a razón de 20 por pedido)
function client(code, token, name) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`${WS}/ws/${code}`);
    const c = { ws, token, name, msgs: [], last: null, lastState: null, closed: false,
      send(m) { sent++; ws.send(JSON.stringify(m)); },
      async wait(pred, ms = 3000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const m = c.msgs.find(pred); if (m) return m; await sleep(10); } return null; },
      clear() { c.msgs = []; } };
    ws.onmessage = e => { const m = JSON.parse(e.data); c.msgs.push(m); c.last = m; if (m.type === 'state') c.lastState = m; };
    ws.onopen = () => resolve(c);
    ws.onerror = () => reject(new Error('ws'));
    ws.onclose = () => { c.closed = true; };
  });
}
const code = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

(async () => {
  ok(fs.readFileSync(out, 'utf8') === engineModule(), 'server/src/engine.js está al día con index.html (si falla: node tools/build-engine.js)');
  const h = await (await fetch(BASE + '/health')).json();
  ok(h.ok === true, 'el servidor responde /health');
  ok((await fetch(BASE + '/ws/AB')).status === 426, 'sin WebSocket responde 426');

  // Sala inexistente
  const x = await client(code(), 'tx', 'X'); x.send({ type: 'hello', token: 'tx', name: 'X' });
  ok(!!await x.wait(m => m.type === 'nosuch'), 'unirse a una sala que no existe avisa');
  x.ws.close();

  // ---------- Sala 2 contra 2 con niebla y 960 ----------
  const C1 = code();
  const A = await client(C1, 'tA', 'Ana');
  A.send({ type: 'create', token: 'tA', name: 'Ana', colors: ['blanco', 'azul', 'negro', 'rojo'], names: ['Blanco', 'Azul', 'Negro', 'Rojo'],
           opts: { variant: 'teams', teamRule: 'refuerzo', fog: true, c960: 'mixed', allowPass: true, passLimit: 2 } });
  const lob = await A.wait(m => m.type === 'lobby');
  ok(lob && lob.admin === true && lob.variant === 'teams' && lob.fog === true && lob.c960 === 'mixed' && lob.passLimit === 2, 'crear sala con opciones; quien la crea es administrador');
  const A2 = await client(C1, 'tZ', 'Otro'); A2.send({ type: 'create', token: 'tZ', name: 'Otro' });
  ok(!!await A2.wait(m => m.type === 'exists'), 'no se puede crear una sala con un código ocupado'); A2.ws.close();
  const B = await client(C1, 'tB', 'Beto'), C = await client(C1, 'tC', 'Caro'), D = await client(C1, 'tD', 'Dani');
  for (const P of [B, C, D]) P.send({ type: 'hello', token: P.token, name: P.name });
  await sleep(150);
  ok(B.last && B.last.type === 'lobby' && B.last.admin === false, 'los demás entran a la sala sin ser administradores');
  [A, B, C, D].forEach((P, q) => P.send({ type: 'claim', seat: q }));
  await sleep(150);
  B.send({ type: 'claim', seat: 0 }); B.send({ type: 'style', seat: 1, style: 'pixel' }); B.send({ type: 'style', seat: 2, style: 'pixel' });
  await sleep(150);
  ok(A.last.seats.map(s => s && s.name).join() === 'Ana,Beto,Caro,Dani' && A.last.seats[1].style === 'pixel' && A.last.seats[2].style === 'clasico', 'cada uno toma su lugar; no se pisa uno ocupado ni se cambia el estilo ajeno');
  ok(B.last.seats[1].token === 'tB' && !JSON.stringify(B.last.seats).includes('tA') && !JSON.stringify(B.last.seats).includes('tC'), 'cada dispositivo recibe solo su propio token (nadie puede suplantar a otro)');
  B.send({ type: 'start' }); await sleep(100);
  ok(A.last.type === 'lobby', 'solo el administrador puede empezar');
  A.send({ type: 'start' });
  const s0 = await D.wait(m => m.type === 'state');
  ok(s0 && s0.state.teams && s0.state.opts.c960 === 'mixed' && s0.state.opts.fog, 'la partida empieza para todos (2 contra 2, 960, niebla)');
  ok(s0.state.vis && s0.state.board.filter(Boolean).length < 64, 'con niebla cada uno recibe el tablero tapado');
  const A0 = A.lastState.state, B0 = B.lastState.state;
  ok(A0.fogTeam === 0 && B0.fogTeam === 1 && A0.vis !== B0.vis, 'cada equipo recibe su propia vista');
  ok(s0.state.styles[1] === 'pixel', 'el estilo elegido llega a la partida');
  // jugada fuera de turno y jugada inválida
  B.clear(); B.send({ type: 'move', mv: { fr: 7, fc: 1, tr: 7, tc: 3 } });
  ok(!!await B.wait(m => m.type === 'error' && m.msg.includes('turno')), 'jugar fuera de turno da error');
  A.clear(); A.send({ type: 'move', mv: { fr: 12, fc: 7, tr: 8, tc: 7 } });
  ok(!!await A.wait(m => m.type === 'error' && m.msg.includes('válida')), 'una jugada ilegal se rechaza');
  A.clear(); A.send({ type: 'move', mv: { fr: 12, fc: 7, tr: 10, tc: 7 } });
  const s1 = await C.wait(m => m.type === 'state' && m.state.moveNo === 1);
  ok(!!s1 && s1.state.turn === 1, 'una jugada válida llega a todos y pasa el turno');
  // chat
  A.send({ type: 'chat', text: 'vamos', scope: 'team' }); C.send({ type: 'chat', text: 'hola a todos', scope: 'all' });
  await sleep(150);
  const chatOf = P => (P.lastState.chat || []).map(m => m.text).join('|');
  ok(chatOf(D).includes('vamos') && !chatOf(B).includes('vamos') && !chatOf(C).includes('vamos'), 'chat de equipo: solo lo ve el compañero');
  ok([A, B, C, D].every(P => chatOf(P).includes('hola a todos')), 'chat general: lo ven todos');
  // reconexión: Beto se cae y vuelve con el mismo token
  B.ws.close(); await sleep(150);
  ok(A.lastState.seats[1].connected === false, 'si alguien se cae, los demás lo ven desconectado');
  const B2 = await client(C1, 'tB', 'Beto'); B2.send({ type: 'hello', token: 'tB', name: 'Beto' });
  const back = await B2.wait(m => m.type === 'state');
  ok(back && back.seats[1].connected && back.state.moveNo === 1, 'al volver con el mismo dispositivo recupera su lugar y la partida');
  const intruder = await client(C1, 'tI', 'Intruso'); intruder.send({ type: 'hello', token: 'tI', name: 'Intruso' });
  ok(!!await intruder.wait(m => m.type === 'full') && !intruder.msgs.some(m => m.type === 'state' && m.state && m.state.board.filter(Boolean).length > 40), 'un extraño no puede sumarse ni ver la partida completa');
  intruder.ws.close();
  for (const P of [A, B2, C, D]) P.ws.close();

  // ---------- Partidas completas sin niebla, jugadas por el servidor ----------
  async function fullGame(label, opts, seedStart) {
    const CC = code(); const before = sent;
    const P = [];
    for (let q = 0; q < 4; q++) P.push(await client(CC, 'g' + q + label, 'J' + q));
    P[0].send({ type: 'create', token: 'g0' + label, name: 'J0', opts });
    await P[0].wait(m => m.type === 'lobby');
    for (let q = 1; q < 4; q++) P[q].send({ type: 'hello', token: 'g' + q + label, name: 'J' + q });
    await sleep(100);
    P.forEach((c, q) => c.send({ type: 'claim', seat: q })); await sleep(100);
    P[0].send({ type: 'start' });
    await P[3].wait(m => m.type === 'state');
    let seed = seedStart; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let plies = 0, st = P[0].lastState.state;
    const sizeOk = st.board.length === (opts.layout === 'codo' ? 224 : 196);
    while (!E.isOver(st) && plies < 800) {
      const awaiting = st.awaitQueen !== null && st.awaitQueen !== undefined;
      const q = awaiting ? st.awaitQueen : st.turn;
      const n0 = st.moveNo, log0 = st.log.length;
      if (awaiting) { const [r, c] = E.queenSquares(st, q)[0]; P[q].send({ type: 'queen', r, c }); }
      else {
        const W = st.board.length === 224 ? 16 : 14;
        const ms = E.allLegal(st, q);
        const kc = ms.filter(m => m.cap && st.board[m.tr * W + m.tc] && st.board[m.tr * W + m.tc].t === 'K');
        const caps = ms.filter(m => m.cap);
        const mv = kc[0] || (caps.length && rnd() < .6 ? caps[Math.floor(rnd() * caps.length)] : ms[Math.floor(rnd() * ms.length)]);
        P[q].send({ type: 'move', mv: { fr: mv.fr, fc: mv.fc, tr: mv.tr, tc: mv.tc }, promo: 'Q' });
      }
      // esperar a que los cuatro reciban el mismo estado nuevo (evita leer un estado viejo de otra conexión)
      const sig = c => c.lastState.state.moveNo + ':' + c.lastState.state.log.length;
      const before0 = n0 + ':' + log0, t0 = Date.now();
      while (Date.now() - t0 < 3000) { const k = sig(P[q]); if (k !== before0 && P.every(c => sig(c) === k)) break; await sleep(2); }
      st = P[q].lastState.state; plies++;
      if (st.moveNo + ':' + st.log.length === before0) { console.log('ATASCO', JSON.stringify(P[q].msgs.slice(-2))); break; }
    }
    const winner = st.teams ? (st.winTeam !== null && st.winTeam !== undefined ? 'equipo ' + (st.winTeam + 1) : 'empate') : (st.winner !== null ? E.nm(st, st.winner) : 'nadie');
    ok(sizeOk && E.isOver(st), `${label}: partida completa a través del servidor (${plies} jugadas, ${winner})`);
    ok(P.every(c => JSON.stringify(c.lastState.state.board) === JSON.stringify(st.board)), `${label}: los cuatro dispositivos terminan con el mismo tablero`);
    const used = sent - before;
    ok(true, `${label}: ${used} mensajes entrantes, equivalen a ${Math.ceil(used / 20) + 4} pedidos facturables (20 mensajes = 1 pedido, más 4 conexiones)`);
    return P;
  }
  const P = await fullGame('960 todos contra todos', { variant: 'ffa', c960: 'same' }, 5);
  P[1].send({ type: 'again' }); await sleep(100);
  ok(E.isOver(P[1].lastState.state), 'solo el administrador inicia la revancha');
  P[0].send({ type: 'again' });
  const again = await P[2].wait(m => m.type === 'state' && m.state.moveNo === 0);
  ok(!!again, 'revancha: nueva partida para todos');
  for (const c of P) c.ws.close();
  const Q = await fullGame('codo a codo Refuerzo', { variant: 'teams', teamRule: 'refuerzo', layout: 'codo' }, 9);
  ok(Q[2].lastState.layout === 'codo' && Q[2].lastState.state.layout === 'codo', 'la sala de codo a codo informa el tablero');
  for (const c of Q) c.ws.close();
  const R = await fullGame('codo a codo Bughouse 960', { variant: 'teams', teamRule: 'bughouse', layout: 'codo', c960: 'mixed' }, 13);
  for (const c of R) c.ws.close();

  console.log(fails ? `\n${fails} FALLAS` : '\nTodo OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
