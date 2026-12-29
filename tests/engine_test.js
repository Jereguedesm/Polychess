// Pruebas de la lógica. Uso: node engine_test.js <ruta al html>
const fs = require('fs');
const html = fs.readFileSync(process.argv[2], 'utf8');
const src = html.split('// ===================== ENGINE START =====================')[1]
                .split('// ===================== ENGINE END =====================')[0];
const Engine = new Function(src + '; return Engine;')();
const E = Engine;
let fails = 0;
let seed0 = 11; const rnd0 = () => (seed0 = (seed0 * 16807) % 2147483647) / 2147483647;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL:', msg); } else console.log('ok  :', msg); };
const at = (s, r, c) => s.board[E.id(r, c)];
const find = (s, fr, fc, tr, tc) => E.legalMoves(s, fr, fc).find(m => m.tr === tr && m.tc === tc);
const play = (s, fr, fc, tr, tc, promo) => {
  const m = find(s, fr, fc, tr, tc);
  if (!m) throw new Error(`illegal ${fr},${fc}->${tr},${tc} for ${E.PLAYERS[s.turn].name}`);
  return E.applyMove(s, m, promo);
};
const empty = () => { const s = E.newGame(); s.board = s.board.map(() => null); return s; };
const put = (s, r, c, p, t, m = true) => { s.board[E.id(r, c)] = { p, t, m }; };

// 1. Disposición inicial
let s = E.newGame();
ok(s.board.filter(Boolean).length === 64, '64 piezas');
ok(at(s,13,6).t === 'Q' && at(s,13,7).t === 'K' && at(s,0,6).t === 'Q' && at(s,0,7).t === 'K', 'damas y reyes enfrentados en el eje vertical');
ok(at(s,6,0).t === 'Q' && at(s,7,0).t === 'K' && at(s,6,13).t === 'Q' && at(s,7,13).t === 'K', 'damas y reyes enfrentados en el eje horizontal');
ok(!E.valid(0,0) && !E.valid(2,2) && E.valid(3,3) && E.valid(0,3) && !E.valid(2,11), 'esquinas recortadas');
// 20 jugadas iniciales por jugador (16 de peón + 4 de caballo)
ok([0,1,2,3].every(p => E.allLegal(s, p).length === 20), '20 jugadas iniciales por jugador');

// 2. Turnos horarios
s = play(s, 12, 7, 10, 7);  ok(s.turn === 1, 'tras Blanco juega Azul');
s = play(s, 7, 1, 7, 3);    ok(s.turn === 2, 'tras Azul juega Negro');
s = play(s, 1, 7, 3, 7);    ok(s.turn === 3, 'tras Negro juega Rojo');
s = play(s, 7, 12, 7, 10);  ok(s.turn === 0, 'tras Rojo vuelve Blanco');
ok(!find(s, 12, 6, 13, 6), 'no se puede mover a casilla propia');

// 3. Caballo no entra en la esquina recortada
s = E.newGame();
ok(E.legalMoves(s, 13, 4).every(m => E.valid(m.tr, m.tc)), 'caballo solo a casillas válidas');

// 4. Captura al paso de un rival perpendicular dentro de la ronda
s = empty(); s.turn = 0;
[[13,7,0],[7,0,1],[0,7,2],[7,13,3]].forEach(([r,c,p]) => put(s,r,c,p,'K'));
put(s, 12, 5, 0, 'P', false);      // peón blanco sin mover
put(s, 10, 4, 1, 'P', true);       // peón azul que puede tomar en (11,5)? azul avanza +col: captura en (r±1, c+1)
s = play(s, 12, 5, 10, 5);         // avance doble, salta (11,5)
ok(s.ep[0] && s.ep[0].r === 11 && s.ep[0].c === 5, 'casilla al paso registrada');
// azul en (10,4) captura diagonal a (11,5)
let m = find(s, 10, 4, 11, 5);
ok(m && m.ep, 'Azul puede capturar al paso');
s = E.applyMove(s, m);
ok(!at(s, 10, 5) && at(s, 11, 5).p === 1, 'el peón capturado al paso desaparece');

// 5. Enroque corto y largo de Blanco y de Azul
s = empty(); s.turn = 0;
put(s, 13, 7, 0, 'K', false); put(s, 13, 10, 0, 'R', false); put(s, 13, 3, 0, 'R', false);
put(s, 7, 0, 1, 'K', false); put(s, 10, 0, 1, 'R', false); put(s, 3, 0, 1, 'R', false);
put(s, 0, 4, 2, 'K'); put(s, 3, 13, 3, 'K');
ok(!!find(s, 13, 7, 13, 9) && !!find(s, 13, 7, 13, 5), 'Blanco tiene ambos enroques');
s = play(s, 13, 7, 13, 9);
ok(at(s, 13, 8).t === 'R' && at(s, 13, 9).t === 'K', 'enroque corto de Blanco');
ok(!!find(s, 7, 0, 9, 0) && !!find(s, 7, 0, 5, 0), 'Azul tiene ambos enroques');
s = play(s, 7, 0, 5, 0);
ok(at(s, 6, 0).t === 'R' && at(s, 5, 0).t === 'K', 'enroque largo de Azul');
// enroque bloqueado por casilla atacada
s = empty(); s.turn = 0;
put(s, 13, 7, 0, 'K', false); put(s, 13, 10, 0, 'R', false);
put(s, 5, 8, 3, 'R'); put(s, 7, 0, 1, 'K'); put(s, 0, 4, 2, 'K'); put(s, 3, 13, 3, 'K');
ok(!find(s, 13, 7, 13, 9), 'no enroca si pasa por casilla atacada por un rival');
// enroque estando en jaque: permitido si no pasa por casilla atacada ni llega a una
s = empty(); s.turn = 0;
put(s, 13, 7, 0, 'K', false); put(s, 13, 10, 0, 'R', false); put(s, 13, 3, 0, 'R', false);
put(s, 5, 7, 2, 'R'); put(s, 7, 0, 1, 'K'); put(s, 0, 4, 2, 'K'); put(s, 3, 13, 3, 'K');
ok(E.inCheck(s, 0), 'Blanco en jaque por la torre negra');
ok(!!find(s, 13, 7, 13, 9) && !!find(s, 13, 7, 13, 5), 'puede enrocar en jaque hacia ambos lados');
put(s, 6, 5, 3, 'R');
ok(!find(s, 13, 7, 13, 5) && !!find(s, 13, 7, 13, 9), 'en jaque no enroca si la llegada queda atacada');
s.board[E.id(6,5)] = null; put(s, 6, 8, 3, 'R');
ok(!find(s, 13, 7, 13, 9), 'en jaque no enroca si pasa por casilla atacada');

// 6. Sin restricción de jaque: una torre clavada se mueve igual
s = empty(); s.turn = 0;
put(s, 13, 7, 0, 'K'); put(s, 12, 7, 0, 'R'); put(s, 5, 7, 2, 'Q');
put(s, 7, 0, 1, 'K'); put(s, 0, 4, 2, 'K'); put(s, 3, 13, 3, 'K');
ok(E.legalMoves(s, 12, 7).some(m => m.tc !== 7), 'sin restricción de jaque: la torre clavada puede salir de la columna');
s = play(s, 12, 7, 12, 4); // deja el rey expuesto
ok(E.inCheck(s, 0), 'el rey blanco queda atacado (se marca como aviso)');

// 7. Rey capturado elimina; piezas grises capturables y sin ataque
s = empty(); s.turn = 3;
put(s, 13, 3, 0, 'K'); put(s, 12, 3, 0, 'P'); put(s, 12, 4, 0, 'P');
put(s, 13, 9, 3, 'R'); put(s, 3, 13, 3, 'K'); put(s, 7, 0, 1, 'K'); put(s, 0, 7, 2, 'K');
s = play(s, 13, 9, 13, 3); // Rojo captura el rey blanco
ok(!s.alive[0] && s.out[0] === 'rey capturado', 'capturar el rey elimina a Blanco');
ok(s.turn === 1, 'el turno pasa a Azul (se saltea a Blanco)');
ok(E.legalMoves(s, 12, 3).length === 0, 'piezas grises inmóviles');
ok(!E.isAttacked(s.board, s.alive, 11, 4, 1), 'piezas grises no atacan');
put(s, 10, 2, 1, 'B');
m = find(s, 10, 2, 12, 4);
ok(m && m.cap, 'pieza gris capturable');

