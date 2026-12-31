// Pruebas de la integración con Stockfish (motor real, en Node). Uso: node stockfish_test.js <ruta al html>
// Verifica la conversión a FEN/UCI contra el motor: si la FEN estuviera mal, Stockfish propondría jugadas que el motor del juego no acepta.
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const html = fs.readFileSync(process.argv[2], 'utf8');
const src = html.split('// ===================== ENGINE START =====================')[1].split('// ===================== ENGINE END =====================')[0];
const E = new Function(src + '; return Engine;')();
const ENGINE_JS = path.join(path.dirname(process.argv[2]), 'vendor/stockfish/stockfish-19-lite-single.js');
let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL:', msg); } else console.log('ok  :', msg); };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Motor UCI por proceso hijo.
function startSF() {
  const t0 = Date.now();
  const c = spawn(process.execPath, [ENGINE_JS], { stdio: 'pipe' });
  let buf = '', waiters = [];
  c.stdout.on('data', d => {
    buf += d; let i;
    while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); for (const w of waiters.slice()) w(l); }
  });
  const send = t => c.stdin.write(t + '\n');
  const until = pred => new Promise(res => { const w = l => { if (pred(l)) { waiters = waiters.filter(x => x !== w); res(l); } }; waiters.push(w); });
  return {
    async init() { send('uci'); await until(l => l === 'uciok'); send('isready'); await until(l => l === 'readyok'); return Date.now() - t0; },
    async go(fen, { depth = 8, skill = 20, c960 = false, movetime } = {}) {
      send(`setoption name UCI_Chess960 value ${c960}`); send(`setoption name Skill Level value ${skill}`);
      send('position fen ' + fen); send('go depth ' + depth + (movetime ? ' movetime ' + movetime : ''));
      let score = null; const onInfo = l => { const m = l.match(/ score (cp|mate) (-?\d+)(?! (lower|upper)bound)/); if (m && / multipv 1 | depth /.test(l)) score = m[1] === 'cp' ? { cp: +m[2] } : { mate: +m[2] }; return false; };
      waiters.push(onInfo);
      const l = await until(x => x.startsWith('bestmove'));
      waiters = waiters.filter(x => x !== onInfo);
      return { best: l.split(' ')[1], score };
    },
    quit() { c.kill(); },
  };
}

