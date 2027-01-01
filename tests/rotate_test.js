// Giro automático en 1 contra 1 (v9.3, Jere 1/1: "Que se pueda activar el giro automático en las partidas 1v1 de todos los
// modos también, pero que venga apagado por default") y botones con íconos. Uso: JSDOM_PATH=... node tests/rotate_test.js index.html
const fs = require('fs');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok  : ' : 'FAIL: ') + m); if (!c) fails++; };
function page(prefs) {
  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/',
    beforeParse(w) { w.localStorage.setItem('polychess_prefs', JSON.stringify(prefs)); } });
  return dom.window;
}
const click = (w, el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
for (const [name, prefs] of [['1 contra 1 (8×8)', { players: 2, opponent: 'human', rotate: true }], ['circular de 2', { players: 2, opponent: 'human', board2: 'circ', layout2: 'circ2', rotate: true }]]) {
  const w = page(prefs), d = w.document, P = w.__polychess, $ = id => d.getElementById(id);
  click(w, $('btnWizard'));
  if (name.startsWith('circular')) click(w, d.querySelector('#wizard .vopt[data-b="circ"]'));
  click(w, $('btnStart'));
  ok(P.state.layout === (name.startsWith('circular') ? 'circ2' : 'duo'), `${name}: tablero ${P.state.layout}`);
  const rot = $('btnRotate'), tf = () => d.getElementById('board').style.transform;
  ok(!rot.classList.contains('hidden') && rot.getAttribute('aria-pressed') === 'false', `${name}: el giro automático está y arranca apagado (aunque en el menú esté activado para otros modos)`);
  ok(rot.querySelector('svg.ic') && rot.textContent.trim() === '' && /Giro automático/.test(rot.getAttribute('aria-label')) && rot.title, `${name}: el botón es un ícono con su nombre al pasar el mouse`);
  click(w, rot);
  ok(rot.getAttribute('aria-pressed') === 'true', `${name}: se activa con el botón`);
  const s = P.state, m = P.E.allLegal(s, s.turn)[0]; P.load(P.E.applyMove(s, m, 'Q'));
  // load() no aplica el giro: se usa el camino de una jugada de verdad
  const after = P.state; ok(after.turn !== s.turn, `${name}: jugó blancas`);
  w.close();
}
{ // jugada de verdad en 8×8: con el giro activado, el tablero queda del lado de negras
  const w = page({ players: 2, opponent: 'human' }), d = w.document, $ = id => d.getElementById(id);
  click(w, $('btnWizard')); click(w, $('btnStart'));
  click(w, $('btnRotate'));
  const sq = (r, c) => d.querySelectorAll('#board .sq')[r * 8 + c];
  click(w, sq(6, 4)); click(w, sq(4, 4)); // e2-e4
  ok(/rotate\(180deg\)/.test(d.getElementById('board').style.transform), '8×8: tras la jugada de blancas, el tablero mira hacia negras');
  click(w, sq(1, 4)); click(w, sq(3, 4)); // e7-e5
  ok(/rotate\(360deg\)|rotate\(0deg\)/.test(d.getElementById('board').style.transform), '8×8: y vuelve hacia blancas');
  const labels = ['btnResign', 'btnDrawOffer', 'btnUndo', 'btnMenu', 'btnViewL', 'btnView180', 'btnViewR'].map(id => $(id));
  ok(labels.every(b => b.querySelector('svg.ic') && b.getAttribute('aria-label') && b.title), 'los botones de la partida son íconos con nombre accesible');
  w.close();
}
console.log(fails ? `\n${fails} FALLAS` : '\nTodo OK');
process.exit(fails ? 1 : 0);