// 8. Sin jugadas posibles: se pasa el turno (2 contra 2: los peones del compañero bloquean y no se capturan)
s = E.newGame(null, { variant: 'teams', teamRule: 'normal' }); s.board = s.board.map(() => null); s.turn = 3;
put(s, 13, 3, 0, 'K'); put(s, 12, 3, 0, 'P'); put(s, 12, 4, 0, 'P'); put(s, 13, 4, 0, 'P');
put(s, 11, 3, 3, 'N'); put(s, 11, 4, 3, 'N'); put(s, 11, 5, 3, 'N');
put(s, 7, 0, 1, 'K'); put(s, 0, 7, 2, 'K'); put(s, 3, 13, 3, 'K'); put(s, 8, 12, 3, 'P');
ok(E.allLegal(s, 0).length === 0, 'Blanco no tiene ninguna jugada (rodeado por piezas propias y del compañero)');
s = play(s, 8, 12, 8, 11);
ok(s.turn === 1 && s.alive[0] && s.log.some(l => l.includes('Blanco no tiene jugadas y pasa')), 'Blanco pasa el turno y sigue en juego');

// 9. Coronación en la primera fila del ejército de enfrente
s = empty(); s.turn = 0;
put(s, 13, 7, 0, 'K'); put(s, 1, 5, 0, 'P'); put(s, 3, 3, 1, 'K'); put(s, 0, 9, 2, 'K'); put(s, 10, 13, 3, 'K');
m = find(s, 1, 5, 0, 5);
ok(m && m.promo, 'peón blanco corona en la fila 0');
s = E.applyMove(s, m, 'N');
ok(at(s, 0, 5).t === 'N' && at(s, 0, 5).p === 0, 'corona en la pieza elegida');
s = empty(); s.turn = 0;
put(s, 13, 7, 0, 'K'); put(s, 7, 5, 0, 'P'); put(s, 3, 3, 1, 'K'); put(s, 0, 9, 2, 'K'); put(s, 10, 13, 3, 'K');
ok(!find(s, 7, 5, 6, 5).promo, 'no corona en el centro');
s = empty(); s.turn = 1;
put(s, 13, 7, 0, 'K'); put(s, 5, 12, 1, 'P'); put(s, 3, 3, 1, 'K'); put(s, 0, 9, 2, 'K'); put(s, 10, 11, 3, 'K');
ok(find(s, 5, 12, 5, 13).promo, 'peón azul corona en la columna 13');

// 10. Rey capturado elimina (rey en jaque que todavía no movió)
s = empty(); s.turn = 0;
put(s, 13, 7, 0, 'K'); put(s, 5, 5, 0, 'R'); put(s, 7, 0, 1, 'K'); put(s, 0, 5, 2, 'K'); put(s, 3, 13, 3, 'K');
// Blanco da jaque a Negro; Azul, que juega antes que Negro, se lo come
s = play(s, 5, 5, 4, 5);
put(s, 2, 6, 1, 'N'); // caballo azul que llega a (0,5)
m = find(s, 2, 6, 0, 5);
ok(m && m.cap, 'Azul puede capturar el rey de Negro en jaque');
s = E.applyMove(s, m);
ok(!s.alive[2] && s.out[2] === 'rey capturado', 'Negro eliminado por rey capturado');
ok(s.turn === 3, 'se saltea a Negro y juega Rojo');

// 11. Gana el último en pie
s = empty(); s.turn = 0; s.alive = [true, true, false, false];
put(s, 13, 7, 0, 'K'); put(s, 3, 0, 1, 'K'); put(s, 3, 5, 0, 'R');
s = play(s, 3, 5, 3, 0); // captura el rey azul
ok(!s.alive[1] && s.winner === 0 && E.isOver(s), 'captura el rey del último rival: gana Blanco');

// 11b. Estadísticas
s = E.newGame();
s = play(s, 12, 7, 10, 7); s = play(s, 7, 1, 7, 3); s = play(s, 1, 6, 3, 6); s = play(s, 7, 12, 7, 10);
s = play(s, 13, 8, 9, 4);  // alfil blanco (13,8) por la diagonal abierta hasta (9,4)
ok(s.stats[0].moves === 2 && s.stats[1].moves === 1, 'cuenta jugadas por jugador');
s = empty(); s.turn = 0; s.stats = s.stats.map(x => ({ ...x }));
put(s, 13, 7, 0, 'K'); put(s, 5, 5, 0, 'R'); put(s, 7, 0, 1, 'K'); put(s, 0, 5, 2, 'K'); put(s, 3, 13, 3, 'K'); put(s, 2, 5, 3, 'Q');
s = play(s, 5, 5, 2, 5); // torre captura dama roja y da jaque al rey negro
ok(s.stats[0].caps === 1 && s.stats[0].capValue === 9 && s.stats[3].lost === 1 && s.stats[3].lostValue === 9, 'capturas y valor material');
ok(s.stats[0].checksGiven === 1 && s.stats[2].checksRecv === 1, 'jaques dados y recibidos');
s = empty(); s.turn = 3;
put(s, 13, 3, 0, 'K'); put(s, 13, 9, 3, 'R'); put(s, 3, 13, 3, 'K'); put(s, 7, 0, 1, 'K'); put(s, 0, 7, 2, 'K');
s = play(s, 13, 9, 13, 3);
ok(s.elimOrder[0] === 0 && E.standings(s)[0] === 4 && s.stats[3].kingsTaken === 1, 'orden de eliminación, puesto y reyes capturados');

// 13. Modo 2 contra 2
const teamGame = rule => { const g = E.newGame(null, { variant: 'teams', teamRule: rule }); g.board = g.board.map(() => null); return g; };
s = teamGame('normal'); s.turn = 0;
put(s, 13, 7, 0, 'K'); put(s, 7, 0, 1, 'K'); put(s, 0, 7, 2, 'K'); put(s, 7, 13, 3, 'K');
put(s, 10, 5, 0, 'R'); put(s, 10, 9, 3, 'N'); put(s, 5, 5, 1, 'B');
ok(!find(s, 10, 5, 10, 9), 'no se captura al compañero');
ok(E.legalMoves(s, 10, 5).some(m => m.tr === 5 && m.tc === 5 && m.cap), 'sí se captura al rival indirecto');
// el compañero no da jaque: torre azul en la columna del rey blanco
s = teamGame('normal'); s.turn = 0;
put(s, 13, 7, 0, 'K'); put(s, 7, 0, 1, 'K'); put(s, 0, 4, 2, 'K'); put(s, 7, 13, 3, 'K'); put(s, 8, 7, 3, 'R');
ok(!E.inCheck(s, 0), 'la torre del compañero no da jaque');
s.board[E.id(8, 7)] = { p: 1, t: 'R', m: true };
ok(E.inCheck(s, 0), 'el rival indirecto sí da jaque');

// Reglas de equipo (v8.8). Normal: Blanco captura el rey negro; Negro cae, sus piezas quedan grises y la partida sigue
ok(E.partner(0) === 3 && E.partner(1) === 2, 'compañeros: Blanco con Rojo, Azul con Negro');
ok(E.newGame(null, { variant: 'teams' }).teamRule === 'normal' && E.newGame(null, { variant: 'teams', teamRule: 'bughouse' }).teamRule === 'subita' &&
   E.newGame(null, { variant: 'teams', teamRule: 'refuerzo' }).teamRule === 'normal' && !('duels' in E.newGame(null, { variant: 'teams' })),
   'reglas de equipo: Normal por defecto; los nombres viejos se traducen (Bughouse → Muerte súbita, Refuerzo → Normal); sin duelos');
