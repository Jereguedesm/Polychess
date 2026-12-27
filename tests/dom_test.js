// Prueba de la interfaz con jsdom. Uso: node dom_test.js <html> (desde una carpeta con jsdom instalado)
const fs = require('fs');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const html = fs.readFileSync(process.argv[2], 'utf8');
const errors = [];
const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/',
  beforeParse(w) { w.addEventListener('error', e => errors.push(e.message)); } });
const w = dom.window, d = w.document;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok  : ' : 'FAIL: ') + m); if (!c) fails++; };
const sq = (r, c) => d.querySelectorAll('#board .sq')[r * 14 + c];
const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));

ok(!d.getElementById('menu').classList.contains('hidden'), 'arranca en el menú');
ok(d.getElementById('mode3').disabled && d.getElementById('mode3').textContent.includes('Próximamente'), '3 jugadores deshabilitado como Próximamente');
ok(d.title === 'Polychess' && d.querySelector('h1').textContent === 'Polychess', 'título Polychess');
// colores: elegir Verde para Abajo y luego Azul (que ya usa Izquierda) para Abajo: se intercambian
const sw = (q, k) => d.querySelector(`#colorRows .sw[data-q="${q}"][data-k="${k}"]`);
ok(d.querySelectorAll('#colorRows .sw').length === 32, 'selector de colores con 8 colores por posición');
click(sw(0, 'verde')); click(sw(0, 'azul'));
ok(sw(0, 'azul').classList.contains('on') && sw(1, 'verde').classList.contains('on'), 'elegir un color usado intercambia colores');
click(sw(0, 'blanco')); click(sw(1, 'azul'));
ok(sw(0, 'blanco').classList.contains('on') && sw(1, 'azul').classList.contains('on'), 'vuelve a Blanco y Azul');
click(d.getElementById('btnStart'));
ok(d.getElementById('menu').classList.contains('hidden') && !d.getElementById('game').classList.contains('hidden'), 'el botón abre el juego');
ok(d.querySelectorAll('#board .sq .pc').length === 64, '64 piezas dibujadas');
ok(d.getElementById('turnWho').textContent.includes('Blanco'), 'empieza Blanco');
click(sq(12, 7));
ok(sq(12, 7).classList.contains('sel') && d.querySelectorAll('#board .sq.move').length === 2, 'al tocar un peón marca 2 jugadas');
click(sq(10, 7));
ok(sq(10, 7).querySelector('.pc') && !sq(12, 7).querySelector('.pc'), 'el peón se movió');
ok(d.getElementById('turnWho').textContent.includes('Azul'), 'turno de Azul');
ok(d.querySelectorAll('#board .edge.e1').length === 8 && d.querySelectorAll('#board .edge').length === 8 && sq(5, 0).querySelector('.edge'), 'franja de turno en el borde de Azul');
click(sq(13, 4)); ok(!sq(13, 4).classList.contains('sel'), 'no se puede tocar pieza ajena al turno');
click(sq(7, 1)); click(sq(7, 3));
click(sq(1, 6)); click(sq(3, 6));
click(sq(6, 12)); click(sq(6, 10));
ok(d.getElementById('turnWho').textContent.includes('Blanco'), 'vuelta completa, otra vez Blanco');
click(d.getElementById('btnUndo'));
ok(d.getElementById('turnWho').textContent.includes('Rojo') && sq(6, 12).querySelector('.pc'), 'deshacer devuelve la última jugada');
const saved = JSON.parse(w.localStorage.getItem('polychess_v2'));
ok(saved && saved.state.moveNo === 3, 'partida guardada en el navegador');
click(d.getElementById('btnMenu'));
ok(!d.getElementById('btnContinue').classList.contains('hidden'), 'el menú ofrece continuar');
click(d.getElementById('btnContinue'));
ok(d.getElementById('turnWho').textContent.includes('Rojo'), 'continuar retoma la partida');
// coronación con ventana de elección: forzar un estado
click(d.getElementById('btnRotate'));
const ang = () => { const m = d.getElementById('board').style.transform.match(/rotate\((-?\d+)deg\)/); return ((+m[1] % 360) + 360) % 360; };
ok(ang() === 90 && d.getElementById('btnRotate').classList.contains('on') && d.getElementById('btnRotate').getAttribute('aria-pressed') === 'true', 'giro automático: la vista va hacia Rojo (derecha)');
click(d.getElementById('btnRotate'));
ok(ang() === 90 && !d.getElementById('btnRotate').classList.contains('on'), 'al desactivar, la vista queda donde estaba y el ícono en gris');
click(d.getElementById('btnViewL')); ok(ang() === 0, 'girar 90° a la izquierda');
click(d.getElementById('btnView180')); ok(ang() === 180, 'media vuelta');
click(d.getElementById('btnViewR')); ok(ang() === 270, 'girar 90° a la derecha');
const lines = d.querySelectorAll('.pl');
ok(lines.length === 4, '4 jugadores en el panel');
ok(errors.length === 0, 'sin errores de JavaScript ' + JSON.stringify(errors));
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
