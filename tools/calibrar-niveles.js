// Mide la fuerza de una configuración de Stockfish contra otra, jugando partidas completas (motor real, en Node).
// Uso: node tools/calibrar-niveles.js '<jugador A en JSON>' '<jugador B en JSON>' <partidas> [semilla]
// Jugador: {"elo":1320} (UCI_LimitStrength + UCI_Elo), {"skill":0,"depth":1,"rnd":0.25} (jugada al azar con probabilidad rnd),
//          "tc":[segundos, incremento] reloj virtual (si no, "ms" por jugada). Las aperturas se juegan de a pares con colores invertidos.
// Imprime una línea JSON: { a, b, games, w, d, l, score, elo } con elo = diferencia estimada de A sobre B.
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const E = new Function(html.split('// ===================== ENGINE START =====================')[1].split('// ===================== ENGINE END =====================')[0] + '; return Engine;')();
const ENGINE_JS = path.join(ROOT, 'vendor/stockfish/stockfish-19-lite-single.js');
const [A, B] = [JSON.parse(process.argv[2]), JSON.parse(process.argv[3])], N = +process.argv[4] || 20;
let seed = +process.argv[5] || 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function startSF() {
  const c = spawn(process.execPath, [ENGINE_JS], { stdio: 'pipe' });
  let buf = '', waiters = [];
  c.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); for (const w of waiters.slice()) w(l); } });
  const send = t => c.stdin.write(t + '\n');
  const until = pred => new Promise(res => { const w = l => { if (pred(l)) { waiters = waiters.filter(x => x !== w); res(l); } }; waiters.push(w); });
  return { send, until, async init() { send('uci'); await until(l => l === 'uciok'); send('isready'); await until(l => l === 'readyok'); }, quit() { c.kill(); } };
}
async function setup(sf, p) {
  sf.send(`setoption name UCI_LimitStrength value ${!!p.elo}`);
  if (p.elo) sf.send(`setoption name UCI_Elo value ${p.elo}`);
  sf.send(`setoption name Skill Level value ${p.elo ? 20 : (p.skill === undefined ? 20 : p.skill)}`);
  sf.send('ucinewgame'); sf.send('isready'); await sf.until(l => l === 'readyok');
}
const allMoves = st => E.allLegal(st, st.turn);
async function pick(sf, p, st, clock) {
  if (p.rnd && rnd() < p.rnd) { const ms = allMoves(st); const mv = ms[Math.floor(rnd() * ms.length)]; return { mv, promo: mv.promo ? 'Q' : undefined }; }
  sf.send('position fen ' + E.toFen(st));
  const t0 = Date.now();
  if (p.tc) { const w = st.turn === 0; sf.send(`go wtime ${clock[0]} btime ${clock[1]} winc ${p.tc[1] * 1000} binc ${p.tc[1] * 1000}`); }
  else sf.send(p.depth ? `go depth ${p.depth}${p.ms ? ' movetime ' + p.ms : ''}` : `go movetime ${p.ms || 100}`);
  const l = await sf.until(x => x.startsWith('bestmove'));
  if (p.tc) { const k = st.turn === 0 ? 0 : 1; clock[k] = Math.max(50, clock[k] - (Date.now() - t0) + p.tc[1] * 1000); }
  return E.fromUci(st, l.split(' ')[1]);
}
(async () => {
  const sa = startSF(), sb = startSF(); await sa.init(); await sb.init();
  let w = 0, d = 0, l = 0;
  for (let g = 0; g < N; g++) {
    // apertura: 4 jugadas al azar sorteadas por par de partidas, para variar sin desequilibrar (el par las juega con colores invertidos)
    if (g % 2 === 0) { var opening = []; let s = E.newGame(['B', 'N'], { layout: 'duo', rules: 'classic' }); for (let k = 0; k < 4; k++) { const ms = allMoves(s); const mv = ms[Math.floor(rnd() * ms.length)]; opening.push(mv); s = E.applyMove(s, mv); } }
    let st = E.newGame(['B', 'N'], { layout: 'duo', rules: 'classic' });
    for (const mv of opening) st = E.applyMove(st, E.legalMoves(st, mv.fr, mv.fc).find(m => m.tr === mv.tr && m.tc === mv.tc));
    const aWhite = g % 2 === 0, white = aWhite ? [sa, A] : [sb, B], black = aWhite ? [sb, B] : [sa, A];
    await setup(sa, A); await setup(sb, B);
    const clock = [(white[1].tc ? white[1].tc[0] : 0) * 1000, (black[1].tc ? black[1].tc[0] : 0) * 1000];
    let plies = 0;
    while (!E.isOver(st) && plies < 400) {
      const [sf, p] = st.turn === 0 ? white : black;
      const x = await pick(sf, p, st, clock);
      if (!x) break;
      st = E.applyMove(st, x.mv, x.promo); plies++;
    }
    const winnerSeat = E.isOver(st) ? st.winner : null; // 0 = blancas, 2 = negras, null = tablas
    if (winnerSeat === null) d++; else if ((winnerSeat === 0) === aWhite) w++; else l++;
  }
  sa.quit(); sb.quit();
  const score = (w + d / 2) / N, s = Math.min(Math.max(score, 0.5 / N), 1 - 0.5 / N);
  console.log(JSON.stringify({ a: A, b: B, games: N, w, d, l, score: +score.toFixed(3), elo: Math.round(-400 * Math.log10(1 / s - 1)) }));
  process.exit(0);
})();
