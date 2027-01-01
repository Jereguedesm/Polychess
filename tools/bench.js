// Medición de rendimiento del motor (informe de optimización). Uso: node tools/bench.js index.html [--json]
// Mismas partidas en cada corrida (azar con semilla), mediana de 5 repeticiones. Mide lo que hace el navegador en cada jugada
// y lo que hace el servidor de salas por jugada (aplicar la jugada y armar el mensaje para cada jugador).
const fs = require('fs'), { performance } = require('perf_hooks');
const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
const src = html.split('// ===================== ENGINE START =====================')[1].split('// ===================== ENGINE END =====================')[0];
const E = new Function(src + '; return Engine;')();
const med = a => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const MODES = [
  ['duo', '1 contra 1 (8×8)', { layout: 'duo', rules: 'classic' }],
  ['cross', '4 todos contra todos (cruz)', { layout: 'cross' }],
  ['teams', '2 contra 2 con niebla', { layout: 'cross', variant: 'teams', fog: true }],
  ['tri', '3 en hexágono', { layout: 'tri' }],
  ['circ4', 'circular de 4', { layout: 'circ4' }],
  ['codo', 'codo a codo', { layout: 'codo', variant: 'teams' }],
  ['dobles', 'Dobles', { layout: 'dobles', variant: 'teams' }],
];
// Partida al azar de hasta N jugadas; devuelve los estados (para medir con posiciones reales de partida)
function playout(opts, n, seed) {
  const r = rng(seed); let st = E.newGame(null, { ...opts, rand: r }); const states = [st];
  for (let i = 0; i < n && !E.isOver(st); i++) {
    const ms = E.allLegal(st, st.turn);
    if (!ms.length) { const p = E.passTurn(st); if (!p) break; st = p; states.push(st); continue; }
    // preferir capturas a veces, para que las partidas avancen
    const caps = ms.filter(m => m.cap), pool = caps.length && r() < .3 ? caps : ms;
    const m = pool[Math.floor(r() * pool.length)];
    st = E.applyMove(st, m, m.promo ? 'Q' : null); states.push(st);
  }
  return states;
}
const out = {};
for (const [k, name, opts] of MODES) {
  const runs = { ply: [], legal: [], apply: [], apply200: [], fog: [], bytes: 0, plies: 0 };
  for (let rep = 0; rep < 5; rep++) {
    const t0 = performance.now();
    const states = playout(opts, 300, 12345 + rep);
    const tot = performance.now() - t0;
    runs.ply.push(tot / (states.length - 1));
    runs.plies = states.length - 1;
    // generar todas las jugadas de quien mueve (lo que hace la página al tocar piezas y el bot en cada jugada)
    const sample = states.filter((_, i) => i % 5 === 0);
    let t1 = performance.now(); for (const s of sample) E.allLegal(s, s.turn); runs.legal.push((performance.now() - t1) / sample.length);
    // aplicar una jugada en la posición 200 (o la última): el costo crece con el largo de la partida
    const late = states[Math.min(200, states.length - 2)];
    const mv = E.allLegal(late, late.turn)[0];
    if (mv) { t1 = performance.now(); for (let i = 0; i < 50; i++) E.applyMove(late, mv, mv.promo ? 'Q' : null); runs.apply200.push((performance.now() - t1) / 50); }
    const early = states[1]; const mv0 = E.allLegal(early, early.turn)[0];
    t1 = performance.now(); for (let i = 0; i < 200; i++) E.applyMove(early, mv0, mv0.promo ? 'Q' : null); runs.apply.push((performance.now() - t1) / 200);
    // mensaje del servidor a cada jugador (vista con niebla si corresponde) en la jugada 200
    const teams = late.players.length === 4 ? [0, 1] : [-1];
    t1 = performance.now(); let bytes = 0;
    for (let i = 0; i < 20; i++) for (const t of (late.opts.fog ? teams : [-1])) bytes = JSON.stringify(E.fogView(late, t)).length;
    runs.fog.push((performance.now() - t1) / 20);
    runs.bytes = bytes;
  }
  out[k] = { name, plies: runs.plies, msPerPly: med(runs.ply), legalUs: med(runs.legal) * 1000, applyUs: med(runs.apply) * 1000, apply200Us: med(runs.apply200) * 1000, viewUs: med(runs.fog) * 1000, msgBytes: runs.bytes };
}
if (process.argv.includes('--json')) console.log(JSON.stringify(out));
else for (const [k, v] of Object.entries(out)) console.log(`${v.name.padEnd(28)} ${v.plies} jugadas | por jugada ${v.msPerPly.toFixed(2)} ms | todas las jugadas ${v.legalUs.toFixed(0)} µs | aplicar al inicio ${v.applyUs.toFixed(0)} µs, en la 200 ${v.apply200Us.toFixed(0)} µs | mensaje ${v.viewUs.toFixed(0)} µs, ${v.msgBytes} B`);
