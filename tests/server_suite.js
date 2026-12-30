// Batería de pruebas del servidor de salas: cuatro "dispositivos" con WebSockets reales juegan partidas completas.
// La usan tests/server_test.js (Node, contra wrangler dev o el servidor desplegado) y prueba.html (en el navegador).
// runSuite({ BASE, E, ok, log }) -> { fails, latency }
(function (root) {
async function runSuite({ BASE, E, ok, log, lag = 0 }) {
  const WS = BASE.replace(/^http/, 'ws');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let fails = 0; const ok0 = ok; ok = (c, m) => { if (!c) fails++; ok0(c, m); };
  const lat = [];
  // Esperas por condición (nunca por tiempo fijo): con una conexión real, una jugada tarda ~200 ms en ir y volver.
  const until = async (pred, ms = 6000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (pred()) return true; } catch (e) {} await sleep(10); } return false; };
  // Para comprobar que algo NO pasó hace falta esperar un rato: tres veces la latencia simulada, mínimo 600 ms.
  const settle = () => sleep(Math.max(600, lag * 3));
let sent = 0; // mensajes entrantes al servidor (los que cobra Cloudflare a razón de 20 por pedido)
  function client(code, token, name) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(`${WS}/ws/${code}`);
      const c = { ws, token, name, msgs: [], last: null, lastState: null, closed: false,
        send(m) { sent++; const t = JSON.stringify(m); if (lag) setTimeout(() => { try { ws.send(t); } catch (e) {} }, lag / 2); else ws.send(t); },
        async wait(pred, ms = 6000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const m = c.msgs.find(pred); if (m) return m; await sleep(10); } return null; },
        clear() { c.msgs = []; } };
      const recv = m => { c.msgs.push(m); c.last = m; if (m.type === 'state') c.lastState = m; };
    ws.onmessage = e => { const m = JSON.parse(e.data); if (lag) setTimeout(() => recv(m), lag / 2); else recv(m); };
      ws.onopen = () => resolve(c);
      ws.onerror = () => reject(new Error('ws'));
      ws.onclose = () => { c.closed = true; };
    });
  }
  const code = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
  
  
  const tag = (Math.random().toString(36).slice(2, 10) + Date.now().toString(36)).padEnd(16, '0'); // tokens únicos por corrida
  const h = await (await fetch(BASE + '/health')).json();
  ok(h.ok === true, `el servidor responde /health (versión ${h.version || 'anterior a la 8.1'})`);
  ok(h.version === '8.9.2', 'el servidor desplegado tiene la última versión del código (8.9.2); si falla, Cloudflare no tomó el último cambio del repositorio');
  ok((await fetch(BASE + '/ws/AB')).status === 426, 'sin WebSocket responde 426');

  // Sala inexistente
  const x = await client(code(), 'tx'+tag, 'X'); x.send({ type: 'hello', token: 'tx'+tag, name: 'X' });
  ok(!!await x.wait(m => m.type === 'nosuch'), 'unirse a una sala que no existe avisa');
  x.ws.close();

  // ---------- Sala 2 contra 2 con niebla y 960 ----------
  const C1 = code();
  const A = await client(C1, 'tA'+tag, 'Ana');
  A.send({ type: 'create', token: 'tA'+tag, name: 'Ana', colors: ['blanco', 'azul', 'negro', 'rojo'], names: ['Blanco', 'Azul', 'Negro', 'Rojo'],
           opts: { variant: 'teams', teamRule: 'bughouse', fog: true, c960: 'mixed', allowPass: true, passLimit: 2 } });
  const lob = await A.wait(m => m.type === 'lobby');
  ok(lob && lob.admin === true && lob.variant === 'teams' && lob.fog === true && lob.c960 === 'mixed' && lob.passLimit === 2, 'crear sala con opciones; quien la crea es administrador');
  ok(lob.teamRule === 'subita', 'una sala pedida con el nombre viejo Bughouse queda en Muerte súbita');
  const A2 = await client(C1, 'tZ'+tag, 'Otro'); A2.send({ type: 'create', token: 'tZ'+tag, name: 'Otro' });
  ok(!!await A2.wait(m => m.type === 'exists'), 'no se puede crear una sala con un código ocupado'); A2.ws.close();
  const B = await client(C1, 'tB'+tag, 'Beto'), C = await client(C1, 'tC'+tag, 'Caro'), D = await client(C1, 'tD'+tag, 'Dani');
  for (const P of [B, C, D]) P.send({ type: 'hello', token: P.token, name: P.name });
  await until(() => [B, C, D].every(P => P.last && P.last.type === 'lobby'));
  ok(B.last && B.last.type === 'lobby' && B.last.admin === false, 'los demás entran a la sala sin ser administradores');
  [A, B, C, D].forEach((P, q) => P.send({ type: 'claim', seat: q }));
  await until(() => A.last.seats.every(Boolean));
  B.send({ type: 'claim', seat: 0 }); B.send({ type: 'style', seat: 2, style: 'pixel' }); B.send({ type: 'style', seat: 1, style: 'pixel' });
  await until(() => A.last.seats[1] && A.last.seats[1].style === 'pixel'); await settle();
  ok(A.last.seats.map(s => s && s.name).join() === 'Ana,Beto,Caro,Dani' && A.last.seats[1].style === 'pixel' && A.last.seats[2].style === 'clasico', 'cada uno toma su lugar; no se pisa uno ocupado ni se cambia el estilo ajeno');
  ok(B.last.seats[1].token === 'tB'+tag && !JSON.stringify(B.last.seats).includes('tA'+tag) && !JSON.stringify(B.last.seats).includes('tC'+tag), 'cada dispositivo recibe solo su propio token (nadie puede suplantar a otro)');
  B.send({ type: 'start' }); await settle();
  ok(A.last.type === 'lobby', 'solo el administrador puede empezar');
  A.send({ type: 'start' });
  const s0 = await D.wait(m => m.type === 'state');
  await until(() => [A, B, C, D].every(P => P.lastState));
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
  const chatOf = P => (P.lastState.chat || []).map(m => m.text).join('|');
  await until(() => chatOf(D).includes('vamos') && [A, B, C, D].every(P => chatOf(P).includes('hola a todos'))); await settle();
  ok(chatOf(D).includes('vamos') && !chatOf(B).includes('vamos') && !chatOf(C).includes('vamos'), 'chat de equipo: solo lo ve el compañero');
  ok([A, B, C, D].every(P => chatOf(P).includes('hola a todos')), 'chat general: lo ven todos');
  // reconexión: Beto se cae y vuelve con el mismo token
  B.ws.close(); await until(() => A.lastState.seats[1].connected === false);
  ok(A.lastState.seats[1].connected === false, 'si alguien se cae, los demás lo ven desconectado');
  const B2 = await client(C1, 'tB'+tag, 'Beto'); B2.send({ type: 'hello', token: 'tB'+tag, name: 'Beto' });
  const back = await B2.wait(m => m.type === 'state');
  ok(back && back.seats[1].connected && back.state.moveNo === 1, 'al volver con el mismo dispositivo recupera su lugar y la partida');
  const intruder = await client(C1, 'tI'+tag, 'Intruso'); intruder.send({ type: 'hello', token: 'tI'+tag, name: 'Intruso' });
  ok(!!await intruder.wait(m => m.type === 'full') && !intruder.msgs.some(m => m.type === 'state' && m.state && m.state.board.filter(Boolean).length > 40), 'un extraño no puede sumarse ni ver la partida completa');
  intruder.ws.close();
  for (const P of [A, B2, C, D]) P.ws.close();

  // ---------- Partidas completas sin niebla, jugadas por el servidor ----------
  async function fullGame(label, opts, seedStart) {
    const CC = code(); const before = sent;
    const P = [];
    for (let q = 0; q < 4; q++) P.push(await client(CC, 'g' + q + label + tag, 'J' + q));
    P[0].send({ type: 'create', token: 'g0' + label + tag, name: 'J0', opts });
    await P[0].wait(m => m.type === 'lobby');
    for (let q = 1; q < 4; q++) P[q].send({ type: 'hello', token: 'g' + q + label + tag, name: 'J' + q });
    await until(() => P.every(c => c.last && c.last.type === 'lobby'));
    const need = E.geo(opts.layout || 'cross').players;
    P.forEach((c, q) => c.send({ type: 'claim', seat: q })); await until(() => need.every(q => P[0].last.seats[q]));
    if (opts.layout === 'tri') { await settle(); ok(!P[0].last.seats[3], `${label}: de a 3 no se puede tomar un cuarto lugar`); }
    if (opts.layout === 'duo') { await settle(); ok(!P[0].last.seats[1] && !P[0].last.seats[3], `${label}: en 1 contra 1 solo se pueden tomar los lugares de abajo y arriba`); }
    P[0].send({ type: 'start' });
    await until(() => P.every(c => c.lastState));
    let seed = seedStart; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let plies = 0, st = P[0].lastState.state;
    const sizeOk = st.board.length === E.geo(opts.layout || 'cross').size;
    while (!E.isOver(st) && plies < 800) {
      const q = st.turn;
      const n0 = st.moveNo, log0 = st.log.length;
      {
        const W = E.geo(st).W;
        const ms = E.allLegal(st, q);
        const kc = ms.filter(m => m.cap && st.board[m.tr * W + m.tc] && st.board[m.tr * W + m.tc].t === 'K');
        const caps = ms.filter(m => m.cap);
        const mv = kc[0] || (caps.length && rnd() < .6 ? caps[Math.floor(rnd() * caps.length)] : ms[Math.floor(rnd() * ms.length)]);
        // cada dispositivo manda como mucho una jugada cada 260 ms: el servidor corta a quien pasa de 4 mensajes por segundo seguidos
        const wait = 260 - (Date.now() - (P[q].lastSend || 0)); if (wait > 0) await sleep(wait); P[q].lastSend = Date.now();
        P[q].send({ type: 'move', mv: { fr: mv.fr, fc: mv.fc, tr: mv.tr, tc: mv.tc }, promo: 'Q' });
      }
      // esperar a que los cuatro reciban el mismo estado nuevo (evita leer un estado viejo de otra conexión)
      const sig = c => c.lastState.state.moveNo + ':' + c.lastState.state.log.length;
      const before0 = n0 + ':' + log0, t0 = Date.now();
      while (Date.now() - t0 < 6000) { const k = sig(P[q]); if (k !== before0 && P.every(c => sig(c) === k)) break; await sleep(2); }
      lat.push(Date.now() - t0);
      st = P[q].lastState.state; plies++;
      if (st.moveNo + ':' + st.log.length === before0) { console.log('ATASCO', JSON.stringify(P[q].msgs.slice(-2))); break; }
    }
    const winner = st.drawReason ? 'tablas: ' + st.drawReason : st.teams ? (st.winTeam !== null && st.winTeam !== undefined ? 'equipo ' + (st.winTeam + 1) : 'empate') : (st.winner !== null ? E.nm(st, st.winner) : 'nadie');
    ok(sizeOk && E.isOver(st), `${label}: partida completa a través del servidor (${plies} jugadas, ${winner})`);
    ok(P.every(c => JSON.stringify(c.lastState.state.board) === JSON.stringify(st.board)), `${label}: los cuatro dispositivos terminan con el mismo tablero`);
    const used = sent - before;
    ok(true, `${label}: ${used} mensajes entrantes, equivalen a ${Math.ceil(used / 20) + 4} pedidos facturables (20 mensajes = 1 pedido, más 4 conexiones)`);
    return P;
  }
  const P = await fullGame('960 todos contra todos', { variant: 'ffa', c960: 'same' }, 5);
  P[1].send({ type: 'again' }); await settle();
  ok(E.isOver(P[1].lastState.state), 'solo el administrador inicia la revancha');
  P[0].send({ type: 'again' });
  const again = await P[2].wait(m => m.type === 'state' && m.state.moveNo === 0);
  ok(!!again, 'revancha: nueva partida para todos');
  for (const c of P) c.ws.close();
  const Q = await fullGame('codo a codo Normal', { variant: 'teams', teamRule: 'normal', layout: 'codo' }, 9);
  { const f = Q[0].lastState.state; ok(f.teamRule === 'normal' && (f.winTeam === null || [0, 1, 2, 3].filter(x => E.TEAM_OF[x] !== f.winTeam).every(x => !f.alive[x])),
      'codo a codo Normal: si gana un equipo, cayeron los dos rivales'); }
  ok(Q[2].lastState.layout === 'codo' && Q[2].lastState.state.layout === 'codo', 'la sala de codo a codo informa el tablero');
  for (const c of Q) c.ws.close();
  const R = await fullGame('codo a codo Muerte súbita 960', { variant: 'teams', teamRule: 'subita', layout: 'codo', c960: 'mixed' }, 13);
  { const f = R[0].lastState.state; ok(f.teamRule === 'subita' && (f.winTeam === null || f.alive.filter(x => !x).length === 1),
      'codo a codo Muerte súbita: la partida termina con el primer rey caído'); }
  for (const c of R) c.ws.close();
  // ---------- Dobles (v8.9): 2 contra 2 en 8×8 con piezas compartidas ----------
  const DN = await fullGame('Dobles Normal', { variant: 'teams', teamRule: 'normal', layout: 'dobles', c960: 'same', rules: 'classic' }, 23);
  { const f = DN[0].lastState.state; ok(f.layout === 'dobles' && f.shared && f.opts.rules === 'polychess' && !f.opts.c960 && DN[0].lastState.layout === 'dobles',
      'Dobles: la sala usa el 8×8 con piezas compartidas, solo Polychess y sin 960 aunque se pidan'); }
  for (const c of DN) c.ws.close();
  const DS = await fullGame('Dobles Muerte súbita', { variant: 'teams', teamRule: 'subita', layout: 'dobles' }, 29);
  { const f = DS[0].lastState.state; ok(f.winTeam === null || f.alive.filter(x => !x).length === 1, 'Dobles Muerte súbita: termina con el primer rey caído'); }
  for (const c of DS) c.ws.close();
  { // de quién es cada pieza y marcas compartidas con el compañero
    const CD = code(), P = [];
    for (let q = 0; q < 4; q++) P.push(await client(CD, 'dm' + q + tag, 'M' + q));
    P[0].send({ type: 'create', token: 'dm0' + tag, name: 'M0', colors: ['blanco', 'negro', 'blanco', 'negro'], names: ['Blanco', 'Negro', 'Blanco', 'Negro'], opts: { variant: 'teams', layout: 'dobles' } });
    await P[0].wait(m => m.type === 'lobby');
    for (let q = 1; q < 4; q++) P[q].send({ type: 'hello', token: 'dm' + q + tag, name: 'M' + q });
    await until(() => P.every(c => c.last && c.last.type === 'lobby'));
    P.forEach((c, q) => c.send({ type: 'claim', seat: q })); await until(() => [0, 1, 2, 3].every(q => P[0].last.seats[q]));
    P[0].send({ type: 'start' }); await until(() => P.every(c => c.lastState));
    ok(P[0].lastState.state.names.join() === 'Blanco 1,Negro 1,Blanco 2,Negro 2' && !P[0].lastState.state.board.some(x => x && x.t === 'Q'), 'Dobles en línea: nombres numerados y sin damas');
    P[0].clear();
    P[0].send({ type: 'move', mv: { fr: 1, fc: 4, tr: 3, tc: 4 }, promo: 'Q' }); // un peón negro en el turno de Blanco 1
    ok(!!await P[0].wait(m => m.type === 'error'), 'el servidor rechaza mover una pieza del rival en tu turno');
    await settle(); ok(P[1].lastState.state.moveNo === 0, 'y no la aplica');
    P[0].send({ type: 'move', mv: { fr: 6, fc: 4, tr: 4, tc: 4 }, promo: 'Q' }); await until(() => P[1].lastState.state.moveNo === 1);
    P[1].send({ type: 'move', mv: { fr: 1, fc: 4, tr: 3, tc: 4 }, promo: 'Q' }); await until(() => P[2].lastState.state.moveNo === 2);
    P[2].send({ type: 'move', mv: { fr: 7, fc: 4, tr: 6, tc: 4 }, promo: 'Q' }); // Blanco 2 intenta mover el rey de Blanco 1
    ok(!!await P[2].wait(m => m.type === 'error'), 'Dobles: el servidor rechaza que el compañero mueva tu rey');
    P[2].send({ type: 'move', mv: { fr: 7, fc: 6, tr: 5, tc: 5 }, promo: 'Q' }); await until(() => P[3].lastState.state.moveNo === 3);
    ok(P[3].lastState.state.board[5 * 8 + 5].p === 0 && P[3].lastState.state.turn === 3, 'Dobles: el compañero sí mueve las piezas del equipo');
    P.forEach(c => c.clear());
    P[0].send({ type: 'mark', kind: 'a', key: '52>36', col: 'g' });
    ok(!!await P[2].wait(m => m.type === 'mark' && m.key === '52>36' && m.kind === 'a' && m.from === 0), 'Dobles: la flecha de Blanco 1 le llega a su compañero');
    await settle(); ok(!P[1].msgs.some(m => m.type === 'mark') && !P[3].msgs.some(m => m.type === 'mark') && !P[0].msgs.some(m => m.type === 'mark'), 'Dobles: la flecha no le llega a la otra pareja');
    P[3].send({ type: 'chat', text: 'secreto', scope: 'team' });
    ok(!!await P[3].wait(m => m.type === 'error'), 'Dobles: sin chat de equipo');
    for (const c of P) c.ws.close();
  }
  const S = await fullGame('1 contra 1 con reglas clásicas', { variant: 'ffa', layout: 'duo', rules: 'classic' }, 17);
  ok(S[0].lastState.rules === 'classic' && S[0].lastState.state.opts.rules === 'classic', '1 contra 1: la sala informa las reglas clásicas');
  for (const c of S) c.ws.close();
  const T3 = await fullGame('de a 3 en el hexágono', { variant: 'ffa', layout: 'tri' }, 19);
  ok(T3[0].lastState.state.layout === 'tri' && T3[0].lastState.state.players.length === 3, 'de a 3: la sala usa el hexágono con tres jugadores');
  for (const c of T3) c.ws.close();
  for (const [n, sd] of [[2, 23], [3, 29], [4, 31]]) {
    const C = await fullGame(`circular de ${n}`, { variant: 'teams', layout: 'circ' + n, rules: 'classic' }, sd);
    const s1 = C[0].lastState.state;
    ok(s1.layout === 'circ' + n && s1.players.length === n && s1.variant === 'ffa' && s1.opts.rules === 'polychess', `circular de ${n}: la sala usa el tablero circular, todos contra todos y reglas de Polychess (aunque se pidan otras)`);
    for (const c of C) c.ws.close();
  }


  // ---------- Dos dispositivos con dos lugares cada uno (como la prueba de Jere del 28/12): solo mueve el dueño del turno ----------
  {
    const CD = code(), P1 = await client(CD, 'tP1'+tag, 'Creador'), P2 = await client(CD, 'tP2'+tag, 'Telefono');
    P1.send({ type: 'create', token: P1.token, name: P1.name, opts: { variant: 'teams', teamRule: 'normal', layout: 'codo' } });
    await P1.wait(m => m.type === 'lobby'); P2.send({ type: 'hello', token: P2.token, name: P2.name }); await P2.wait(m => m.type === 'lobby');
    P1.send({ type: 'claim', seat: 0 }); P1.send({ type: 'claim', seat: 1 }); P2.send({ type: 'claim', seat: 2 }); P2.send({ type: 'claim', seat: 3 });
    await until(() => P1.last && P1.last.seats && P1.last.seats.every(Boolean));
    P1.send({ type: 'start' });
    await until(() => P1.lastState && P2.lastState);
    let good = 0, rejected = 0, wrongAccepted = 0;
    for (let k = 0; k < 8; k++) {
      const st = P1.lastState.state, t = st.turn, owner = t < 2 ? P1 : P2, other = owner === P1 ? P2 : P1;
      const mv = E.allLegal(st, t).find(m => !m.cap && !m.castle && !m.promo);
      other.clear(); other.send({ type: 'move', mv: { fr: mv.fr, fc: mv.fc, tr: mv.tr, tc: mv.tc } });
      if (await other.wait(m => m.type === 'error' && m.msg.includes('turno'), 3000)) rejected++;
      if (P1.lastState.state.moveNo !== st.moveNo) wrongAccepted++;
      owner.send({ type: 'move', mv: { fr: mv.fr, fc: mv.fc, tr: mv.tr, tc: mv.tc } });
      if (await until(() => P1.lastState.state.moveNo === st.moveNo + 1 && P2.lastState.state.moveNo === st.moveNo + 1)) good++;
    }
    ok(good === 8 && rejected === 8 && wrongAccepted === 0, `dos dispositivos con dos lugares cada uno: cada uno mueve solo en sus turnos (${good}/8 jugadas del dueño, ${rejected}/8 intentos ajenos rechazados)`);
    ok(P1.lastState.seats.filter(x => x && x.token === P1.token).length === 2 && P2.lastState.seats.filter(x => x && x.token === P2.token).length === 2, 'cada dispositivo se reconoce dueño de sus dos lugares');
    P1.ws.close(); P2.ws.close();
  }
  // ---------- Pedir deshacer (v8.5): el rival acepta o rechaza; caduca a los 10 s; se cae con la próxima jugada ----------
  {
    const CD = code(), A = await client(CD, 'tUA'+tag, 'Ana'), B = await client(CD, 'tUB'+tag, 'Beto');
    A.send({ type: 'create', token: A.token, name: A.name, opts: { variant: 'ffa', layout: 'duo', rules: 'classic' } });
    await A.wait(m => m.type === 'lobby'); B.send({ type: 'hello', token: B.token, name: B.name }); await B.wait(m => m.type === 'lobby');
    A.send({ type: 'claim', seat: 0 }); B.send({ type: 'claim', seat: 2 });
    await until(() => A.last && A.last.seats && A.last.seats[0] && A.last.seats[2]);
    A.send({ type: 'start' }); await until(() => A.lastState && B.lastState);
    const init = JSON.stringify(A.lastState.state.board);
    const mv = (P, fr, fc, tr, tc) => P.send({ type: 'move', mv: { fr, fc, tr, tc } });
    const st = () => A.lastState.state, stB = () => B.lastState.state;
    B.clear(); B.send({ type: 'undoAsk' });
    ok(!!await B.wait(m => m.type === 'error' && /jugada/.test(m.msg)), 'deshacer: sin jugadas propias no se puede pedir');
    mv(A, 6, 4, 4, 4); await until(() => stB().moveNo === 1); mv(B, 1, 4, 3, 4); await until(() => st().moveNo === 2);
    A.send({ type: 'undoAsk' });
    ok(await until(() => stB().undoReq && stB().undoReq.by === 0 && B.lastState.undoLeft > 8000 && B.lastState.undoLeft <= 10000), `deshacer: el pedido le llega al rival con su cuenta regresiva (${B.lastState.undoLeft} ms)`);
    B.send({ type: 'undoAnswer', yes: false });
    ok(await until(() => !st().undoReq && st().moveNo === 2), 'deshacer: si el rival rechaza, no se deshace nada');
    A.send({ type: 'undoAsk' }); await until(() => stB().undoReq);
    B.send({ type: 'undoAnswer', yes: true });
    ok(await until(() => st().moveNo === 0 && st().turn === 0 && JSON.stringify(st().board) === init && !st().undoReq), 'deshacer: si acepta, vuelve a antes de la última jugada de quien lo pidió (también se deshace la respuesta)');
    mv(A, 6, 3, 4, 3); await until(() => stB().moveNo === 1);
    ok(stB().sans && stB().sans.join(' ') === 'd4', `deshacer: la partida sigue normal después (${stB().sans && stB().sans.join(' ')})`);
    mv(B, 1, 3, 3, 3); await until(() => st().moveNo === 2);
    A.send({ type: 'undoAsk' }); await until(() => stB().undoReq);
    mv(B, 0, 6, 2, 5); await until(() => B.lastState.state.moveNo === 2); // no es su turno: no pasa nada
    mv(A, 7, 6, 5, 5); await until(() => stB().moveNo === 3);
    ok(!stB().undoReq, 'deshacer: el pedido se cae con la próxima jugada');
    // Se espera a que el pedido de Beto (lugar 2) le llegue a Ana y se duerme lo que el servidor dice que le queda, más un margen.
    // Antes se esperaba cualquier pedido en el estado de Ana (podía ser el anterior, todavía sin borrar) y 10,3 s fijos: con una
    // conexión real, si el pedido tardaba en llegar al servidor más que la respuesta, la respuesta llegaba antes de los 10 s.
    B.send({ type: 'undoAsk' }); await until(() => st().undoReq && st().undoReq.by === 2 && A.lastState.undoLeft > 0);
    await sleep(A.lastState.undoLeft + 700);
    A.send({ type: 'undoAnswer', yes: true });
    ok(await until(() => !stB().undoReq && stB().moveNo === 3), 'deshacer: a los 10 s caduca y aceptarlo después no deshace nada');
    A.ws.close(); B.ws.close();
  }
  // ---------- Reloj (v8.7): el servidor descuenta con su hora, suma el incremento y declara la caída ----------
  {
    const CD = code(), A = await client(CD, 'tKA'+tag, 'Ana'), B = await client(CD, 'tKB'+tag, 'Beto');
    A.send({ type: 'create', token: A.token, name: A.name, opts: { variant: 'ffa', layout: 'duo', rules: 'classic', clock: { base: 15000, inc: 1000 } } });
    const lb = await A.wait(m => m.type === 'lobby'); B.send({ type: 'hello', token: B.token, name: B.name }); await B.wait(m => m.type === 'lobby');
    ok(lb && lb.clock && lb.clock.base === 15000 && lb.clock.inc === 1000, 'reloj: la sala guarda el ritmo (15 s + 1 s)');
    A.send({ type: 'claim', seat: 0 }); B.send({ type: 'claim', seat: 2 });
    await until(() => A.last && A.last.seats && A.last.seats[0] && A.last.seats[2]);
    A.send({ type: 'start' }); await until(() => A.lastState && B.lastState);
    const st = () => A.lastState.state, stB = () => B.lastState.state;
    const mv = (P, fr, fc, tr, tc) => P.send({ type: 'move', mv: { fr, fc, tr, tc } });
    ok(st().clock && st().clock.left[0] === 15000, 'reloj: la partida empieza con 15 s para cada uno');
    mv(A, 6, 4, 4, 4); await until(() => stB().moveNo === 1); await sleep(300);
    const tB = Date.now(); mv(B, 1, 4, 3, 4); await until(() => st().moveNo === 2); const rtt = Date.now() - tB; // ida al servidor y vuelta a Ana
    ok(st().clock.left[0] === 15000 && st().clock.left[2] === 15000, 'reloj: la primera jugada de cada uno no gasta tiempo');
    await sleep(1500); mv(A, 7, 6, 5, 5); await until(() => stB().moveNo === 3);
    const l0 = stB().clock.left[0];
    // El servidor cobra desde que empieza el turno hasta que le llega la jugada: los 1,5 s más la ida y vuelta de la red. La tolerancia
    // es la ida y vuelta medida en esta misma conexión (mínimo 400 ms) más 250 ms de margen.
    const tol = Math.max(400, rtt + 250);
    ok(l0 <= 15000 - 1500 + 1000 + 50 && l0 >= 15000 - 1500 + 1000 - tol, `reloj: el servidor descuenta lo usado y suma el incremento (${l0} ms, esperado ≈ 14500 − la red; ida y vuelta medida ${rtt} ms, tolerancia ${tol} ms)`);
    ok(B.lastState.clockAge >= 0 && B.lastState.clockAge < 1000, `reloj: cada estado dice hace cuánto empezó el turno (${B.lastState.clockAge} ms)`);
    A.send({ type: 'flag' }); await settle();
    ok(!stB().over && stB().winner === null, 'reloj: un aviso de caída antes de tiempo no hace nada');
    await sleep(15200); A.send({ type: 'flag' });
    ok(await until(() => st().winner === 0 && st().out[2] === 'tiempo'), 'reloj: cuando a Negras se le acaba el tiempo, el aviso de caída termina la partida');
    A.ws.close(); B.ws.close();
  }
  return { fails, latency: lat };
}
if (typeof module !== 'undefined' && module.exports) module.exports = { runSuite };
else root.runSuite = runSuite;
})(this);
