// Pruebas del ajedrez de 3 en hexágono (motor). Uso: node tri_test.js <ruta al html>
const fs = require('fs');
const html = fs.readFileSync(process.argv[2], 'utf8');
const E = new Function(html.split('// ===================== ENGINE START =====================')[1].split('// ===================== ENGINE END =====================')[0] + '; return Engine;')();
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok  :', m); };
let sd = 21; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
const T = E.tri;
const cell = (p, i, f) => [4 * p + i, f];
const key = (r, c) => r * 8 + c;
const empty = (opts) => { const s = E.newGame(null, { layout: 'tri', ...(opts || {}) }); s.board = s.board.map(() => null); s.reps = {}; return s; };
const put = (s, [r, c], p, t, m = true) => { s.board[key(r, c)] = { p, t, m }; };
const targets = (s, [r, c]) => E.legalMoves(s, r, c).map(m => key(m.tr, m.tc));
const light = (r, c) => (r % 4 + c) % 2;

// Geometría
const s0 = E.newGame(['Blanco', 'Azul', 'Negro'], { layout: 'tri', rand: () => 0 });
ok(s0.board.length === 96 && s0.board.filter(Boolean).length === 48 && s0.players.join() === '0,1,2', 'tablero de 96 casillas, 48 piezas, 3 jugadores');
ok([0, 1, 2].every(p => s0.board.filter(x => x && x.p === p).length === 16) && !s0.alive[3], '16 piezas por jugador; el lugar 4 no juega');
ok([0, 1, 2].every(p => E.allLegal(s0, p).length === 20), 'cada jugador arranca con 20 jugadas (8 peones × 2 y 2 caballos × 2)');
// cada paso recto es reversible
let rev = 0, steps = 0;
for (let r = 0; r < 12; r++) for (let c = 0; c < 8; c++) for (const [di, df] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
  const st = T.step(r, c, di, df); if (!st) continue; steps++;
  const back = st[2] ? T.step(st[0], st[1], di, df) : T.step(st[0], st[1], -di, -df);
  if (back && back[0] === r && back[1] === c) rev++;
}
ok(rev === steps && steps === 96 * 4 - 3 * 8 - 3 * 2 * 4, `los ${steps} pasos rectos son reversibles (al cruzar el centro se invierte la dirección)`);
// colores: cada paso recto cambia de color
let col = true;
for (let r = 0; r < 12; r++) for (let c = 0; c < 8; c++) for (const [di, df] of [[1, 0], [0, 1]]) { const st = T.step(r, c, di, df); if (st && light(st[0], st[1]) === light(r, c)) col = false; }
ok(col, 'las casillas alternan de color en todo el hexágono, también al cruzar a la zona de otro jugador');
// el centro: 6 casillas alrededor de un punto; la diagonal se bifurca solo ahí
const ring = [cell(0, 3, 3), cell(0, 3, 4), cell(2, 3, 3), cell(2, 3, 4), cell(1, 3, 3), cell(1, 3, 4)];
let ringOk = true;
ring.forEach((a, k) => { const b = ring[(k + 1) % 6]; const ns = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([di, df]) => T.step(a[0], a[1], di, df)).filter(Boolean).map(x => key(x[0], x[1])); if (!ns.includes(key(b[0], b[1]))) ringOk = false; });
ok(ringOk, 'las 6 casillas del centro forman un anillo: cada una toca por un lado a la siguiente');
let branches = [];
for (let r = 0; r < 12; r++) for (let c = 0; c < 8; c++) for (const [di, df] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const n = T.next(r, c, di, df); if (n.length > 1) branches.push([r, c, n]); }
ok(branches.length === 6 && branches.every(([r, c]) => ring.some(x => x[0] === r && x[1] === c)), 'la diagonal se bifurca solo en las 6 casillas del centro, hacia el centro');
ok(branches.every(([r, c, n]) => n.every(([nr, nc]) => light(nr, nc) === light(r, c))), 'las dos ramas del centro son del mismo color (el alfil no cambia de color)');
ok(branches.every(([r, c, n]) => { const k = ring.findIndex(x => x[0] === r && x[1] === c); const ks = n.map(([nr, nc]) => ring.findIndex(x => x[0] === nr && x[1] === nc)).sort(); return ks.join() === [(k + 2) % 6, (k + 4) % 6].sort().join(); }), 'desde una casilla del centro, la diagonal sigue a las dos casillas del centro a dos lugares (no a la de enfrente)');