s = teamGame('normal'); s.turn = 0;
put(s, 0, 3, 2, 'K'); put(s, 2, 4, 2, 'N'); put(s, 0, 9, 0, 'R'); put(s, 13, 7, 0, 'K');
put(s, 7, 0, 1, 'K'); put(s, 9, 1, 1, 'P'); put(s, 7, 13, 3, 'K'); put(s, 5, 12, 3, 'P');
s = play(s, 0, 9, 0, 3);
ok(!s.alive[2] && s.out[2] === 'rey capturado' && !E.isOver(s) && s.turn === 1, 'Normal: Negro cae y la partida sigue con su compañero Azul');
ok(s.board[E.id(2, 4)] && s.board[E.id(2, 4)].p === 2, 'las piezas del que cayó quedan en el tablero (grises)');
ok(E.allLegal(s, 2).length === 0 && E.legalMoves(s, 2, 4).length === 0, 'las piezas grises no se mueven');
put(s, 4, 4, 1, 'R'); ok(!E.legalMoves(s, 4, 4).some(m => m.tr === 2 && m.tc === 4), 'Azul no captura las piezas grises de su compañero');
put(s, 2, 8, 3, 'R');
s.turn = 3; ok(E.legalMoves(s, 2, 8).some(m => m.tr === 2 && m.tc === 4 && m.cap), 'el otro equipo sí las captura');
// Normal: cae el segundo del mismo equipo → gana el otro
s = teamGame('normal'); s.alive = [true, true, false, true]; s.out[2] = 'rey capturado'; s.turn = 3;
put(s, 7, 0, 1, 'K'); put(s, 7, 13, 3, 'K'); put(s, 7, 8, 3, 'R'); put(s, 13, 7, 0, 'K');
s = play(s, 7, 8, 7, 0);
ok(E.isOver(s) && s.winTeam === 0 && !s.alive[1] && !s.alive[2], 'Normal: caen los dos de un equipo → gana el otro');
// Normal: cae uno de cada equipo → sigue (dos contra... uno contra uno)
s = teamGame('normal'); s.alive = [true, true, false, true]; s.turn = 1;
put(s, 7, 0, 1, 'K'); put(s, 7, 13, 3, 'K'); put(s, 7, 5, 1, 'R'); put(s, 13, 7, 0, 'K');
s = play(s, 7, 5, 7, 13);
ok(!E.isOver(s) && !s.alive[3] && s.alive[0] && s.alive[1], 'Normal: cae uno de cada equipo → siguen los otros dos');
// Muerte súbita: el primer rey que cae termina la partida
s = teamGame('subita'); s.turn = 0;
put(s, 0, 3, 2, 'K'); put(s, 0, 9, 0, 'R'); put(s, 13, 7, 0, 'K'); put(s, 7, 0, 1, 'K'); put(s, 7, 13, 3, 'K');
s = play(s, 0, 9, 0, 3);
ok(E.isOver(s) && s.winTeam === 0 && s.alive.filter(x => !x).length === 1, 'Muerte súbita: la primera captura de rey gana para el equipo');
// rendirse y quedarse sin tiempo cuentan como caer
let rs = E.resign(E.newGame(null, { variant: 'teams', teamRule: 'normal' }), 1);
ok(!rs.alive[1] && !E.isOver(rs) && rs.out[1] === 'abandono', 'Normal: quien se rinde cae y su compañero sigue');
rs = E.resign(rs, 2); ok(E.isOver(rs) && rs.winTeam === 0, 'Normal: si se rinde también el compañero, gana el otro equipo');
rs = E.resign(E.newGame(null, { variant: 'teams', teamRule: 'subita' }), 0); ok(E.isOver(rs) && rs.winTeam === 1, 'Muerte súbita: rendirse termina la partida');
let fl = E.newGame(null, { variant: 'teams', teamRule: 'subita', clock: { base: 60000, inc: 0 } }); fl = E.flag(fl, 3);
ok(E.isOver(fl) && fl.winTeam === 1 && fl.out[3] === 'tiempo', 'Muerte súbita: quedarse sin tiempo termina la partida');
fl = E.flag(E.newGame(null, { variant: 'teams', teamRule: 'normal', clock: { base: 60000, inc: 0 } }), 3);
ok(!E.isOver(fl) && !fl.alive[3], 'Normal: quien se queda sin tiempo cae y su compañero sigue');
// clásicas: jaque mate = cae; ahogado = pasa el turno (no cae)
s = E.newGame(null, { variant: 'teams', teamRule: 'normal', rules: 'classic' }); s.board = s.board.map(() => null); s.turn = 3;
put(s, 13, 3, 0, 'K'); put(s, 11, 4, 1, 'Q'); put(s, 7, 0, 1, 'K'); put(s, 0, 7, 2, 'K'); put(s, 7, 13, 3, 'K');
ok(E.allLegal(s, 0).length === 0 && !E.inCheck(s, 0), 'escena: Blanco ahogado por la dama azul');
s = play(s, 7, 13, 6, 13); // juega Rojo; le toca a Blanco, que no tiene jugadas
ok(s.alive[0] && s.turn === 1 && !E.isOver(s) && s.log.some(l => l.includes('no tiene jugadas y pasa')), 'clásicas en equipo: el ahogado no elimina, pasa el turno');

// Partidas al azar en modo equipos
for (const rule of ['normal', 'subita']) {
  let ends = 0, one = 0, two = 0;
  for (let g = 0; g < 15; g++) {
    s = E.newGame(null, { variant: 'teams', teamRule: rule });
    for (let k = 0; k < 1500 && !E.isOver(s); k++) {
      const ms = E.allLegal(s, s.turn);
      if (!ms.length) throw new Error('equipo: jugador activo sin jugadas');
      const caps = ms.filter(x => x.cap);
      const kc = caps.filter(x => s.board[E.id(x.tr, x.tc)] && s.board[E.id(x.tr, x.tc)].t === 'K');
      const mv = kc.length ? kc[0] : (caps.length && rnd0() < .9) ? caps[Math.floor(rnd0() * caps.length)] : ms[Math.floor(rnd0() * ms.length)];
      const t = s.board[E.id(mv.tr, mv.tc)];
      if (t && E.TEAM_OF[t.p] === E.TEAM_OF[s.turn]) throw new Error('captura de compañero');
      s = E.applyMove(s, mv, 'Q');
      if (!E.isOver(s) && rule === 'subita' && s.alive.some(x => !x)) throw new Error('súbita: cayó un rey y la partida siguió');
      if (!E.isOver(s) && [0, 1].some(tm => [0, 1, 2, 3].filter(q => E.TEAM_OF[q] === tm).every(q => !s.alive[q]))) throw new Error('normal: un equipo sin jugadores y la partida siguió');
    }
    if (E.isOver(s)) { ends++; const down = s.alive.filter(x => !x).length; if (down === 1) one++; if (down >= 2) two++; }
    if (E.isOver(s) && s.winTeam !== null && [0, 1, 2, 3].filter(q => E.TEAM_OF[q] === s.winTeam).every(q => !s.alive[q])) throw new Error('ganó un equipo sin jugadores');
  }
  ok(ends >= 13, `15 partidas al azar con la regla ${rule}: ${ends} terminadas (${one} con un rey caído, ${two} con dos o más)`);
}

// 14. Pasar el turno (opción)
s = E.newGame(null, { allowPass: true, passLimit: 2 });
ok(E.canPass(s, 0) && !E.canPass(s, 1), 'solo quien tiene el turno puede pasar');
s = E.passTurn(s); ok(s.turn === 1 && s.passesUsed[0] === 1 && E.passLeft(s, 0) === 1, 'Blanco pasa: le queda 1 pase');
s = play(s, 7, 1, 7, 3); s = play(s, 1, 7, 3, 7); s = play(s, 7, 12, 7, 10);
ok(!E.canPass(s, 0), 'después de pasar, en su próximo turno tiene que mover');
s = play(s, 12, 7, 10, 7); s = play(s, 6, 1, 6, 2); s = play(s, 1, 6, 2, 6); s = play(s, 6, 12, 6, 11);
ok(E.canPass(s, 0), 'tras una jugada propia puede volver a pasar');
s = E.passTurn(s); ok(E.passLeft(s, 0) === 0, 'Blanco usó sus 2 pases');
s = play(s, 5, 1, 5, 2); s = play(s, 1, 5, 2, 5); s = play(s, 5, 12, 5, 11);
s = play(s, 12, 6, 11, 6); s = play(s, 4, 1, 4, 2); s = play(s, 1, 4, 2, 4); s = play(s, 4, 12, 4, 11);
ok(!E.canPass(s, 0) && E.passTurn(s) === null, 'sin pases restantes no puede pasar');
ok(!E.canPass(E.newGame(), 0), 'sin la opción no se puede pasar');
// Dos pases seguidos: empate
s = E.newGame(null, { allowPass: true, passLimit: 3 });
s = E.passTurn(s);
ok(!E.isOver(s), 'un pase: sigue');
s = E.passTurn(s);
ok(E.isOver(s) && s.winner === null, 'dos pases seguidos de dos jugadores: empate');
s = E.newGame(null, { allowPass: true, passLimit: 3 });
s = E.passTurn(s); s = play(s, 7, 1, 7, 3); s = E.passTurn(s); s = play(s, 7, 12, 7, 10);
ok(!E.isOver(s) && s.turn === 0 && !E.canPass(s, 0) && E.passTurn(s) === null, 'una jugada en medio corta la racha; nunca dos pases seguidos del mismo jugador');
// 2 contra 2: dos pases seguidos = empate general, aunque un equipo tenga más jugadores en pie
s = E.newGame(null, { variant: 'teams', teamRule: 'normal', allowPass: true, passLimit: 0 }); s.board = s.board.map(() => null);
s.alive = [true, true, false, true]; s.turn = 0;
put(s, 13, 7, 0, 'K'); put(s, 7, 0, 1, 'K'); put(s, 7, 13, 3, 'K');
s = E.passTurn(s); s = E.passTurn(s);
ok(E.isOver(s) && s.winTeam === null, '2 contra 2: dos pases seguidos = empate, aunque un equipo tenga un jugador menos');
// Aviso de rey atacado guardado como opción
ok(E.newGame(null, { showCheck: false }).opts.showCheck === false && E.newGame().opts.showCheck === true, 'opción de aviso de rey atacado');