(async () => {
  // FEN de la posición inicial, y después de 1.e4
  let s = E.newGame(['Blanco', 'Negro'], { layout: 'duo', rules: 'classic' });
  ok(E.toFen(s) === 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'FEN de la posición inicial');
  s = E.applyMove(s, E.fromUci(s, 'e2e4').mv);
  ok(E.toFen(s) === 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1', 'FEN después de 1.e4 (captura al paso posible en e3)');
  ok(s.sans[0] === 'e4' && s.ucis[0] === 'e2e4' && s.fens.length === 2, 'registro de la partida: notación, UCI y posiciones');
  for (const u of ['g8f6', 'g1f3', 'e7e5', 'f1c4', 'f8c5', 'e1g1']) s = E.applyMove(s, E.fromUci(s, u).mv);
  ok(s.sans.join(' ') === 'e4 Nf6 Nf3 e5 Bc4 Bc5 O-O' && E.toFen(s).split(' ')[2] === 'kq', 'notación algebraica en inglés y enroque: pierde los derechos de las blancas');
  // Mate del loco con notación
  let f = E.newGame(['B', 'N'], { layout: 'duo', rules: 'classic' });
  for (const u of ['f2f3', 'e7e5', 'g2g4', 'd8h4']) f = E.applyMove(f, E.fromUci(f, u).mv);
  ok(f.sans[3] === 'Qh4#' && f.winner === 2, 'mate del loco: Qh4# y ganan las negras');

  const sf = startSF();
  const loadMs = await sf.init();
  ok(loadMs < 3000, `Stockfish 19 lite carga en Node en ${loadMs} ms`);
  // Mate en 1 que Stockfish tiene que encontrar, convertido a jugada del juego
  let m = E.newGame(['B', 'N'], { layout: 'duo', rules: 'classic' });
  for (const u of ['f2f3', 'e7e5', 'g2g4']) m = E.applyMove(m, E.fromUci(m, u).mv);
  let r = await sf.go(E.toFen(m), { depth: 6 });
  ok(r.best === 'd8h4' && r.score && r.score.mate === 1, `Stockfish encuentra el mate en 1 (${r.best}, mate ${r.score && r.score.mate})`);
  const mm = E.fromUci(m, r.best); m = E.applyMove(m, mm.mv, mm.promo);
  ok(E.isOver(m) && m.winner === 2, 'la jugada de Stockfish termina la partida en el juego');

  // Partidas completas Stockfish contra Stockfish, con nivel bajo y profundidad corta: cada jugada propuesta tiene que ser legal en el juego.
  const games = [{ c960: null, n: 8 }, { c960: 'same', n: 4 }, { c960: 'mixed', n: 4 }];
  let plies = 0, illegal = 0, ends = {}, promos = 0, castles = 0, eps = 0;
  const t0 = Date.now();
  for (const g of games) for (let k = 0; k < g.n; k++) {
    let st = E.newGame(['B', 'N'], { layout: 'duo', rules: 'classic', c960: g.c960, rand: rnd });
    while (!E.isOver(st) && st.moveNo < 300) {
      const res = await sf.go(E.toFen(st), { depth: 1 + Math.floor(rnd() * 3), skill: Math.floor(rnd() * 21), c960: !!g.c960 });
      const x = E.fromUci(st, res.best);
      if (!x) { illegal++; console.log('  ilegal:', res.best, E.toFen(st)); break; }
      if (x.mv.promo) promos++; if (x.mv.castle) castles++; if (x.mv.ep) eps++;
      st = E.applyMove(st, x.mv, x.promo); plies++;
    }
    const why = st.winner !== null && st.winner !== undefined ? 'mate' : st.drawReason || 'límite de 300';
    ends[why] = (ends[why] || 0) + 1;
    // la cantidad de jugadas legales del juego coincide con la de Stockfish en la posición final (perft 1 por "go perft 1")
  }
  ok(illegal === 0, `${plies} jugadas de Stockfish en 16 partidas (8 clásicas, 8 en 960): todas legales en el juego (${castles} enroques, ${promos} coronaciones, ${eps} capturas al paso)`);
  console.log('  finales:', JSON.stringify(ends), `· ${((Date.now() - t0) / 1000).toFixed(1)} s`);

  // Perft 1: el número de jugadas legales del juego coincide con el de Stockfish en posiciones al azar de partidas jugadas
  let perftOk = 0, perftN = 0;
  // (perft se calcula con un proceso aparte para no mezclar salidas)
  const sf2 = spawn(process.execPath, [ENGINE_JS], { stdio: 'pipe' });
  let out = ''; sf2.stdout.on('data', d => out += d);
  const cmds = ['uci'], fens = [], counts = [];
  // posición con captura al paso disponible: 1.e4 a6 2.e5 d5 (exd6 a.p.)
  let epPos = E.newGame(['B', 'N'], { layout: 'duo', rules: 'classic' });
  for (const u of ['e2e4', 'a7a6', 'e4e5', 'd7d5']) epPos = E.applyMove(epPos, E.fromUci(epPos, u).mv);
  ok(E.fromUci(epPos, 'e5d6') && E.fromUci(epPos, 'e5d6').mv.ep && E.toFen(epPos).split(' ')[3] === 'd6', 'captura al paso: e5xd6 legal y FEN con d6');
  fens.push(E.toFen(epPos)); counts.push(E.allLegal(epPos, 0).length); cmds.push('setoption name UCI_Chess960 value false', 'position fen ' + E.toFen(epPos), 'go perft 1');
  for (let k = 0; k < 40; k++) {
    let st = E.newGame(['B', 'N'], { layout: 'duo', rules: 'classic', c960: k % 2 ? 'mixed' : null, rand: rnd });
    const n = Math.floor(rnd() * 60);
    for (let i = 0; i < n && !E.isOver(st); i++) { const all = E.allLegal(st, st.turn); const mv = all[Math.floor(rnd() * all.length)]; st = E.applyMove(st, mv, mv.promo ? 'Q' : undefined); }
    if (E.isOver(st)) continue;
    fens.push(E.toFen(st)); counts.push(E.allLegal(st, st.turn).reduce((a, m) => a + (m.promo ? 4 : 1), 0)); // Stockfish cuenta cada pieza de coronación por separado
    cmds.push(`setoption name UCI_Chess960 value ${k % 2 === 1}`, 'position fen ' + E.toFen(st), 'go perft 1');
  }
  cmds.push('isready');
  sf2.stdin.write(cmds.join('\n') + '\n');
  await new Promise(res => { const iv = setInterval(() => { if (out.includes('readyok')) { clearInterval(iv); res(); } }, 50); });
  sf2.kill();
  const nodes = [...out.matchAll(/Nodes searched: (\d+)/g)].map(x => +x[1]);
  nodes.forEach((n, i) => { perftN++; if (n === counts[i]) perftOk++; else console.log('  perft distinto:', fens[i], 'juego', counts[i], 'stockfish', n); });
  ok(perftN === fens.length && perftOk === perftN, `cantidad de jugadas legales igual a la de Stockfish en ${perftOk}/${perftN} posiciones al azar (clásicas y 960)`);

  // Análisis: un error grave conocido. 1.e4 e5 2.Qh5 Nc6 3.Bc4 Nf6?? 4.Qxf7#
  let a = E.newGame(['B', 'N'], { layout: 'duo', rules: 'classic' });
  for (const u of ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4', 'g8f6', 'h5f7']) a = E.applyMove(a, E.fromUci(a, u).mv);
  ok(a.winner === 0 && a.sans.join(' ') === 'e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7#', 'partida de prueba: mate pastor');
  const ta = Date.now(), evals = [], bests = [];
  for (let i = 0; i < a.fens.length; i++) {
    const fen = a.fens[i], wtm = fen.split(' ')[1] === 'w';
    const res = await sf.go(fen, { depth: 12 });
    const score = res.score || { mate: 0 };
    evals.push(E.ANALYSIS.whiteCp(res.best === '(none)' ? { mate: 0 } : score, wtm));
    bests.push(res.best === '(none)' ? null : res.best);
  }
  const rev = E.ANALYSIS.review(evals, a.ucis, bests);
  ok(rev.moves[5].kind === 'blunder' && ['g7g6', 'd8e7', 'd8f6'].includes(rev.moves[5].best), `Nf6 es error grave; Stockfish propone una defensa de f7 (${rev.moves[5].best}), caída ${rev.moves[5].loss.toFixed(1)} puntos`);
  ok(rev.moves[6].kind === null && rev.sum[2].blunder >= 1 && rev.sum[0].blunder === 0, 'Qxf7# no se marca; el resumen cuenta el error de las negras');
  ok(rev.sum[0].accuracy > rev.sum[2].accuracy, `precisión: blancas ${rev.sum[0].accuracy.toFixed(0)}%, negras ${rev.sum[2].accuracy.toFixed(0)}%`);
  console.log(`  análisis de ${a.fens.length} posiciones a profundidad 12: ${Date.now() - ta} ms`);
  // Clasificación por umbrales de lichess
  ok(E.ANALYSIS.classify(4.9) === null && E.ANALYSIS.classify(5) === 'inaccuracy' && E.ANALYSIS.classify(10) === 'mistake' && E.ANALYSIS.classify(15) === 'blunder', 'umbrales: 5, 10 y 15 puntos de porcentaje de victoria');
  ok(Math.abs(E.ANALYSIS.winPct(0) - 50) < 1e-9 && E.ANALYSIS.winPct(5000) === E.ANALYSIS.winPct(1000), 'porcentaje de victoria: 50 en 0 y límite en ±1000');
  // Dice Chess (v9.0): posiciones con peones en la primera fila, más de 8 peones y ejércitos raros. Stockfish 19 se cierra
  // con esas posiciones, así que el juego le manda la adaptada (E.sfFen). No tiene que cerrarse nunca, y sus jugadas tienen
  // que valer, salvo las que dan jaque en la primera jugada o que pasan por un peón sacado (las cambia el juego por una propia).
  {
    const D = E.dice; let asked = 0, accepted = 0, replaced = 0, skipped = 0, approx = 0, games = 0;
    for (let g = 0; g < 14; g++) {
      const forms = [0, 1].map(k => { const f = D.auto(4 + Math.floor(rnd() * 21), rnd);
        if (g % 3 === 0) { for (let j = 0; j < 16; j++) if (!f[j]) f[j] = 'P'; } // ejército de peones (hasta 15)
        else if (rnd() < .6) for (const j of [0, 1, 2, 5, 6, 7]) if (!f[j] && rnd() < .5) f[j] = 'P';
        return f; });
      let st = E.newGame(['B', 'N'], { layout: 'duo', rules: 'classic', dice: { forms } }); games++;
      for (let ply = 0; ply < 16 && !E.isOver(st); ply++) {
        let mv;
        const sfp = E.sfFen(E.toFen(st));
        if (!sfp) skipped++;
        else {
          asked++; if (sfp.approx) approx++;
          const r = await sf.go(sfp.fen, { depth: 5 });
          const x = r.best && r.best !== '(none)' ? E.fromUci(st, r.best) : null;
          if (x) { accepted++; mv = x; } else if (sfp.approx || (st.dmoved && !st.dmoved[st.turn])) replaced++;
          else ok(false, `Dice Chess: Stockfish propuso ${r.best} en ${E.toFen(st)}`);
        }
        if (!mv) { const ms = E.allLegal(st, st.turn); if (!ms.length) break; const m = ms[Math.floor(rnd() * ms.length)]; mv = { mv: m, promo: m.promo ? 'Q' : null }; }
        st = E.applyMove(st, mv.mv, mv.promo);
      }
    }
    ok(asked > 100 && accepted + replaced === asked && accepted > asked * 0.7, `Dice Chess: ${games} partidas, ${asked} posiciones a Stockfish (${approx} adaptadas), ${accepted} jugadas aceptadas, ${replaced} cambiadas por una propia, ${skipped} no mandadas; Stockfish no se cerró`);
    ok(E.sfFen('4k3/8/8/8/8/PPPPPPPP/PPPPPPP1/P3K3 w - - 0 1').fen === '4k3/8/8/8/8/PPPPPPPP/8/4K3 w - - 0 1', 'adaptación: saca los peones de la primera fila y los que sobran de 8 (los menos avanzados)');
    ok(E.sfFen('k7/8/8/8/8/8/8/R3K3 w - - 0 1') === null && E.sfFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1').approx === false, 'con el rey a tiro no se manda; la posición normal va tal cual');
  }
  sf.quit();
  console.log(fails ? `${fails} FALLAS` : 'Todo OK');
  process.exit(fails ? 1 : 0);
})();