// Movimientos por pieza en el tablero vacío
let rook14 = true, sym = true, bishopColor = true;
const reach = (t, pos) => { const s = empty(); put(s, pos, 0, t); put(s, cell(0, 0, 0)[0] === pos[0] && pos[1] === 0 ? cell(1, 0, 0) : cell(0, 0, 0), 0, 'K'); return targets(s, pos); };
for (let r = 0; r < 12; r++) for (let c = 0; c < 8; c++) {
  const s = empty(); put(s, [r, c], 0, 'R');
  const t = targets(s, [r, c]), onRing = r % 4 === 3 && (c === 3 || c === 4), onLine = r % 4 === 3 || c === 3 || c === 4;
  if (t.length !== (onRing ? 22 : onLine ? 18 : 14)) rook14 = false;
  for (const tp of ['R', 'B', 'N', 'K', 'Q']) {
    const a = empty(); put(a, [r, c], 0, tp);
    for (const k of targets(a, [r, c])) { const b = empty(); put(b, [Math.floor(k / 8), k % 8], 0, tp); if (!targets(b, [Math.floor(k / 8), k % 8]).includes(key(r, c))) sym = false; if (tp === 'B' && light(Math.floor(k / 8), k % 8) !== light(r, c)) bishopColor = false; }
  }
}
ok(rook14, 'torre en el tablero vacío: 14 casillas lejos del centro, 18 si una de sus líneas pasa por el centro, 22 en las 6 casillas del centro');
ok(sym, 'torre, alfil, dama, caballo y rey: si A llega a B, B llega a A');
ok(bishopColor, 'el alfil nunca cambia de color, ni pasando por el centro');
// torre: columna = carril de 8 que cruza a la zona del vecino; fila = 8 casillas en la zona propia
{ const s = empty(); put(s, cell(0, 0, 2), 0, 'R'); const t = targets(s, cell(0, 0, 2));
  ok([1, 2, 3].every(i => t.includes(key(...cell(0, i, 2)))) && [0, 1, 2, 3].every(i => t.includes(key(...cell(1, i, 5)))), 'torre en la columna c de Blanco: sube por su zona y sigue por la columna f de la zona de la izquierda hasta su fondo');
  ok([0, 1, 3, 4, 5, 6, 7].every(f => t.includes(key(...cell(0, 0, f)))), 'torre: su fila recorre las 8 casillas de la zona propia'); }
// rey en el centro
{ const s = empty(); put(s, cell(0, 3, 3), 0, 'K'); const t = targets(s, cell(0, 3, 3));
  ok(t.length === 9 && ring.filter((_, k) => k !== 0 && k !== 3).every(x => t.includes(key(...x))) && !t.includes(key(...ring[3])), `rey en una casilla del centro: 9 casillas, llega a 4 del anillo (no a la de enfrente)`); }
// caballo: lejos del centro 8 saltos como siempre; cerca del centro, la suma de los caminos
{ const s = empty(); put(s, cell(0, 2, 2), 0, 'N'); ok(targets(s, cell(0, 2, 2)).length === 8, 'caballo lejos de los bordes y del centro: 8 saltos'); }
{ const s = empty(); put(s, cell(0, 3, 3), 0, 'N'); ok(targets(s, cell(0, 3, 3)).length === 10, 'caballo en una casilla del centro: 10 saltos (los dos caminos llegan a casillas distintas)'); }
{ let mx = 0; for (const pos of ring.concat([cell(0, 2, 3), cell(0, 3, 2), cell(0, 2, 2)])) { const s = empty(); put(s, pos, 0, 'N'); mx = Math.max(mx, targets(s, pos).length); }
  ok(mx >= 8 && mx <= 12, `caballo cerca del centro: hasta ${mx} saltos (dos pasos rectos y uno de costado, en cualquier orden)`);
  let colorFlip = true; for (let r = 0; r < 12; r++) for (let c = 0; c < 8; c++) { const s = empty(); put(s, [r, c], 0, 'N'); for (const k of targets(s, [r, c])) if (light(Math.floor(k / 8), k % 8) === light(r, c)) colorFlip = false; }
  ok(colorFlip, 'el caballo siempre cambia de color'); }