// 15. Niebla de guerra
s = E.newGame(null, { variant: 'teams', fog: true });
ok(s.opts.fog && s.opts.showCheck === false, 'niebla activa y sin aviso de rey atacado');
let v0 = E.fogView(s, 0);
const cnt = (st, f) => st.board.filter(x => x && f(x)).length;
ok(cnt(v0, x => x.p === 0 || x.p === 3) === 32 && cnt(v0, x => x.p === 1 || x.p === 2) === 0, 'al empezar, el equipo ve sus 32 piezas y ninguna rival');
ok(v0.vis[E.id(10, 7)] === '1' && v0.vis[E.id(9, 7)] === '0' && v0.vis[E.id(5, 7)] === '0', 've hasta donde llegan sus peones, no más');
ok(v0.vis[E.id(11, 5)] === '1', 've las casillas del caballo');
s = play(s, 12, 7, 10, 7); s = play(s, 7, 1, 7, 3); s = play(s, 1, 6, 3, 6);
v0 = E.fogView(s, 0);
ok(!v0.log.some(l => l.startsWith('Negro')) && !v0.log.some(l => l.startsWith('Azul')) && E.fogView(s, 1).log.some(l => l.startsWith('Negro')), 'el registro oculta las jugadas del equipo rival');
ok(v0.last === null && v0.stats === null, 'sin última jugada rival visible ni estadísticas');
ok(E.fogView(E.newGame(null, { variant: 'teams' }), 0).vis === undefined, 'sin niebla, la vista es completa');
// lo que ve el compañero también lo ve uno: el caballo azul descubre casillas para Blanco
ok(v0.vis[E.id(5, 11)] === '1' && v0.vis[E.id(5, 2)] === '0', 'casillas que ve el compañero (caballo rojo) también son visibles; las del rival no');

// 12. Partida aleatoria larga sin errores ni estados imposibles
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let games = 0, plies = 0, ends = 0;
for (let g = 0; g < 30; g++) {
  s = E.newGame();
  for (let k = 0; k < 600 && s.winner === null; k++) {
    const ms = E.allLegal(s, s.turn);
    if (!ms.length) throw new Error('jugador activo sin jugadas');
    const caps = ms.filter(x => x.cap);
    const kc = caps.filter(x => s.board[E.id(x.tr, x.tc)] && s.board[E.id(x.tr, x.tc)].t === 'K');
    const mv = kc.length ? kc[0] : (caps.length && rnd() < .6) ? caps[Math.floor(rnd() * caps.length)] : ms[Math.floor(rnd() * ms.length)];
    s = E.applyMove(s, mv, 'Q');
    plies++;
    for (let q = 0; q < 4; q++) if (s.alive[q] && !E.kingPos(s.board, q)) throw new Error('vivo sin rey');
  }
  games++; if (s.winner !== null) ends++;
}
ok(true, `${games} partidas aleatorias, ${plies} jugadas, ${ends} terminadas con ganador`);


// 960
{
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const seen = new Set(); let bad = 0;
  for (let i = 0; i < 20000; i++) { const o = E.setup960(rnd); if (!E.valid960(o)) bad++; seen.add(o.join('')); }
  ok(bad === 0, '20.000 sorteos 960 válidos (alfiles en colores distintos, rey entre torres)');
  ok(seen.size === 960, `aparecen las 960 posiciones posibles (${seen.size})`);
  ok(!E.valid960(['R','B','Q','B','K','N','N','R']) && !E.valid960(['K','R','B','Q','R','B','N','N']) && E.valid960(E.ORDER), 'el validador rechaza alfiles del mismo color y rey fuera de las torres');
  const g1 = E.newGame(null, { c960: 'same', rand: rnd });
  const rowOf = (g, q) => [0,1,2,3,4,5,6,7].map(i => { const sq = q === 0 ? [13, 3 + i] : q === 1 ? [3 + i, 0] : q === 2 ? [0, 3 + i] : [3 + i, 13]; return g.board[E.id(...sq)].t; }).join('');
  ok([1,2,3].every(q => rowOf(g1, q) === rowOf(g1, 0)) && g1.setup.length === 4 && g1.opts.c960 === 'same', '960 misma configuración: los cuatro iguales, cada pieza frente a su igual');
  let diff = 0; for (let k = 0; k < 20; k++) { const g = E.newGame(null, { c960: 'mixed', rand: rnd }); if (new Set([0,1,2,3].map(q => rowOf(g, q))).size > 1) diff++; }
  ok(diff === 20, '960 distinta configuración: los ejércitos difieren');
  ok([0,1,2,3].every(q => E.valid960(rowOf(g1, q).split(''))), 'el tablero 960 respeta las reglas');
  const g2 = E.newGame(null, { setup: g1.setup });
  ok(rowOf(g2, 2) === rowOf(g1, 2), 'la configuración se puede reproducir (para la sala en línea)');
  // enroques 960 de Blanco (fila 13, índice i = columna 3 + i)
  const base = () => { const g = empty(); g.opts.c960 = 'same'; [1,2,3].forEach(q => put(g, ...[[0,0],[7,0],[0,7],[7,13]][q], q, 'K')); return g; };
  let g = base(); put(g, 13, 4, 0, 'K', false); put(g, 13, 3, 0, 'R', false); put(g, 13, 10, 0, 'R', false);
  ok(!!find(g, 13, 4, 13, 3) && !!find(g, 13, 4, 13, 10), '960: se enroca tocando la propia torre, a ambos lados');
  let h = play(g, 13, 4, 13, 3);
  ok(at(h, 13, 5).t === 'K' && at(h, 13, 6).t === 'R' && !at(h, 13, 3) && !at(h, 13, 4) && h.log.slice(-1)[0].includes('enroque'), '960 largo: rey a la c y torre a la d');
  h = play(g, 13, 4, 13, 10);
  ok(at(h, 13, 9).t === 'K' && at(h, 13, 8).t === 'R' && !at(h, 13, 10), '960 corto: rey a la g y torre a la f');
  g = base(); put(g, 13, 5, 0, 'K', false); put(g, 13, 3, 0, 'R', false);
  h = play(g, 13, 5, 13, 3);
  ok(at(h, 13, 5).t === 'K' && at(h, 13, 6).t === 'R', '960: el rey puede quedarse en su casilla y solo se mueve la torre');
  g = base(); put(g, 13, 8, 0, 'K', false); put(g, 13, 9, 0, 'R', false);
  h = play(g, 13, 8, 13, 9);
  ok(at(h, 13, 9).t === 'K' && at(h, 13, 8).t === 'R', '960: rey y torre pueden intercambiar casillas');
  g = base(); put(g, 13, 4, 0, 'K', false); put(g, 13, 3, 0, 'R', false); put(g, 13, 10, 0, 'R', false); put(g, 5, 7, 2, 'R');
  ok(!find(g, 13, 4, 13, 10) && !!find(g, 13, 4, 13, 3), '960: no se enroca si el rey pasa por una casilla atacada');
  g = base(); put(g, 13, 4, 0, 'K', false); put(g, 13, 10, 0, 'R', false); put(g, 13, 7, 0, 'N', false);
  ok(!find(g, 13, 4, 13, 10), '960: no se enroca con una pieza en el camino');
  const cl = E.newGame(); ok(cl.opts.c960 === null && cl.setup.every(o => o.join() === E.ORDER.join()), 'sin 960 la posición es la clásica');
  // partidas aleatorias en 960
  let ends960 = 0, castles960 = 0;
  for (let k = 0; k < 30; k++) {
    let st = E.newGame(null, { c960: k % 2 ? 'same' : 'mixed', rand: rnd });
    for (let ply = 0; ply < 600 && st.winner === null; ply++) {
      const ms = E.allLegal(st, st.turn);
      if (!ms.length) throw new Error('jugador activo sin jugadas');
      const caps = ms.filter(x => x.cap), cas = ms.filter(x => x.castle);
      const kc = caps.filter(x => st.board[E.id(x.tr, x.tc)] && st.board[E.id(x.tr, x.tc)].t === 'K');
      const mv = kc.length ? kc[0] : cas.length && rnd() < .5 ? cas[0] : (caps.length && rnd() < .6) ? caps[Math.floor(rnd() * caps.length)] : ms[Math.floor(rnd() * ms.length)];
      if (mv.castle) castles960++;
      st = E.applyMove(st, mv, 'Q');
      for (let q = 0; q < 4; q++) if (st.alive[q] && !E.kingPos(st.board, q)) throw new Error('vivo sin rey en 960');
    }
    if (st.winner !== null) ends960++;
  }
  ok(ends960 >= 20 && castles960 > 0, `30 partidas aleatorias en 960 sin errores (${ends960} terminadas, ${castles960} enroques)`);
}

