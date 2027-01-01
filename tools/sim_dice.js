// Simulación de Dice Chess (Jere, 1/1: "Simulalo, es bueno trabajar con datos"): con las reglas actuales (3 dados, juega con
// blancas quien gastó menos, sin capturar ni dar jaque al rey en la primera jugada), ¿cuántas veces blancas tiene una
// captura que gana material en su primera jugada, y de cuánto? Usa el motor real del juego (index.html) y no cambia reglas.
// Uso: node tools/sim_dice.js [index.html] [partidas por combinación=4000] [--json]
const fs = require('fs');
const html = fs.readFileSync(process.argv[2] && !/^\d/.test(process.argv[2]) ? process.argv[2] : 'index.html', 'utf8');
const N = +(process.argv.find(a => /^\d+$/.test(a)) || 4000);
const src = html.split('// ===================== ENGINE START =====================')[1].split('// ===================== ENGINE END =====================')[0];
const E = new Function(src + '; return Engine;')(), D = E.dice, V = D.COST;
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
E.newGame(null, { layout: 'duo' }); // deja el motor en el tablero de 8×8
// casilla j de la formación (0-7 primera fila a→h, 8-15 segunda fila) en el tablero, armada como blancas
const sqW = j => [j < 8 ? 7 : 6, j % 8];
const ALIVE = [true, false, true, false];
// valor de las piezas propias sin defensa, mirando solo el propio ejército (la formación rival está tapada durante la compra)
function undefendedValue(f) {
  const board = new Array(64).fill(null);
  f.forEach((t, j) => { if (t) { const [r, c] = sqW(j); board[r * 8 + c] = { p: 0, t, m: false }; } });
  let v = 0;
  f.forEach((t, j) => { if (t && t !== 'K') { const [r, c] = sqW(j); if (!E.isAttacked(board, ALIVE, r, c, 2)) v += V[t]; } });
  return v;
}
// ---- políticas de compra y formación ----
const POL = {
  azar: (b, r) => D.random(b, r), // el botón "Al azar"
  auto: (b, r) => D.auto(b, r), // la que arma Stockfish
  grandes: (b, r) => { // piezas grandes sin peones: primera fila primero, lo que no entra a la segunda
    const f = D.form(), buy = []; let left = b;
    for (const t of ['Q', 'R', 'R', 'B', 'N', 'B', 'N', 'R', 'Q']) if (V[t] <= left && buy.length < 15) { buy.push(t); left -= V[t]; }
    while (left >= 3 && buy.length < 15) { const t = r() < .5 ? 'B' : 'N'; buy.push(t); left -= 3; }
    const back = [3, 5, 2, 6, 1, 7, 0].sort(() => r() - .5), front = [8, 9, 10, 11, 12, 13, 14, 15].sort(() => r() - .5), slots = back.concat(front);
    buy.forEach((t, i) => { if (i < slots.length) f[slots[i]] = t; });
    return f;
  },
  sensata: (b, r) => { // compra equilibrada (como la automática) y busca la ubicación con menos piezas sin defender
    const base = D.auto(b, r), pieces = base.filter(t => t && t !== 'K');
    let best = null, bestV = Infinity;
    for (let k = 0; k < 160; k++) {
      const f = new Array(16).fill(null), kj = 1 + Math.floor(r() * 6); f[kj] = 'K';
      const free = [...Array(16).keys()].filter(j => j !== kj).sort(() => r() - .5);
      // los peones van sobre todo a la segunda fila, delante de las piezas
      const ps = pieces.slice().sort((x, y) => (x === 'P') - (y === 'P'));
      const frontFree = free.filter(j => j >= 8), backFree = free.filter(j => j < 8);
      for (const t of ps) { const pool = t === 'P' ? (frontFree.length ? frontFree : backFree) : (backFree.length ? backFree : frontFree); f[pool.pop()] = t; }
      const v = undefendedValue(f);
      if (v < bestV) { bestV = v; best = f; if (v === 0) break; }
    }
    return best;
  },
};
const NAMES = Object.keys(POL);
// ---- primera jugada: mejor ganancia de material con una sola captura (si la pieza que captura puede ser recapturada, se descuenta) ----
function bestGain(st, q) {
  const opp = q === 0 ? 2 : 0; let best = { gain: 0, cap: 0, free: 0, mv: null };
  for (const m of E.allLegal(st, q)) {
    const x = st.board[m.tr * 8 + m.tc]; if (!x || x.p !== opp || x.t === 'K' || m.castle) continue;
    const mover = st.board[m.fr * 8 + m.fc], s1 = E.applyMove({ ...st, turn: q }, m, 'Q');
    const recap = E.allLegal({ ...s1, turn: opp }, opp).some(n => n.tr === m.tr && n.tc === m.tc);
    const gain = V[x.t] - (recap ? V[mover.t] || 0 : 0);
    if (gain > best.gain || (gain === best.gain && !recap && !best.free)) best = { gain, cap: V[x.t], free: Math.max(best.free, recap ? 0 : V[x.t]), mv: m };
    if (!recap && V[x.t] > best.free) best.free = Math.max(best.free, V[x.t]);
  }
  return best;
}
function game(pa, pb, r) {
  const buy = D.buy([0, 2], r, 1); D.reveal(buy, 0, true, 1); D.reveal(buy, 2, true, 1);
  const ba = D.sum(buy.roll[0]), bb = D.sum(buy.roll[2]);
  D.setForm(buy, 0, POL[pa](ba, r), true); D.setForm(buy, 2, POL[pb](bb, r), true);
  const fin = D.finish(buy, r), st = E.newGame(null, { layout: 'duo', rules: 'classic', dice: fin });
  const wPol = fin.white === 0 ? pa : pb, [sw, sb] = fin.info.spent;
  const w = bestGain(st, 0), bHyp = bestGain({ ...st, turn: 2 }, 2); // negras, si empezara ella (misma posición)
  // primera jugada real de negras, después de una primera jugada prudente de blancas
  // blancas prudente: elige la jugada que maximiza lo que gana menos lo mejor que puede ganar negras en la respuesta (2 jugadas)
  let bestMv = null, bestScore = -Infinity, bAfter = { gain: 0 };
  for (const m of E.allLegal(st, 0)) {
    const x = st.board[m.tr * 8 + m.tc], s1 = E.applyMove(st, m, 'Q'), rep = bestGain(s1, 2);
    const score = (x && x.p === 2 ? V[x.t] : 0) - rep.gain + r() * 0.01;
    if (score > bestScore) { bestScore = score; bestMv = m; bAfter = rep; }
  }
  const b = bestMv ? bAfter : { gain: 0 };
  return { wPol, sw, sb, w, bHyp, b };
}
const res = {}, t0 = Date.now();
for (const pa of NAMES) for (const pb of NAMES) {
  if (NAMES.indexOf(pb) < NAMES.indexOf(pa)) continue; // cada par una vez (los lugares se sortean igual)
  const r = rng(1000 + NAMES.indexOf(pa) * 10 + NAMES.indexOf(pb));
  const acc = {};
  for (let i = 0; i < N; i++) {
    const g = game(pa, pb, r), key = pa === pb ? `${pa} vs ${pa}` : `blancas ${g.wPol} vs negras ${g.wPol === pa ? pb : pa}`;
    const a = acc[key] || (acc[key] = { n: 0, wGain: 0, wFree: 0, wGainSum: 0, dist: { 1: 0, 3: 0, 5: 0, 9: 0 }, flip: 0, bGain: 0, bGainSum: 0, hGain: 0, hGainSum: 0, gap: 0 });
    a.n++; a.gap += g.sb - g.sw;
    if (g.w.gain > 0) { a.wGain++; a.wGainSum += g.w.gain; if (g.sw + g.w.gain > g.sb && g.sw <= g.sb) a.flip++; }
    if (g.w.free > 0) { a.wFree++; a.dist[g.w.free]++; }
    if (g.b.gain > 0) { a.bGain++; a.bGainSum += g.b.gain; }
    if (g.bHyp.gain > 0) { a.hGain++; a.hGainSum += g.bHyp.gain; }
  }
  Object.assign(res, acc);
}
const pct = (x, n) => (100 * x / n).toFixed(1) + ' %';
const rows = Object.entries(res).filter(([, a]) => a.n >= N * 0.05).sort((x, y) => x[0].localeCompare(y[0])).map(([k, a]) => ({ k, n: a.n,
  gap: (a.gap / a.n).toFixed(1), wGain: pct(a.wGain, a.n), wGainAvg: a.wGain ? (a.wGainSum / a.wGain).toFixed(1) : '0', wFree: pct(a.wFree, a.n),
  dist: [1, 3, 5, 9].map(v => `${v}:${pct(a.dist[v], a.n)}`).join(' '), flip: pct(a.flip, a.n), bGain: pct(a.bGain, a.n), bGainAvg: a.bGain ? (a.bGainSum / a.bGain).toFixed(1) : '0', hGain: pct(a.hGain, a.n), hGainAvg: a.hGain ? (a.hGainSum / a.hGain).toFixed(1) : '0' }));
if (process.argv.includes('--json')) console.log(JSON.stringify({ N, rows }));
else { for (const x of rows) console.log(JSON.stringify(x)); console.log(`(${((Date.now() - t0) / 1000).toFixed(0)} s)`); }