// Peones: carril recto, mitad corona a la izquierda y mitad a la derecha
for (const [f, to, lbl] of [[1, 1, 'izquierda'], [6, 2, 'derecha']]) {
  let s = empty({}); s.turn = 0;
  put(s, cell(0, 0, 4), 0, 'K'); put(s, cell(1, 0, 4), 1, 'K'); put(s, cell(2, 0, 3), 2, 'K');
  put(s, cell(0, 1, f), 0, 'P', false);
  let pos = cell(0, 1, f), n = 0;
  while (true) {
    const ms = E.legalMoves(s, pos[0], pos[1]).filter(m => !m.cap); if (!ms.length) break;
    const mv = ms.find(m => m.dbl) || ms[0]; s = E.applyMove(s, mv, 'Q'); n++; pos = [mv.tr, mv.tc];
    if (mv.promo) break;
    s.turn = 0;
  }
  ok(Math.floor(pos[0] / 4) === to && pos[0] % 4 === 0 && pos[1] === 7 - f && s.board[key(...pos)].t === 'Q', `peón de la columna ${'abcdefgh'[f]}: avanza derecho y corona en el fondo del jugador de la ${lbl} (${n} jugadas)`);
}
// captura al paso por un peón rival que viene por el carril de enfrente
{ let s = empty(); put(s, cell(0, 0, 4), 0, 'K'); put(s, cell(1, 0, 4), 1, 'K'); put(s, cell(2, 0, 3), 2, 'K');
  put(s, cell(1, 1, 5), 1, 'P', false); put(s, cell(0, 3, 3), 0, 'P'); s.turn = 1;
  s = E.applyMove(s, E.legalMoves(s, ...cell(1, 1, 5)).find(m => m.dbl)); s.turn = 0;
  // el peón de Blanco en (0,3,3) mira hacia el centro; el de Azul pasó por (1,2,5) → Blanco tiene que estar adyacente en diagonal
  const epm = E.legalMoves(s, ...cell(0, 3, 3)).find(m => m.ep);
  ok(!epm || (epm.tr === cell(1, 2, 5)[0] && epm.tc === 5), 'captura al paso solo sobre la casilla que saltó el peón'); }
{ let s = empty(); put(s, cell(0, 0, 4), 0, 'K'); put(s, cell(1, 0, 4), 1, 'K'); put(s, cell(2, 0, 3), 2, 'K');
  put(s, cell(1, 1, 3), 1, 'P', false); put(s, cell(1, 3, 2), 0, 'P'); s.turn = 1; // peón blanco ya en la zona de Azul, mirando a su fondo
  s = E.applyMove(s, E.legalMoves(s, ...cell(1, 1, 3)).find(m => m.dbl)); s.turn = 0;
  const epm = E.legalMoves(s, ...cell(1, 3, 2)).find(m => m.ep);
  ok(epm && epm.tr === cell(1, 2, 3)[0] && epm.tc === 3, 'captura al paso de un peón que avanzó dos lugares, por un peón rival que viene de frente');
  const s2 = E.applyMove(s, epm); ok(!s2.board[key(...cell(1, 3, 3))], 'el peón capturado al paso sale del tablero'); }

// Enroque de un jugador de arriba
{ let s = E.newGame(null, { layout: 'tri', rand: () => 0.5 });
  for (const f of [5, 6]) s.board[key(...cell(1, 0, f))] = null;
  s.turn = 1; const cs = E.legalMoves(s, ...cell(1, 0, 4)).find(m => m.castle);
  ok(cs && cs.kto[0] === 4 && cs.kto[1] === 6, 'enroque corto del jugador de arriba a la izquierda');
  const a = E.applyMove(s, cs); ok(a.board[key(...cell(1, 0, 6))].t === 'K' && a.board[key(...cell(1, 0, 5))].t === 'R', 'rey en g y torre en f de su fila'); }