// Codo a codo (16×14): dos ejércitos abajo y dos arriba
{
  const g = E.geo('codo');
  ok(g.W === 16 && g.H === 14 && g.valid(0, 0) && g.valid(13, 15) && !g.valid(14, 0) && !g.valid(0, 16), 'tablero codo a codo de 16×14 sin casillas recortadas');
  let c = E.newGame(null, { layout: 'codo', variant: 'teams', teamRule: 'normal' });
  ok(c.layout === 'codo' && c.board.length === 224 && c.board.filter(Boolean).length === 64, 'codo a codo: 64 piezas en 224 casillas');
  const AT = (s, r, cc) => s.board[r * 16 + cc];
  ok(AT(c, 13, 3).t === 'Q' && AT(c, 13, 4).t === 'K' && AT(c, 13, 3).p === 0 && AT(c, 13, 11).t === 'Q' && AT(c, 13, 11).p === 3, 'abajo: dos ejércitos lado a lado (izquierda y derecha)');
  ok(AT(c, 0, 3).t === 'Q' && AT(c, 0, 3).p === 2 && AT(c, 0, 11).t === 'Q' && AT(c, 0, 11).p === 1, 'arriba: dama frente a dama en cada mitad');
  ok(c.teams.join() === '0,1,1,0', 'equipos abajo contra arriba');
  ok([0, 1, 2, 3].every(p => E.allLegal(c, p).length === 20), '20 jugadas iniciales por jugador');
  const F = (s, fr, fc, tr, tc) => E.legalMoves(s, fr, fc).find(m => m.tr === tr && m.tc === tc);
  const P = (s, fr, fc, tr, tc) => { const m = F(s, fr, fc, tr, tc); if (!m) throw new Error(`codo ilegal ${fr},${fc}->${tr},${tc}`); return E.applyMove(s, m, 'Q'); };
  c = P(c, 12, 4, 10, 4); ok(c.turn === 1, 'turnos 1-2-2-1: tras abajo-izquierda juega arriba-derecha');
  c = P(c, 1, 12, 3, 12); ok(c.turn === 2, 'después arriba-izquierda');
  c = P(c, 1, 4, 3, 4); ok(c.turn === 3, 'después abajo-derecha');
  c = P(c, 12, 11, 10, 11); ok(c.turn === 0, 'y vuelve abajo-izquierda');
  ok(E.legalMoves(c, 13, 5).some(m => m.tr === 8 && m.tc === 0), 'los alfiles tienen recorrido (5 casillas en diagonal tras abrir el peón)');
  // captura a cualquier rival, nunca al compañero
  let k = E.newGame(null, { layout: 'codo', variant: 'teams', teamRule: 'normal' }); k.board = k.board.map(() => null);
  const put2 = (r, cc, p, t) => { k.board[r * 16 + cc] = { p, t, m: true }; };
  put2(13, 0, 0, 'K'); put2(0, 15, 1, 'K'); put2(0, 0, 2, 'K'); put2(13, 15, 3, 'K');
  put2(7, 7, 0, 'R'); put2(7, 12, 1, 'N'); put2(7, 2, 2, 'B'); put2(3, 7, 3, 'P'); k.turn = 0;
  ok(!!F(k, 7, 7, 7, 12) && !!F(k, 7, 7, 7, 2) && !F(k, 7, 7, 3, 7), 'cualquier pieza captura a cualquiera de los dos rivales, pero no al compañero');
  // coronación en el fondo de enfrente
  k.board = k.board.map(() => null); put2(13, 0, 0, 'K'); put2(0, 15, 1, 'K'); put2(0, 0, 2, 'K'); put2(13, 15, 3, 'K'); put2(1, 5, 0, 'P'); k.turn = 0;
  ok(F(k, 1, 5, 0, 5).promo, 'el peón corona al llegar al fondo de enfrente');
  // enroque largo del ejército de abajo a la izquierda
  let e = E.newGame(null, { layout: 'codo', variant: 'teams' });
  [[13, 1], [13, 2], [13, 3]].forEach(([r, cc]) => { e.board[r * 16 + cc] = null; });
  const cm = F(e, 13, 4, 13, 2);
  ok(!!cm && cm.castle, 'enroque largo en codo a codo');
  e = E.applyMove(e, cm);
  ok(AT(e, 13, 2).t === 'K' && AT(e, 13, 3).t === 'R', 'rey a la c y torre a la d');
  // niebla
  const nf = E.newGame(null, { layout: 'codo', variant: 'teams', fog: true });
  const fv = E.fogView(nf, 0);
  ok(fv.vis.length === 224 && fv.board.filter(Boolean).length === 32, 'niebla en codo a codo: cada equipo ve sus 32 piezas al empezar');
  // partidas aleatorias con ambas reglas y 960
  let sd = 21; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  let done = 0, castled = 0, plies2 = 0;
  for (let gi = 0; gi < 30; gi++) {
    let st = E.newGame(null, { layout: 'codo', variant: 'teams', teamRule: gi % 2 ? 'subita' : 'normal', c960: gi % 3 === 0 ? 'mixed' : null, rand: rnd });
    for (let ply = 0; ply < 800 && !E.isOver(st); ply++) {
      const ms = E.allLegal(st, st.turn);
      if (!ms.length) throw new Error('jugador activo sin jugadas (codo)');
      const kc = ms.filter(m => m.cap && st.board[m.tr * 16 + m.tc] && st.board[m.tr * 16 + m.tc].t === 'K');
      const caps = ms.filter(m => m.cap), cas = ms.filter(m => m.castle);
      const mv = kc[0] || (cas.length && rnd() < .3 ? cas[0] : caps.length && rnd() < .6 ? caps[Math.floor(rnd() * caps.length)] : ms[Math.floor(rnd() * ms.length)]);
      if (mv.castle) castled++;
      st = E.applyMove(st, mv, 'Q'); plies2++;
      if (st.board.length !== 224) throw new Error('el tablero cambió de tamaño');
      if (!E.isOver(st)) for (let q = 0; q < 4; q++) if (st.alive[q] && !E.kingPos(st.board, q)) throw new Error('vivo sin rey (codo)');
    }
    if (E.isOver(st)) done++;
  }
  ok(done >= 27, `30 partidas aleatorias de codo a codo (Normal, Muerte súbita y 960): ${done} terminadas, ${plies2} jugadas, ${castled} enroques`);
  ok(E.newGame().board.length === 196 && E.allLegal(E.newGame(), 0).length === 20, 'la cruz sigue igual después de jugar en codo a codo');
}

