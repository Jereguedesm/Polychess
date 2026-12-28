// Pruebas del tablero circular (motor). Uso: node circ_test.js <ruta al html>
const fs = require('fs');
const html = fs.readFileSync(process.argv[2], 'utf8');
const E = new Function(html.split('// ===================== ENGINE START =====================')[1].split('// ===================== ENGINE END =====================')[0] + '; return Engine;')();
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok  :', m); };
let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
const SIZES = { 2: 32, 3: 36, 4: 44 };
for (const n of [2, 3, 4]) {
  const S = SIZES[n], L = 'circ' + n, key = (r, c) => r * S + c;
  const empty = () => { const s = E.newGame(null, { layout: L }); s.board = s.board.map(() => null); s.reps = {}; return s; };
  const put = (s, r, c, p, t, m = true) => { s.board[key(r, c)] = { p, t, m }; };
  const tg = (s, r, c) => E.legalMoves(s, r, c).map(m => key(m.tr, m.tc));
  const s0 = E.newGame(null, { layout: L, rand: () => 0 });
  const pl = s0.players;
  ok(s0.board.length === S * 8 && s0.board.filter(Boolean).length === 20 * n && pl.length === n, `${n} jugadores: ${S} × 8 = ${S * 8} casillas y ${20 * n} piezas (8 piezas y 12 peones cada uno)`);
  ok(pl.every(p => s0.board.filter((x, k) => x && x.p === p && x.t !== 'P' && Math.floor(k / S) === 0).length === 8 && s0.board.filter((x, k) => x && x.p === p && x.t === 'P' && Math.floor(k / S) === 1).length === 10 && s0.board.filter((x, k) => x && x.p === p && x.t === 'P' && Math.floor(k / S) === 0).length === 2), `${n} jugadores: piezas contra la pared, 10 peones delante y uno a cada costado contra la pared (envueltos en peones)`);
  // orden R N B Q K B N R de izquierda a derecha visto por cada uno (columnas decrecientes en sentido horario)
  const g = E.geo(L);
  ok(pl.every(p => [0, 1, 2, 3, 4, 5, 6, 7].map(i => s0.board[key(...g.home(p, i, 0))].t).join('') === 'RNBQKBNR'), `${n} jugadores: orden R N B Q K B N R para cada uno`);
  ok(pl.every(p => { const c0 = g.home(p, 0, 0)[1], c7 = g.home(p, 7, 0)[1]; return s0.board[key(0, (c0 + 1) % S)].t === 'P' && s0.board[key(0, (c7 - 1 + S) % S)].t === 'P'; }), `${n} jugadores: al lado de cada torre, un peón contra la pared`);
  // separación entre ejércitos: huecos iguales y máximos
  const occ = []; for (let c = 0; c < S; c++) occ.push(!!s0.board[key(0, c)]);
  const gaps = []; let run = 0; for (let k = 0; k < 2 * S; k++) { if (!occ[k % S]) run++; else { if (run) gaps.push(run); run = 0; } }
  const gp = gaps.slice(-n);
  ok(gp.every(x => x === (S - 10 * n) / n) && (S - 10 * n) / n >= 1, `${n} jugadores: ${(S - 10 * n) / n} columnas libres entre cada par de ejércitos (${gp.join(', ')})`);
  ok(pl.every(p => E.allLegal(s0, p).length === 24), `${n} jugadores: cada uno arranca con 24 jugadas (20 de los 10 peones de delante y 4 de caballos)`);
  ok(pl.every(p => E.allLegal(s0, p).every(m => !m.cap)), `${n} jugadores: en el arranque nadie puede capturar nada (las torres vecinas ya no se ven por la pared)`);
  // colores alternados también al dar la vuelta, y dama en casilla clara
  { const light = pl.filter(p => { const [r, c] = g.home(p, 3, 0); return (r + c) % 2 === 0; });
    ok(S % 2 === 0 && (n < 4 ? light.length === n : light.join() === '0,2'), `${n} jugadores: las casillas alternan al dar la vuelta; damas en casilla clara: ${light.map(p => ['Blanco', 'Azul', 'Negro', 'Rojo'][p]).join(', ')}${n === 4 ? ' (con 44 columnas, Azul y Rojo arrancan con la dama en oscura)' : ''}`); }
  // torre: columna hasta la pared y la isla (7) + anillo completo (S − 1)
  { const s = empty(); put(s, 4, 10, 0, 'R'); const t = tg(s, 4, 10);
    ok(t.length === 7 + S - 1, `${n} jugadores: torre en el tablero vacío: 7 por su columna y ${S - 1} dando la vuelta al anillo (${t.length})`);
    ok(!t.some(k => Math.floor(k / S) > 7), 'la torre no pisa ni atraviesa la isla'); }
  { const s = empty(); put(s, 7, 0, 0, 'R'); const t = tg(s, 7, 0);
    ok(t.includes(key(7, S - 1)) && t.includes(key(7, 1)) && t.includes(key(0, 0)) && !t.includes(key(7, 0)), 'torre junto a la isla: da la vuelta por el último anillo y va hasta la pared por su columna'); }
  // alfil en espiral, con el color fijo
  { const s = empty(); put(s, 0, 5, 0, 'B'); const t = tg(s, 0, 5);
    ok(t.length === 14 && t.includes(key(7, 12)) && t.includes(key(7, S - 2)) && t.every(k => (Math.floor(k / S) + k % S) % 2 === (0 + 5) % 2), `alfil desde la pared: dos espirales de 7 hasta la isla, siempre del mismo color (${t.length})`); }
  { const s = empty(); put(s, 0, 1, 0, 'B'); const t = tg(s, 0, 1);
    ok(t.includes(key(7, S - 6)), 'el alfil da la vuelta por la columna 0 (espiral sin cortes)'); }
  // caballo y rey dan la vuelta
  { const s = empty(); put(s, 3, 0, 0, 'N'); const t = tg(s, 3, 0);
    ok(t.length === 8 && t.includes(key(4, S - 2)) && t.includes(key(5, S - 1)), 'caballo: 8 saltos, también cruzando la columna 0'); }
  { const s = empty(); put(s, 7, 0, 0, 'N'); ok(tg(s, 7, 0).length === 4, 'caballo junto a la isla: 4 saltos (no hay casillas en la isla)'); }
  { const s = empty(); put(s, 0, 0, 0, 'K'); ok(tg(s, 0, 0).length === 5, 'rey contra la pared: 5 casillas'); }
  // peón: avanza hacia la isla y corona en el anillo 7
  { const s = empty(); put(s, 0, 20, pl[1] !== undefined ? pl[1] : 2, 'K'); put(s, 1, 5, 0, 'P', false); put(s, 0, 0, 0, 'K');
    const t = E.legalMoves(s, 1, 5); ok(t.length === 2 && t.some(m => m.tr === 3 && m.dbl), 'peón: uno o dos pasos al salir, hacia la isla'); }
  { const s = empty(); put(s, 6, 5, 0, 'P'); put(s, 7, 6, pl[1], 'N'); put(s, 0, 0, 0, 'K'); put(s, 0, 20, pl[1], 'K');
    const t = E.legalMoves(s, 6, 5); ok(t.length === 2 && t.every(m => m.promo), 'peón en el anillo 7 corona (avanzando o capturando)');
    const s2 = E.applyMove(s, t.find(m => !m.cap), 'Q'); ok(s2.board[key(7, 5)].t === 'Q', 'corona en la última casilla antes de la isla, como en el ajedrez normal'); }
  { const s = empty(); put(s, 7, 5, 0, 'P'); put(s, 0, 0, 0, 'K'); ok(E.legalMoves(s, 7, 5).length === 0, 'un peón nunca entra a la isla'); }
  // al paso
  { // todos los peones avanzan hacia la isla: al paso solo se da entre peones vecinos que salen a la par
    const s = empty(); put(s, 0, 0, 0, 'K'); put(s, 0, 20, pl[1], 'K'); put(s, 1, 6, 0, 'P'); put(s, 1, 7, pl[1], 'P', false); s.turn = pl[1];
    const s1 = E.applyMove(s, E.legalMoves(s, 1, 7).find(m => m.dbl)); const ep = E.legalMoves(s1, 1, 6).find(m => m.ep);
    ok(!!ep && ep.tr === 2 && ep.tc === 7, 'captura al paso sobre la casilla que saltó el peón'); }
  // enroque normal
  { const s = E.newGame(null, { layout: L, rand: () => 0 }); s.reps = {};
    for (const i of [1, 2, 3, 5, 6]) s.board[key(...g.home(0, i, 0))] = null;
    const [kr, kc] = g.home(0, 4, 0), cs = E.legalMoves(s, kr, kc).filter(m => m.castle);
    ok(cs.length === 2 && cs.some(m => m.kto[1] === g.home(0, 6, 0)[1]) && cs.some(m => m.kto[1] === g.home(0, 2, 0)[1]), 'enroque normal hacia los dos lados al despejar el camino (el peón del costado tapa la pared)'); }
  // reglas: siempre Polychess
  ok(E.newGame(null, { layout: L, rules: 'classic', variant: 'teams' }).opts.rules === 'polychess' && E.newGame(null, { layout: L, variant: 'teams' }).variant === 'ffa', 'solo reglas de Polychess, todos contra todos');
  // simetría: si A llega a B, B llega a A (torre, alfil, dama, caballo, rey)
  let sym = true;
  for (const tp of ['R', 'B', 'Q', 'N', 'K']) for (let r = 0; r < 8; r++) for (const c of [0, 3, S - 1, 17]) {
    const a = empty(); put(a, r, c, 0, tp);
    for (const k of tg(a, r, c)) { const b = empty(); put(b, Math.floor(k / S), k % S, 0, tp); if (!tg(b, Math.floor(k / S), k % S).includes(key(r, c))) sym = false; }
  }
  ok(sym, 'torre, alfil, dama, caballo y rey: si A llega a B, B llega a A');
  // nombres
  ok(E.sqLabel(s0, ...g.home(0, 0, 0)) === 'a2' && E.sqLabel(s0, ...g.home(0, 7, 1)) === 'b9' && new Set(Array.from({ length: S * 8 }, (_, k) => E.sqLabel(s0, Math.floor(k / S), k % S))).size === S * 8, `nombres: anillo a–h (pared a isla) y columna 1–${S}; el costado izquierdo de Blanco es a1 y su torre izquierda, a2`);
  // partidas al azar
  let fin = 0, plies = 0, promos = 0, castles = 0, wins = 0;
  for (let gm = 0; gm < 6; gm++) {
    let s = E.newGame(null, { layout: L, c960: gm % 3 === 0 ? 'mixed' : null, rand: rnd });
    for (let k = 0; k < 2500 && !E.isOver(s); k++) {
      const ms = E.allLegal(s, s.turn); if (!ms.length) throw new Error('sin jugadas');
      const caps = ms.filter(m => m.cap), mv = caps.length && rnd() < .6 ? caps[Math.floor(rnd() * caps.length)] : ms[Math.floor(rnd() * ms.length)];
      if (mv.promo) promos++; if (mv.castle) castles++;
      s = E.applyMove(s, mv, 'Q'); plies++;
    }
    if (E.isOver(s)) { fin++; if (s.winner !== null && s.winner !== undefined) wins++; }
  }
  ok(fin === 6, `${n} jugadores: 6 partidas al azar terminan (${wins} con ganador, ${plies} jugadas, ${promos} coronaciones, ${castles} enroques)`);
}
console.log(fails ? `${fails} FALLAS` : 'Todo OK');
process.exit(fails ? 1 : 0);