// Registro de jugadas: pieza, origen y destino con la inicial de la zona
{ let s = E.newGame(['Blanco', 'Azul', 'Negro'], { layout: 'tri', rand: () => 0 });
  s = E.applyMove(s, E.legalMoves(s, ...cell(0, 0, 6)).find(m => m.tr === 2 && m.tc === 7));
  ok(s.log.slice(-1)[0] === 'Blanco: Ng1-h3', `registro en el hexágono: ${s.log.slice(-1)[0]}`);
  ok(E.sqLabel(s, ...cell(1, 0, 0)) === 'a5' && E.sqLabel(s, ...cell(2, 3, 7)) === 'h12' && E.sqLabel(s, ...cell(0, 3, 4)) === 'e4', 'casillas del hexágono: Blanco filas 1–4, Azul 5–8, Negro 9–12, columnas a–h desde cada dueño');
  const names = new Set(); for (let r = 0; r < 12; r++) for (let c = 0; c < 8; c++) names.add(E.sqLabel(s, r, c));
  ok(names.size === 96, 'las 96 casillas tienen nombres distintos'); }
// el ejemplo de Jere: torre negra de g1 a g4 de su zona → ahora se escribe Rg9xg12
{ const s = empty(); put(s, cell(2, 0, 6), 2, 'R'); put(s, cell(2, 3, 6), 1, 'N'); put(s, cell(2, 0, 0), 2, 'K'); put(s, cell(1, 0, 4), 1, 'K'); put(s, cell(0, 0, 4), 0, 'K'); s.turn = 2;
  const s2 = E.applyMove(s, E.legalMoves(s, ...cell(2, 0, 6)).find(m => m.tr === cell(2, 3, 6)[0] && m.tc === 6));
  ok(/Rg9xg12/.test(s2.log.slice(-1)[0]), `notación sin la inicial del color (no se confunde con N de caballo): ${s2.log.slice(-1)[0]}`); }
// Turnos: sentido horario y jugador inicial al azar
{ const starts = new Set(); for (let k = 0; k < 30; k++) starts.add(E.newGame(null, { layout: 'tri', rand: rnd }).turn);
  ok(starts.size === 3, 'el jugador que empieza es al azar (aparecen los 3)');
  let s = E.newGame(null, { layout: 'tri', rand: () => 0 }); const seq = [s.turn];
  for (let k = 0; k < 3; k++) { const ms = E.allLegal(s, s.turn); s = E.applyMove(s, ms[0]); seq.push(s.turn); }
  ok(seq.join() === '0,1,2,0', 'turnos en sentido horario: abajo, arriba a la izquierda, arriba a la derecha'); }

// Partidas al azar
// Línea recta por el centro (Jere, 28/12): la dama blanca de su captura sigue derecho hasta la torre negra de enfrente
{ const s = empty(); put(s, cell(0, 1, 4), 0, 'Q'); put(s, cell(2, 1, 3), 2, 'B'); put(s, cell(2, 3, 6), 2, 'R'); put(s, cell(0, 0, 0), 0, 'K');
  const t = targets(s, cell(0, 1, 4));
  ok(t.includes(key(...cell(2, 1, 3))) && t.includes(key(...cell(2, 2, 3))), 'dama blanca: la línea que se curva por la zona de Negro sigue llegando al alfil y lo captura');
  ok([4, 5].every(f => t.includes(key(...cell(2, 3, f)))) && t.includes(key(...cell(2, 3, 6))), 'dama blanca: además sigue derecho por las casillas centrales que comparten lado y captura la torre negra de enfrente');
  ok(!t.includes(key(...cell(2, 3, 7))), 'la línea recta se corta en la torre capturada');
  const mv = E.legalMoves(s, ...cell(0, 1, 4)).find(m => m.tr === cell(2, 3, 6)[0] && m.tc === 6);
  ok(mv && mv.cap, 'la captura de la torre por la línea recta es una jugada legal con captura'); }
{ const s = empty(); put(s, cell(0, 1, 4), 0, 'R'); put(s, cell(2, 3, 4), 1, 'P'); put(s, cell(0, 0, 0), 0, 'K');
  const t = targets(s, cell(0, 1, 4));
  ok(t.includes(key(...cell(2, 3, 4))) && !t.includes(key(...cell(2, 3, 5))) && t.includes(key(...cell(2, 0, 3))), 'una pieza en la segunda casilla central corta la línea recta, pero no la curva'); }
{ const s = empty(); put(s, cell(0, 1, 4), 0, 'R'); put(s, cell(2, 3, 3), 1, 'P'); put(s, cell(0, 0, 0), 0, 'K');
  const t = targets(s, cell(0, 1, 4));
  ok(t.includes(key(...cell(2, 3, 3))) && !t.includes(key(...cell(2, 3, 4))) && !t.includes(key(...cell(2, 2, 3))), 'una pieza en la primera casilla central corta las dos ramas'); }
{ const prev = process.argv[3] && fs.existsSync(process.argv[3]) ? fs.readFileSync(process.argv[3], 'utf8') : null;
  if (prev) { const A = new Function(prev.split('// ===================== ENGINE START =====================')[1].split('// ===================== ENGINE END =====================')[0] + '; return Engine;')();
    let same = true;
    for (const tp of ['B', 'N', 'K', 'P']) for (let r = 0; r < 12; r++) for (let c = 0; c < 8; c++) {
      const f = X => { const s = X.newGame(null, { layout: 'tri' }); s.board = s.board.map(() => null); s.reps = {}; s.board[r * 8 + c] = { p: 0, t: tp, m: true }; return X.legalMoves(s, r, c).map(m => m.tr * 8 + m.tc).sort().join(); };
      if (f(A) !== f(E)) same = false; }
    ok(same, 'alfil, caballo, rey y peón se mueven igual que en v7.9 en las 96 casillas (la regla nueva es solo para líneas rectas)'); } }
{ const s = empty(); put(s, cell(0, 0, 4), 0, 'R'); put(s, cell(2, 3, 7), 2, 'K'); put(s, cell(0, 0, 0), 0, 'K'); put(s, cell(1, 0, 0), 1, 'K');
  ok(E.inCheck(s, 2), 'la línea recta por el centro también da jaque (el rey negro al final de la línea queda atacado)'); }