// 2 jugadores (8×8) y reglas clásicas
{
  const at8 = (s, r, c) => s.board[r * 8 + c];
  const F8 = (s, fr, fc, tr, tc) => E.legalMoves(s, fr, fc).find(m => m.tr === tr && m.tc === tc);
  const P8 = (s, fr, fc, tr, tc) => { const m = F8(s, fr, fc, tr, tc); if (!m) throw new Error(`8x8 ilegal ${fr},${fc}->${tr},${tc}`); return E.applyMove(s, m, 'Q'); };
  const g8 = E.geo('duo');
  ok(g8.W === 8 && g8.H === 8 && g8.players.join() === '0,2', 'tablero de 8×8 con dos jugadores (abajo y arriba)');
  let d = E.newGame(['Blancas', '', 'Negras', ''], { layout: 'duo', rules: 'classic' });
  ok(d.board.length === 64 && d.board.filter(Boolean).length === 32 && d.alive.join() === 'true,false,true,false' && d.players.join() === '0,2', '32 piezas; los lugares 1 y 3 no juegan');
  ok(at8(d, 7, 4).t === 'K' && at8(d, 7, 3).t === 'Q' && at8(d, 0, 4).t === 'K' && at8(d, 0, 3).t === 'Q', 'posición inicial clásica (dama en la d, rey en la e)');
  ok(E.allLegal(d, 0).length === 20 && E.allLegal(d, 2).length === 20, '20 jugadas iniciales por lado');
  // mate del loco: 1.f3 e5 2.g4 Dh4#
  let m = P8(d, 6, 5, 5, 5); ok(m.turn === 2, 'después de blancas juegan negras');
  m = P8(m, 1, 4, 3, 4); ok(m.turn === 0, 'y vuelven blancas');
  m = P8(m, 6, 6, 4, 6); m = P8(m, 0, 3, 4, 7);
  ok(E.isOver(m) && m.winner === 2 && m.log.join(' ').includes('jaque mate'), 'mate del loco: ganan negras por jaque mate');
  // restricción de jaque
  let k = E.newGame(null, { layout: 'duo', rules: 'classic' }); k.board = k.board.map(() => null);
  const put8 = (s, r, c, p, t, mv = true) => { s.board[r * 8 + c] = { p, t, m: mv }; };
  put8(k, 7, 4, 0, 'K'); put8(k, 6, 4, 0, 'B'); put8(k, 0, 4, 2, 'R'); put8(k, 0, 0, 2, 'K'); k.turn = 0;
  ok(!E.legalMoves(k, 6, 4).length, 'clásicas: una pieza clavada no se puede mover');
  ok(!F8(k, 7, 4, 6, 4) && !E.legalMoves(k, 7, 4).some(mv => mv.tc === 4), 'clásicas: el rey no puede quedar en jaque');
  const kp = JSON.parse(JSON.stringify(k)); kp.opts.rules = 'polychess';
  ok(E.legalMoves(kp, 6, 4).length > 0, 'Polychess: la misma pieza se puede mover (sin restricción de jaque)');
  // ahogado = tablas
  let sm = E.newGame(null, { layout: 'duo', rules: 'classic' }); sm.board = sm.board.map(() => null);
  put8(sm, 7, 4, 0, 'K'); put8(sm, 1, 3, 0, 'Q'); put8(sm, 0, 0, 2, 'K'); sm.turn = 0;
  sm = P8(sm, 1, 3, 1, 2);
  ok(E.isOver(sm) && sm.winner === null && sm.drawReason === 'ahogado', 'clásicas en 2: el ahogado es tablas');
  // triple repetición
  let rp = E.newGame(null, { layout: 'duo', rules: 'classic' });
  for (let i = 0; i < 2; i++) { rp = P8(rp, 7, 6, 5, 5); rp = P8(rp, 0, 6, 2, 5); rp = P8(rp, 5, 5, 7, 6); if (i === 0) ok(!E.isOver(rp), 'una repetición todavía no termina'); rp = P8(rp, 2, 5, 0, 6); }
  ok(E.isOver(rp) && rp.drawReason === 'triple repetición', 'triple repetición: tablas');
  // 50 jugadas
  let fm = E.newGame(null, { layout: 'duo', rules: 'classic' }); fm.halfmove = 99;
  fm = P8(fm, 7, 6, 5, 5);
  ok(E.isOver(fm) && fm.drawReason.startsWith('50 jugadas'), 'regla de las 50 jugadas: tablas');
  let fm2 = E.newGame(null, { layout: 'duo', rules: 'classic' }); fm2.halfmove = 99; fm2 = P8(fm2, 6, 4, 4, 4);
  ok(!E.isOver(fm2) && fm2.halfmove === 0, 'un movimiento de peón reinicia la cuenta');
  // material insuficiente
  let ins = E.newGame(null, { layout: 'duo', rules: 'classic' }); ins.board = ins.board.map(() => null);
  put8(ins, 7, 4, 0, 'K'); put8(ins, 5, 5, 0, 'N'); put8(ins, 0, 4, 2, 'K'); put8(ins, 3, 4, 2, 'R'); ins.turn = 0;
  ins = P8(ins, 5, 5, 3, 4);
  ok(E.isOver(ins) && ins.drawReason === 'material insuficiente', 'rey y caballo contra rey: tablas por material insuficiente');
  // enroque en jaque
  let ck = E.newGame(null, { layout: 'duo', rules: 'classic' });
  [[7, 5], [7, 6], [6, 4]].forEach(([r, c]) => { ck.board[r * 8 + c] = null; }); put8(ck, 3, 4, 2, 'R');
  ok(!F8(ck, 7, 4, 7, 6), 'clásicas: no se enroca estando en jaque');
  const ckp = JSON.parse(JSON.stringify(ck)); ckp.opts.rules = 'polychess';
  ok(!!F8(ckp, 7, 4, 7, 6), 'Polychess: se puede enrocar estando en jaque');
  ok(!E.canPass(E.newGame(null, { layout: 'duo', rules: 'classic', allowPass: true }), 0) && E.canPass(E.newGame(null, { layout: 'duo', allowPass: true }), 0), 'los pases existen solo con reglas de Polychess');
  // Polychess en 8×8: se gana comiendo el rey
  let pk = E.newGame(null, { layout: 'duo' }); pk.board = pk.board.map(() => null);
  put8(pk, 7, 4, 0, 'K'); put8(pk, 4, 4, 0, 'Q'); put8(pk, 0, 4, 2, 'K'); pk.turn = 0;
  pk = P8(pk, 4, 4, 0, 4);
  ok(E.isOver(pk) && pk.winner === 0, 'Polychess en 8×8: gana quien come el rey');
  // Registro de jugadas en notación en inglés (Jere, 28/12)
  { let g = E.newGame(['Blanco', 'Azul', 'Negro', 'Rojo'], {});
    const m1 = E.legalMoves(g, 12, 3).find(m => m.dbl); g = E.applyMove(g, m1);
    ok(g.log.slice(-1)[0] === 'Blanco: d2-d4', `4 jugadores: peón con origen y destino (${g.log.slice(-1)[0]})`);
    let d2 = E.newGame(['Blanco', 'Negro'], { layout: 'duo', rules: 'classic' });
    d2 = E.applyMove(d2, E.legalMoves(d2, 7, 6).find(m => m.tr === 5 && m.tc === 5));
    ok(d2.log.slice(-1)[0] === 'Blanco: Nf3', `1 contra 1 clásico: notación algebraica (${d2.log.slice(-1)[0]})`); }
  // Rendirse y tablas de común acuerdo
  { let g = E.newGame(['Blanco', 'Azul', 'Negro', 'Rojo'], {});
    g = E.resign(g, 2);
    ok(!g.alive[2] && g.out[2] === 'abandono' && g.board.some(x => x && x.p === 2) && !E.isOver(g), '4 jugadores: rendirse elimina (piezas en gris) y la partida sigue');
    g = E.resign(g, 0); ok(!g.alive[0] && g.turn !== 0 && g.alive[g.turn], 'quien se rinde en su turno pasa el turno al siguiente en juego');
    g = E.resign(g, 1); ok(E.isOver(g) && g.winner === 3, 'cuando queda uno solo, gana');
    let d = E.newGame(['Blanco', 'Negro'], { layout: 'duo', rules: 'classic' }); d = E.resign(d, 0);
    ok(E.isOver(d) && d.winner === 2, '1 contra 1: rendirse da la victoria al rival');
    let t = E.newGame(null, { variant: 'teams', teamRule: 'normal', layout: 'codo' }); t = E.resign(t, 1);
    ok(!t.alive[1] && !E.isOver(t), 'codo a codo: quien se rinde cae y la partida sigue');
    let f = E.newGame(null, {}); f = E.offerDraw(f, 0);
    ok(f.drawOffer && f.drawOffer.by === 0 && E.drawNeeded(f).join() === '1,2,3', 'oferta de tablas: la tienen que aceptar los otros tres en juego');
    f = E.answerDraw(f, 1, true); f = E.answerDraw(f, 2, true); ok(!E.isOver(f), 'con dos de tres aceptaciones todavía no hay tablas');
    ok(E.answerDraw(f, 1, true) === null && E.offerDraw(f, 3) === null, 'no se acepta dos veces ni se ofrece con otra oferta pendiente');
    f = E.answerDraw(f, 3, true); ok(E.isOver(f) && f.drawReason === 'acuerdo entre los jugadores', 'con todos de acuerdo: tablas');
    let r = E.offerDraw(E.newGame(null, {}), 1); r = E.answerDraw(r, 0, false); ok(!r.drawOffer && !E.isOver(r), 'un rechazo anula la oferta');
    let m = E.offerDraw(E.newGame(null, {}), 2); m = E.applyMove(m, E.allLegal(m, m.turn)[0]); ok(!m.drawOffer, 'la oferta se cae con la próxima jugada');
    let tt = E.newGame(null, { variant: 'teams', teamRule: 'subita' }); tt = E.offerDraw(tt, 0); for (const q of [1, 2, 3]) tt = E.answerDraw(tt, q, true);
    ok(E.isOver(tt) && tt.winTeam === null, '2 contra 2: tablas de común acuerdo = empate general'); }
  // Tablas en todos los modos (pedido de Jere del 28/12): triple repetición y 50 jugadas de cada uno
  {
    const knightDance = (st, rounds) => { // cada jugador saca un caballo y lo vuelve a poner, `rounds` veces
      for (let k = 0; k < rounds && !E.isOver(st); k++) for (const back of [false, true]) for (const q of st.players.filter(x => st.alive[x])) {
        if (E.isOver(st)) return st;
        const p = st.turn; const ms = E.allLegal(st, p).filter(m => st.board[E.geo(st).id(m.fr, m.fc)].t === 'N');
        const mv = back ? ms.find(m => st.knightHome && m.tr === st.knightHome[p][0] && m.tc === st.knightHome[p][1]) : ms[0];
        if (!back) { st.knightHome = st.knightHome || {}; st.knightHome[p] = [mv.fr, mv.fc]; }
        const ks = st.knightHome; st = E.applyMove(st, mv); st.knightHome = ks;
      }
      return st;
    };
    let r4 = knightDance(E.newGame(null, {}), 1);
    ok(!E.isOver(r4), 'todos contra todos: la posición inicial repetida 2 veces todavía no es tablas');
    r4 = knightDance(r4, 1);
    ok(E.isOver(r4) && r4.drawReason === 'triple repetición' && r4.winner === null, 'todos contra todos (4): triple repetición = tablas');
    const rc = knightDance(E.newGame(null, { variant: 'teams', teamRule: 'normal', layout: 'codo' }), 2);
    ok(E.isOver(rc) && rc.winTeam === null && rc.drawReason === 'triple repetición', 'codo a codo: triple repetición = empate general');
    const rx = knightDance(E.newGame(null, { variant: 'teams', teamRule: 'subita', rules: 'classic' }), 2);
    ok(E.isOver(rx) && rx.drawReason === 'triple repetición', '2 contra 2 cruzado con reglas clásicas: triple repetición');
    const rp = knightDance(E.newGame(null, { layout: 'duo' }), 2);
    ok(E.isOver(rp) && rp.drawReason === 'triple repetición', '1 contra 1 con reglas de Polychess: triple repetición');
    // Normal con un jugador caído: la repetición sigue siendo empate para los dos equipos
    let tw = E.newGame(null, { variant: 'teams', teamRule: 'normal', layout: 'codo' });
    tw = E.resign(tw, 2); tw.reps = {}; tw = knightDance(tw, 3);
    ok(E.isOver(tw) && tw.winTeam === null && tw.drawReason === 'triple repetición', 'equipos: con un caído, la triple repetición = empate general');
    // 30 jugadas de cada uno: 120 turnos con 4 en juego, 90 con 3
    let f4 = E.newGame(null, {}); f4.halfmove = 118;
    f4 = knightDance(f4, 0); const m1 = E.allLegal(f4, f4.turn).find(m => f4.board[E.geo(f4).id(m.fr, m.fc)].t === 'N'); f4 = E.applyMove(f4, m1);
    ok(!E.isOver(f4) && f4.halfmove === 119, '4 en juego: 119 turnos sin captura ni peón todavía no es tablas');
    const m2 = E.allLegal(f4, f4.turn).find(m => f4.board[E.geo(f4).id(m.fr, m.fc)].t === 'N'); f4 = E.applyMove(f4, m2);
    ok(E.isOver(f4) && f4.drawReason.startsWith('30 jugadas'), '4 en juego: 120 turnos (30 de cada uno) = tablas');
    let f3 = E.newGame(null, {}); f3.alive[1] = false; f3.halfmove = 89; if (f3.turn === 1) f3.turn = 2;
    const m3 = E.allLegal(f3, f3.turn).find(m => f3.board[E.geo(f3).id(m.fr, m.fc)].t === 'N'); f3 = E.applyMove(f3, m3);
    ok(E.isOver(f3) && f3.drawReason.startsWith('30 jugadas'), '3 en juego: 90 turnos = tablas');
    let fd = E.newGame(null, { layout: 'duo' }); fd.halfmove = 59; fd = E.applyMove(fd, E.allLegal(fd, fd.turn).find(m => fd.board[E.geo(fd).id(m.fr, m.fc)].t === 'N'));
    ok(E.isOver(fd) && fd.drawReason.startsWith('30 jugadas'), '1 contra 1 con reglas de Polychess: 60 turnos = tablas');
    let fc = E.newGame(null, { layout: 'duo', rules: 'classic' }); fc.halfmove = 59; fc = E.applyMove(fc, E.allLegal(fc, fc.turn).find(m => fc.board[E.geo(fc).id(m.fr, m.fc)].t === 'N'));
    ok(!E.isOver(fc), '1 contra 1 con reglas clásicas: siguen siendo 50 jugadas (60 turnos no alcanzan)');
    // un pase cuenta como turno sin captura ni peón
    let ps = E.newGame(null, { allowPass: true, passLimit: 3 }); ps = E.passTurn(ps);
    ok(ps.halfmove === 1 && !E.isOver(ps), 'un pase suma al conteo de las 50 jugadas');
    // una captura o un movimiento de peón reinicia el conteo y el registro de posiciones
    let pw = E.newGame(null, {}); pw.halfmove = 120;
    const pm = E.allLegal(pw, pw.turn).find(m => pw.board[E.geo(pw).id(m.fr, m.fc)].t === 'P'); pw = E.applyMove(pw, pm);
    ok(pw.halfmove === 0 && Object.keys(pw.reps).length === 1, 'un movimiento de peón reinicia el conteo y las posiciones guardadas');
    ok(Object.keys(r4.reps).every(k => k.length <= 12), 'las posiciones se guardan como resúmenes cortos (12 caracteres como máximo)');
  }
  // partidas aleatorias: 2 jugadores (clásicas y Polychess, con 960) y 4 jugadores con reglas clásicas
  let sd = 33; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const play = (opts, n) => {
    let fin = 0, draws = 0, plies3 = 0, elim = 0;
    for (let gi = 0; gi < n; gi++) {
      let st = E.newGame(null, { ...opts, c960: gi % 3 === 0 ? 'same' : null, rand: rnd });
      for (let ply = 0; ply < 3000 && !E.isOver(st); ply++) {
        const ms = E.allLegal(st, st.turn);
        if (!ms.length) throw new Error('jugador activo sin jugadas: ' + JSON.stringify(opts));
        const caps = ms.filter(x => x.cap);
        const mv = caps.length && rnd() < .5 ? caps[Math.floor(rnd() * caps.length)] : ms[Math.floor(rnd() * ms.length)];
        const mover = st.turn;
        st = E.applyMove(st, mv, 'Q'); plies3++;
        if (opts.rules === 'classic' && st.players.length === 2 && st.alive[mover]) {
          const k = E.kingPos(st.board, mover);
          if (k && E.isAttacked(st.board, st.alive, k[0], k[1], mover, st.teams)) throw new Error('clásicas: quedó el propio rey en jaque');
        }
      }
      if (E.isOver(st)) { fin++; if (st.winner === null && !st.teams) draws++; }
      elim += st.players.filter(q => !st.alive[q]).length ;
    }
    return { fin, draws, plies3, elim };
  };
  const c2 = play({ layout: 'duo', rules: 'classic' }, 40);
  ok(c2.fin === 40, `40 partidas aleatorias de 2 jugadores con reglas clásicas terminan (${c2.draws} tablas, ${c2.plies3} jugadas)`);
  const p2 = play({ layout: 'duo' }, 30);
  ok(p2.fin === 30, `30 partidas aleatorias de 2 jugadores con reglas de Polychess terminan (${p2.plies3} jugadas)`);
  const c4 = play({ rules: 'classic' }, 15);
  ok(c4.elim > 0 && c4.fin === 15, `15 partidas aleatorias de 4 jugadores con reglas clásicas terminan todas (${c4.plies3} jugadas, ${c4.elim} eliminados por mate o ahogado)`);
  const t4 = play({ rules: 'classic', variant: 'teams', teamRule: 'normal', layout: 'codo' }, 10);
  ok(t4.elim > 0 && t4.fin === 10, `10 partidas de codo a codo con reglas clásicas terminan todas (${t4.plies3} jugadas, ${t4.elim} reyes caídos)`);
  const pp4 = play({ allowPass: true, passLimit: 3 }, 10);
  ok(pp4.fin === 10, `10 partidas aleatorias de 4 jugadores con reglas de Polychess y pases terminan (${pp4.plies3} jugadas)`);
}

