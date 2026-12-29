// Interfaz contra Stockfish y análisis posterior, con el motor real (jsdom + un Worker de prueba que corre Stockfish en un proceso de Node).
// Uso: node bot_dom_test.js <html> (desde una carpeta con jsdom instalado)
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const file = process.argv[2], html = fs.readFileSync(file, 'utf8');
const ENGINE_JS = path.join(path.dirname(path.resolve(file)), 'vendor/stockfish/stockfish-19-lite-single.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok  : ' : 'FAIL: ') + m); if (!c) fails++; };
const procs = [];
let workerUrls = [], sent = [];
function makeWindow(prefs) {
  const errors = [];
  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/',
    beforeParse(w) {
      w.addEventListener('error', e => errors.push(e.message));
      if (prefs) w.localStorage.setItem('polychess_prefs', JSON.stringify(prefs));
      w.Worker = class { // corre el archivo pedido (Stockfish) en un proceso de Node y pasa los mensajes línea por línea
        constructor(url) {
          workerUrls.push(url);
          this.c = spawn(process.execPath, [path.join(path.dirname(path.resolve(file)), url)], { stdio: 'pipe' }); procs.push(this.c);
          let buf = '';
          this.c.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l && this.onmessage) this.onmessage({ data: l }); } });
        }
        postMessage(t) { sent.push(t); this.c.stdin.write(t + '\n'); }
        terminate() { this.c.kill(); }
      };
    } });
  const w = dom.window, d = w.document;
  return { w, d, errors, click: el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })), $: id => d.getElementById(id) };
}
const until = async (f, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await new Promise(r => setTimeout(r, 30)); } return false; };