// la regla es simétrica: la línea recta de Blanco hacia Negro existe igual para cada par de zonas vecinas
{ let all = true;
  for (let p = 0; p < 3; p++) for (const f of [3, 4]) {
    const s = empty(); put(s, cell(p, 0, f), p, 'R'); put(s, cell(p, 0, f === 3 ? 7 : 0), p, 'K');
    const t = targets(s, cell(p, 0, f)), q = f < 4 ? (p + 1) % 3 : (p + 2) % 3;
    const curve = [0, 1, 2, 3].every(i => t.includes(key(...cell(q, i, 7 - f))));
    const straight = (f === 4 ? [4, 5, 6, 7] : [0, 1, 2, 3]).every(g => t.includes(key(...cell(q, 3, g))));
    if (!curve || !straight) all = false; }
  ok(all, 'las 6 columnas centrales de los 3 jugadores tienen la curva y la recta por el centro'); }
for (const [rules, n] of [['polychess', 40], ['classic', 20]]) {
  let fin = 0, plies = 0, wins = 0, draws = 0, promos = 0, castles = 0, eps = 0, branchMoves = 0;
  for (let g = 0; g < n; g++) {
    let s = E.newGame(null, { layout: 'tri', rules, c960: g % 4 === 0 ? 'mixed' : null, rand: rnd });
    for (let k = 0; k < 3000 && !E.isOver(s); k++) {
      const ms = E.allLegal(s, s.turn);
      if (!ms.length) throw new Error('sin jugadas con turno');
      const caps = ms.filter(m => m.cap);
      const mv = caps.length && rnd() < .6 ? caps[Math.floor(rnd() * caps.length)] : ms[Math.floor(rnd() * ms.length)];
      if (mv.promo) promos++; if (mv.castle) castles++; if (mv.ep) eps++;
      const mover = s.turn; s = E.applyMove(s, mv, 'Q'); plies++;
      if (rules === 'classic' && s.alive[mover] && E.inCheck(s, mover)) throw new Error('clásicas: quedó el propio rey en jaque');
      if (s.board.filter(x => x && x.t === 'K').length > 3) throw new Error('reyes de más');
    }
    if (E.isOver(s)) { fin++; if (s.winner !== null && s.winner !== undefined) wins++; else draws++; }
  }
  ok(fin === n, `${n} partidas al azar con reglas ${rules === 'classic' ? 'clásicas' : 'de Polychess'} terminan (${wins} con ganador, ${draws} tablas, ${plies} jugadas, ${promos} coronaciones, ${castles} enroques, ${eps} al paso)`);
}
console.log(fails ? `${fails} FALLAS` : 'Todo OK');
process.exit(fails ? 1 : 0);