// 20. Dobles (Jere, 29/12): 2 contra 2 en 8×8 con piezas compartidas
{
  const D = (o = {}) => E.newGame(['Blanco', 'Negro', 'Blanco', 'Negro'], { layout: 'dobles', ...o });
  const at = (s, r, c) => s.board[r * 8 + c];
  const dp = (s, fr, fc, tr, tc) => { const mv = E.legalMoves(s, fr, fc).find(m => m.tr === tr && m.tc === tc); if (!mv) throw new Error(`dobles: ilegal ${fr},${fc}->${tr},${tc}`); return E.applyMove(s, mv, 'Q'); };
  let d = D();
  ok(d.layout === 'dobles' && d.board.length === 64 && d.board.filter(Boolean).length === 32 && d.teams.join() === '0,1,0,1' && d.variant === 'teams' && d.teamRule === 'normal',
     'Dobles: 8×8, 32 piezas, equipos 0 y 2 (abajo) contra 1 y 3 (arriba), regla Normal por defecto');
  ok(at(d, 7, 4).t === 'K' && at(d, 7, 4).p === 0 && at(d, 7, 3).t === 'K' && at(d, 7, 3).p === 2 && at(d, 0, 4).p === 1 && at(d, 0, 3).p === 3 && at(d, 0, 3).t === 'K',
     'Dobles: un segundo rey en lugar de la dama (d1 del compañero, e1 del primero)');
  ok(!d.board.some(x => x && x.t === 'Q') && d.names.join() === 'Blanco 1,Negro 1,Blanco 2,Negro 2', 'Dobles: sin damas; nombres Blanco 1, Negro 1, Blanco 2, Negro 2');
  ok(d.opts.rules === 'polychess' && D({ rules: 'classic', c960: 'same', fog: true }).opts.rules === 'polychess' && !D({ c960: 'same' }).opts.c960 && !D({ fog: true }).opts.fog,
     'Dobles: siempre reglas de Polychess, sin 960 ni niebla');
  ok([0, 1, 2, 3].every(q => E.allLegal(d, q).length === 20), 'Dobles: 20 jugadas iniciales para cada uno (piezas compartidas)');
  ok(!E.canMove(d, at(d, 7, 4), 2) && E.canMove(d, at(d, 7, 4), 0) && !E.canMove(d, at(d, 7, 3), 0) && E.canMove(d, at(d, 6, 0), 2) && !E.canMove(d, at(d, 1, 0), 0),
     'Dobles: cada uno mueve su rey y las piezas compartidas; no el rey del compañero ni las del rival');
  const order = []; for (let i = 0; i < 8; i++) { order.push(d.turn); d = E.applyMove(d, E.allLegal(d, d.turn).find(m => m.dbl || true), 'Q'); }
  ok(order.join('') === '01230123', 'Dobles: turnos Blanco 1, Negro 1, Blanco 2, Negro 2');
  // Blanco 2 mueve un peón del equipo; la jugada queda a su nombre
  d = D(); d = dp(d, 6, 4, 4, 4); d = dp(d, 1, 4, 3, 4);
  d = dp(d, 6, 3, 4, 3);
  ok(d.stats[2].moves === 1 && d.stats[0].moves === 1 && d.log.some(l => l.startsWith('Blanco 2:')) && at(d, 4, 3).p === 0, 'Dobles: el compañero mueve piezas compartidas, que siguen siendo del equipo');
  // al paso: solo en la jugada siguiente del otro equipo
  let e = D(); e.board = e.board.map(() => null);
  const pe = (r, c, p, t) => { e.board[r * 8 + c] = { p, t, m: true }; };
  pe(7, 4, 0, 'K'); pe(7, 3, 2, 'K'); pe(0, 4, 1, 'K'); pe(0, 3, 3, 'K'); e.board[6 * 8 + 2] = { p: 0, t: 'P', m: false }; pe(4, 3, 1, 'P'); e.turn = 0;
  e = dp(e, 6, 2, 4, 2);
  ok(E.legalMoves(e, 4, 3).some(m => m.ep), 'Dobles: Negro 1 puede capturar al paso enseguida');
  e = dp(e, 0, 4, 0, 5); e = dp(e, 7, 4, 7, 5);
  ok(e.turn === 3 && !E.legalMoves(e, 4, 3).some(m => m.ep), 'Dobles: Negro 2, una jugada después, ya no');
  // enroques: los dos reyes, hacia cualquier lado, sin atravesarse
  let k = D(); k.board = k.board.map(() => null);
  const pk = (r, c, p, t, m = false) => { k.board[r * 8 + c] = { p, t, m }; };
  pk(7, 4, 0, 'K'); pk(7, 3, 2, 'K'); pk(7, 0, 0, 'R'); pk(7, 7, 0, 'R'); pk(0, 4, 1, 'K', true); pk(0, 3, 3, 'K', true); k.turn = 0;
  const cas = (s, r, c) => E.legalMoves(s, r, c).filter(m => m.castle);
  ok(cas(k, 7, 4).length === 1 && cas(k, 7, 4)[0].tc === 6, 'Dobles: el rey de e1 enroca corto; largo no, porque atravesaría al rey de d1');
  k.turn = 2;
  ok(cas(k, 7, 3).length === 1 && cas(k, 7, 3)[0].tc === 1, 'Dobles: el rey de d1 enroca largo (d1→b1); corto no, porque atravesaría al rey de e1');
  let k2 = dp(k, 7, 3, 7, 1);
  ok(at(k2, 7, 1).t === 'K' && at(k2, 7, 1).p === 2 && at(k2, 7, 2).t === 'R' && at(k2, 7, 2).p === 0 && !at(k2, 7, 0), 'Dobles: enroque largo del rey de d1: rey a b1 y torre a c1');
  k.board[7 * 8 + 3] = null; k.board[6 * 8 + 3] = { p: 2, t: 'K', m: true }; k.turn = 0; // el rey de d se fue: el de e ya puede enrocar largo
  ok(cas(k, 7, 4).map(m => m.tc).sort().join() === '2,6', 'Dobles: sin el otro rey en el camino, el de e1 enroca a los dos lados');
  // Normal: cae Blanco 1 → Blanco 2 sigue con todas las piezas y juega todos los turnos blancos
  let n = D(); n.board = n.board.map(() => null);
  const pn = (r, c, p, t) => { n.board[r * 8 + c] = { p, t, m: true }; };
  pn(7, 4, 0, 'K'); pn(6, 0, 0, 'P'); pn(7, 7, 0, 'R'); pn(5, 1, 2, 'K'); pn(0, 3, 3, 'K'); pn(3, 4, 1, 'R'); pn(0, 7, 1, 'K'); n.turn = 1;
  n = dp(n, 3, 4, 7, 4);
  ok(!n.alive[0] && !E.isOver(n) && at(n, 6, 0).p === 2 && at(n, 7, 7).p === 2 && n.turn === 2, 'Dobles Normal: cae Blanco 1; sus piezas pasan a Blanco 2, que juega');
  const seq = []; for (let i = 0; i < 6 && !E.isOver(n); i++) { seq.push(n.turn); const ms = E.allLegal(n, n.turn).filter(m => !m.cap); n = E.applyMove(n, ms[0], 'Q'); }
  ok(seq.join('') === '232123', 'Dobles Normal: los turnos siguen alternando equipos (Blanco 2 juega todos los blancos)');
  // Muerte súbita: el primer rey caído termina
  let m = D({ teamRule: 'subita' }); m.board = m.board.map(() => null);
  const pm = (r, c, p, t) => { m.board[r * 8 + c] = { p, t, m: true }; };
  pm(7, 4, 0, 'K'); pm(7, 0, 2, 'K'); pm(0, 3, 3, 'K'); pm(0, 7, 1, 'K'); pm(0, 0, 0, 'R'); m.turn = 0;
  m = dp(m, 0, 0, 0, 3);
  ok(E.isOver(m) && m.winTeam === 0 && m.stats[0].kingsTaken === 1, 'Dobles Muerte súbita: comer el primer rey gana');
  // Normal hasta que caen los dos reyes de un equipo
  let r2 = D(); r2 = E.resign(r2, 1); ok(!E.isOver(r2) && r2.board.filter(x => x && x.p === 3).length === 15, 'Dobles: Negro 1 se rinde; Negro 2 queda con las 15 piezas (su rey y las compartidas)');
  r2 = E.resign(r2, 3); ok(E.isOver(r2) && r2.winTeam === 0, 'Dobles: se rinde también Negro 2 → gana el equipo blanco');
  // partidas al azar
  let sdd = 77; const rd = () => (sdd = (sdd * 16807) % 2147483647) / 2147483647;
  let fin = 0, plies = 0, cs = 0, both = 0;
  for (const rule of ['normal', 'subita']) for (let g = 0; g < 20; g++) {
    let st = D({ teamRule: rule });
    for (let ply = 0; ply < 1500 && !E.isOver(st); ply++) {
      const ms = E.allLegal(st, st.turn);
      if (!ms.length) throw new Error('dobles: jugador activo sin jugadas');
      if (ms.some(x => { const pc = at(st, x.fr, x.fc); return !E.canMove(st, pc, st.turn); })) throw new Error('dobles: jugada con pieza ajena');
      const kc = ms.filter(x => x.cap && at(st, x.tr, x.tc) && at(st, x.tr, x.tc).t === 'K'), caps = ms.filter(x => x.cap), cas2 = ms.filter(x => x.castle);
      const mv = kc[0] || (cas2.length && rd() < .5 ? cas2[0] : caps.length && rd() < .6 ? caps[Math.floor(rd() * caps.length)] : ms[Math.floor(rd() * ms.length)]);
      if (mv.castle) cs++;
      const prevTeam = st.teams[st.turn];
      st = E.applyMove(st, mv, 'Q'); plies++;
      if (!E.isOver(st) && st.teams[st.turn] === prevTeam && st.alive.filter((a, q) => a && st.teams[q] !== prevTeam).length) throw new Error('dobles: el mismo equipo jugó dos veces seguidas');
      if (!E.isOver(st) && st.board.some(x => x && !st.alive[x.p] && x.t !== 'K')) throw new Error('dobles: quedaron piezas compartidas grises');
    }
    if (E.isOver(st)) { fin++; if (st.alive.filter(a => !a).length >= 2) both++; }
  }
  ok(fin >= 38, `Dobles: 40 partidas al azar (Normal y Muerte súbita): ${fin} terminadas, ${plies} jugadas, ${cs} enroques, ${both} con dos o más reyes caídos`);
}
console.log(fails ? `\n${fails} FALLAS` : '\nTodo OK');
process.exit(fails ? 1 : 0);