(async () => {
  const P = makeWindow();
  const { d, w, click, $ } = P;
  const sq = (r, c) => d.querySelectorAll('#board .sq')[r * 8 + c];
  const st = () => w.__polychess.state;
  // Asistente: 2 jugadores, contra Stockfish, nivel 2, con blancas
  click($('btnWizard')); click($('mode2'));
  click(d.querySelector('#teamMenu [data-o="bot"]'));
  { const labels = [...d.querySelectorAll('#teamMenu .o-level option')].map(o => o.textContent);
    ok(labels.join('|') === '1 · ≈450|2 · ≈800|3 · ≈1000|4 · ≈1320|5 · ≈1600|6 · ≈1900|7 · ≈2300|8 · ≈3190', `cada nivel muestra su Elo aproximado: ${labels.join(', ')}`);
    ok(/Elo aproximado/.test(d.getElementById('teamMenu').textContent), 'una nota explica de dónde sale el Elo'); }
  ok(d.querySelector('#teamMenu .o-level') && d.querySelector('#teamMenu .o-level').value === '4', 'contra Stockfish: selector de nivel (4 por defecto)');
  const lv = d.querySelector('#teamMenu .o-level'); lv.value = '2'; lv.dispatchEvent(new w.Event('change'));
  ok(!d.querySelector('#variantMenu [data-rules]') && d.getElementById('wizSummary').textContent.includes('Reglas clásicas'), 'contra Stockfish: solo reglas clásicas, sin selector (una sola opción no se muestra)');
  ok($('btnWizOnline').classList.contains('hidden'), 'contra Stockfish: no aparece "Crear sala en línea"');
  click(d.querySelector('#wizSteps [data-step="5"]'));
  ok($('wizSummary').textContent.includes('Contra Stockfish, nivel 2') && $('wizSummary').textContent.includes('blancas'), 'el resumen dice el nivel y el color');
  click($('btnStart'));
  ok(st().opts.bot && st().opts.bot.seat === 2 && st().opts.bot.level === 2 && st().names[2] === 'Stockfish (≈800)', 'partida contra Stockfish: negras = motor, nivel 2, con su Elo en el nombre');
  ok(await until(() => workerUrls.length === 1) && workerUrls[0] === 'vendor/stockfish/stockfish-19-lite-single.js', 'el motor se carga desde vendor/ al empezar');
  click(sq(6, 4)); click(sq(4, 4));
  ok(st().moveNo === 1 && st().turn === 2 && $('turnBox').classList.contains('hidden'), 'después de e4 le toca a Stockfish (sin cartel de turno)');
  const t0 = Date.now();
  ok(await until(() => st().moveNo === 2), `Stockfish responde (${Date.now() - t0} ms)`);
  ok(st().sans.length === 2 && st().turn === 0, `jugada de Stockfish registrada: ${st().sans.join(' ')}`);
  click(sq(1, 0)); click(sq(2, 0)); // tocar una pieza negra no hace nada
  ok(st().moveNo === 2, 'no se pueden mover las piezas de Stockfish');
  click($('btnUndo'));
  ok(st().moveNo === 0 && st().turn === 0, 'deshacer vuelve hasta tu turno (deshace dos jugadas)');
  // jugar 10 jugadas propias al azar contra el motor
  for (let k = 0; k < 10 && !w.__polychess.E.isOver(st()); k++) {
    const all = w.__polychess.E.allLegal(st(), 0); const mv = all[(k * 7) % all.length];
    const n = st().moveNo; click(sq(mv.fr, mv.fc)); click(sq(mv.tr, mv.tc));
    if (!d.getElementById('promoOverlay').classList.contains('hidden')) click(d.querySelector('#promoOverlay button'));
    if (!(await until(() => st().moveNo >= n + 2 || w.__polychess.E.isOver(st())))) break;
  }
  ok(st().moveNo >= 20 || w.__polychess.E.isOver(st()), `partida contra el motor: ${st().moveNo} jugadas sin trabas`);
  ok(P.errors.length === 0, 'sin errores de JavaScript contra Stockfish');

  // Con negras: Stockfish abre solo y el tablero queda girado
  const Q = makeWindow({ players: 2, opponent: 'bot', botLevel: 1, botSide: 'black' });
  Q.click(Q.$('btnWizard')); Q.click(Q.$('btnStart'));
  ok(Q.w.__polychess.state.opts.bot.seat === 0 && Q.$('board').style.transform.includes('rotate(180deg)'), 'con negras: tu ejército abajo (tablero girado)');
  ok(await until(() => Q.w.__polychess.state.moveNo === 1), 'con negras: Stockfish juega primero solo');
  // Partida rápida contra Stockfish
  Q.click(Q.$('btnMenu')); Q.click(Q.$('btnBot'));
  ok(Q.w.__polychess.state.opts.bot && Q.w.__polychess.state.opts.rules === 'classic' && Q.w.__polychess.state.layout === 'duo', 'botón del inicio: Jugar contra Stockfish');
  // Nivel 5 (UCI_Elo 1600): fuerza limitada con la calibración de Stockfish y el reloj de la calibración (60 s + 0,6 s)
  { sent = []; const L = makeWindow({ players: 2, opponent: 'bot', botLevel: 5, botSide: 'black' });
    L.click(L.$('btnWizard')); L.click(L.$('btnStart')); const t5 = Date.now();
    ok(await until(() => L.w.__polychess.state.moveNo === 1), `nivel 5 (1600): Stockfish juega (${Date.now() - t5} ms)`);
    ok(sent.includes('setoption name UCI_LimitStrength value true') && sent.includes('setoption name UCI_Elo value 1600') && sent.some(t => /^go wtime 60000 btime 60000 winc 600 binc 600$/.test(t)),
      'nivel 5: UCI_LimitStrength + UCI_Elo 1600, con reloj de 60 s + 0,6 s');
    ok(L.w.__polychess.state.names[0] === 'Stockfish (≈1600)', 'nivel 5: el nombre muestra el Elo'); }


  // Análisis: partida de dos personas, mate del loco, y análisis al final
  const A = makeWindow({ players: 2, opponent: 'human' });
  const s8 = (r, c) => A.d.querySelectorAll('#board .sq')[r * 8 + c];
  A.click(A.$('btnWizard')); A.click(A.$('btnStart'));
  for (const [a, b, c, e] of [[6, 5, 5, 5], [1, 4, 3, 4], [6, 6, 4, 6], [0, 3, 4, 7]]) { A.click(s8(a, b)); A.click(s8(c, e)); }
  ok(!A.$('winOverlay').classList.contains('hidden') && !A.$('btnAnalyze').classList.contains('hidden'), 'al terminar aparece "Analizar la partida"');
  A.click(A.$('btnAnalyze'));
  const ta = Date.now();
  ok(await until(() => A.$('anaStatus').textContent.startsWith('Listo'), 60000), `análisis terminado: ${A.$('anaStatus').textContent} (${Date.now() - ta} ms)`);
  const moves = [...A.d.querySelectorAll('#moveList [data-ply]')];
  const tx = moves.map(b => b.textContent);
  ok(tx.length === 4 && tx[1] === 'e5' && tx[2] === 'g4??' && tx[3] === 'Qh4#', `jugadas con marcas (g4 error grave, el mate sin marca): ${tx.join(' ')}`);
  ok(A.$('anaSum').textContent.includes('Errores graves') && /Precisión/.test(A.$('anaSum').textContent), 'resumen por jugador con errores y precisión');
  ok(A.d.querySelectorAll('#evalGraph path').length === 1 && A.d.querySelectorAll('#evalGraph circle').length >= 1, 'gráfico de evaluación con el error grave marcado');
  A.click(moves[2]);
  ok(/^([+−](\d+\.\d|M\d+)|Mate)$/.test(A.$('anaInfo').textContent.trim()), `debajo solo la evaluación, sin texto (Jere): "${A.$('anaInfo').textContent.trim()}"`);
  ok(A.d.querySelectorAll('#miniBoard .sq').length === 64 && A.d.querySelectorAll('#miniBoard .pc').length === 32 && A.d.querySelectorAll('#miniArrow line').length === 1, 'tablero chico de la posición con la flecha de la mejor jugada');
  A.click(A.$('btnAnaPrev')); A.click(A.$('btnAnaPrev'));
  ok(A.d.querySelector('#moveList .cur') === null || A.d.querySelector('#moveList .cur').dataset.ply === '1', 'flechas para recorrer la partida');
  const key = k => A.d.dispatchEvent(new A.w.KeyboardEvent('keydown', { key: k, bubbles: true }));
  key('End'); ok(A.d.querySelector('#moveList .cur').dataset.ply === '4' && A.$('btnAnaNext').disabled, 'teclado: Fin va a la última posición y desactiva ▶');
  key('ArrowLeft'); ok(A.d.querySelector('#moveList .cur').dataset.ply === '3', 'teclado: ← retrocede una jugada');
  A.click(A.$('btnAnaFirst')); ok(A.d.querySelector('#moveList .cur') === null && A.$('btnAnaPrev').disabled, '⏮ vuelve a la posición inicial');
  ok(!A.d.querySelector('#anaOverlay .btn') && A.d.querySelectorAll('#anaOverlay .navbtn').length === 4, 'botones chicos: ⏮ ◀ ▶ ⏭ y ✕ para cerrar');
  A.click(A.$('btnAnaClose'));
  ok(A.$('anaOverlay').classList.contains('hidden') && !A.$('winOverlay').classList.contains('hidden'), 'cerrar el análisis vuelve al resultado');
  ok(A.errors.length === 0 && Q.errors.length === 0, 'sin errores de JavaScript en el análisis');
  procs.forEach(c => c.kill());
  console.log(fails ? `${fails} FALLAS` : 'Todo OK');
  process.exit(fails ? 1 : 0);
})();
