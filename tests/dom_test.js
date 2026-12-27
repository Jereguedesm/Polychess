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
ok(d.querySelector('#gameOptsMenu .o-check').checked && !d.querySelector('#gameOptsMenu .o-pass').checked, 'opciones por defecto: aviso sí, pasar no');
// colores: elegir Verde para Abajo y luego Azul (que ya usa Izquierda) para Abajo: se intercambian
const sw = (q, k) => d.querySelector(`#colorRows .sw[data-q="${q}"][data-k="${k}"]`);
ok(d.querySelectorAll('#colorRows .sw').length === 32, 'selector de colores con 8 colores por posición');
click(sw(0, 'verde')); click(sw(0, 'azul'));
ok(sw(0, 'azul').classList.contains('on') && sw(1, 'verde').classList.contains('on'), 'elegir un color usado intercambia colores');
click(sw(0, 'blanco')); click(sw(1, 'azul'));
ok(sw(0, 'blanco').classList.contains('on') && sw(1, 'azul').classList.contains('on'), 'vuelve a Blanco y Azul');
// estilos de piezas
const ssel = q => d.querySelector(`#colorRows .stylepick[data-q="${q}"]`);
ok(d.querySelectorAll('#colorRows .stylepick').length === 4, 'botón de estilo por jugador');
click(ssel(1));
const gal = d.getElementById('styleOverlay');
const rows = [...d.querySelectorAll('#styleList .styleopt')];
ok(!gal.classList.contains('hidden') && rows.length === 7 && rows.every(r => r.querySelectorAll('.gcell .pc').length === 6), 'galería: 7 estilos con las seis piezas cada uno');
ok(['geometrico', 'insignias', 'pixel'].every(k => d.querySelectorAll(`#styleList .styleopt[data-style="${k}"] .gcell svg`).length === 6), 'los tres estilos nuevos se dibujan en SVG');
ok(d.querySelector('#styleList .styleopt[data-style="geometrico"] svg g').getAttribute('fill') === '#2f6fd6' || d.querySelector('#styleList .styleopt[data-style="geometrico"] svg g').getAttribute('fill').length > 3, 'la galería usa el color del ejército');
ok(d.getElementById('styleTitle').textContent.includes('Azul'), 'la galería nombra al ejército');
const pickStyle = (q, k) => { click(ssel(q)); click(d.querySelector(`#styleList .styleopt[data-style="${k}"]`)); };
click(d.querySelector('#styleList .styleopt[data-style="letras"]'));
ok(gal.classList.contains('hidden') && ssel(1).textContent.includes('Letras'), 'elegir una fila cierra la galería y aplica el estilo');
pickStyle(2, 'fichas'); pickStyle(3, 'contorno');
pickStyle(0, 'pixel'); ok(ssel(0).textContent.includes('Píxel'), 'estilo Píxel elegible'); pickStyle(0, 'clasico');
click(d.getElementById('btnStart'));
ok(d.getElementById('menu').classList.contains('hidden') && !d.getElementById('game').classList.contains('hidden'), 'el botón abre el juego');
ok(d.querySelectorAll('#board .sq .pc').length === 64, '64 piezas dibujadas');
ok(sq(7, 0).querySelector('.pc.tok.letras').textContent === 'R' && sq(0, 7).querySelector('.pc.tok.fichas') && sq(7, 13).querySelector('.pc').textContent.startsWith('\u2654') && sq(13, 7).querySelector('.pc').textContent.startsWith('\u265A'), 'cada ejército con su estilo (letras, fichas, contorno, clásico)');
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
// arrastrar: el stub de elementFromPoint usa casillas de 40 px
d.elementFromPoint = (x, y) => sq(Math.floor(y / 40), Math.floor(x / 40));
const ptr = (type, r, c) => { const e = new w.MouseEvent(type, { bubbles: true, cancelable: true, clientX: c * 40 + 20, clientY: r * 40 + 20, button: 0 });
  Object.defineProperty(e, 'pointerId', { value: 1 }); d.getElementById('board').dispatchEvent(e); };
ptr('pointerdown', 12, 5); ptr('pointermove', 9, 5);
ok(d.querySelector('.dragghost') && sq(12, 5).classList.contains('dragfrom') && d.querySelectorAll('#board .sq.move').length === 2, 'al arrastrar aparece la pieza flotante y se marcan las jugadas');
ptr('pointermove', 8, 5); ptr('pointerup', 8, 5); click(sq(8, 5));
ok(!d.querySelector('.dragghost') && sq(12, 5).querySelector('.pc') && !sq(8, 5).querySelector('.pc') && sq(12, 5).classList.contains('sel') && d.getElementById('turnWho').textContent.includes('Blanco'), 'soltar en casilla ilegal: vuelve a su lugar y sigue seleccionada');
ptr('pointerdown', 12, 5); ptr('pointermove', 11, 5); ptr('pointermove', 10, 5); ptr('pointerup', 10, 5); click(sq(10, 5));
ok(sq(10, 5).querySelector('.pc') && !sq(12, 5).querySelector('.pc') && d.getElementById('turnWho').textContent.includes('Azul'), 'arrastrar a una casilla legal mueve la pieza');
ptr('pointerdown', 13, 4); ptr('pointermove', 11, 4); ptr('pointerup', 11, 4);
ok(!d.querySelector('.dragghost') && sq(13, 4).querySelector('.pc'), 'no se puede arrastrar una pieza ajena al turno');
click(d.getElementById('btnUndo'));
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
// Fin de partida con estadísticas: Blanco y Azul vivos, Blanco captura el rey azul con la torre
const E = w.eval('Engine');
let g = E.newGame(['Blanco', 'Azul', 'Negro', 'Rojo']);
g.board = g.board.map(() => null);
const put = (r, c, p, t) => { g.board[E.id(r, c)] = { p, t, m: true }; };
put(13, 7, 0, 'K'); put(3, 0, 1, 'K'); put(3, 5, 0, 'R'); put(0, 7, 2, 'K'); put(7, 13, 3, 'K');
g.alive = [true, true, false, false]; g.elimOrder = [3, 2]; g.out = [null, null, 'jaque mate', 'ahogado']; g.turn = 0;
w.localStorage.setItem('polychess_v2', JSON.stringify({ state: g, history: [], rotate: false }));
click(d.getElementById('btnMenu')); click(d.getElementById('btnContinue'));
ok(sq(3, 0).classList.contains('check') && d.getElementById('players').textContent.includes('Rey atacado'), 'aviso de rey atacado');
click(sq(3, 5)); click(sq(3, 0));
ok(!d.getElementById('winOverlay').classList.contains('hidden') && d.getElementById('winText').textContent === 'Ganó Blanco', 'ventana de fin de partida');
const tbl = d.getElementById('statsTable').textContent;
ok(tbl.includes('Puesto') && tbl.includes('1°') && tbl.includes('2°') && tbl.includes('4°') && tbl.includes('Ataques al rey'), 'tabla de estadísticas con puestos');
click(d.getElementById('btnAgain'));
// Pasar turno y aviso apagado (local)
click(d.getElementById('btnWinMenu'));
const oc = d.querySelector('#gameOptsMenu .o-check'); oc.checked = false; oc.dispatchEvent(new w.Event('change'));
const op = d.querySelector('#gameOptsMenu .o-pass'); op.checked = true; op.dispatchEvent(new w.Event('change'));
const ol = d.querySelector('#gameOptsMenu .o-limit'); ol.value = '2'; ol.dispatchEvent(new w.Event('change'));
ok(d.querySelector('#gameOptsOnline .o-pass').checked && d.querySelector('#gameOptsOnline .o-limit').value === '2', 'las opciones (con cantidad de pases) se reflejan también al crear sala');
click(d.getElementById('btnStart'));
ok(!d.getElementById('btnPass').classList.contains('hidden') && d.getElementById('btnPass').textContent === 'Pasar (2)', 'botón Pasar con pases restantes');
click(d.getElementById('btnPass'));
ok(d.getElementById('turnWho').textContent.includes('Azul') && d.getElementById('players').textContent.includes('pases: 1'), 'Blanco pasó; el panel muestra sus pases');
// rey expuesto sin aviso
const Ev = w.eval('Engine'); let gv = Ev.newGame(['Blanco', 'Azul', 'Negro', 'Rojo'], { showCheck: false });
gv.board = gv.board.map(() => null);
[[13, 7, 0, 'K'], [5, 7, 2, 'R'], [7, 0, 1, 'K'], [0, 4, 2, 'K'], [3, 13, 3, 'K']].forEach(([r, c, p, t]) => { gv.board[Ev.id(r, c)] = { p, t, m: true }; });
w.localStorage.setItem('polychess_v2', JSON.stringify({ state: gv, history: [], rotate: false }));
click(d.getElementById('btnMenu')); click(d.getElementById('btnContinue'));
ok(!sq(13, 7).classList.contains('check') && !d.getElementById('players').textContent.includes('Rey atacado'), 'con el aviso apagado no se marca el rey atacado');
op.checked = false; op.dispatchEvent(new w.Event('change')); oc.checked = true; oc.dispatchEvent(new w.Event('change'));
click(d.getElementById('btnMenu'));
// Modo 2 contra 2 (local)
click(d.getElementById('btnWinMenu'));
const vbtn = sel => d.querySelector('#variantMenu ' + sel);
click(vbtn('[data-v="teams"]'));
ok(vbtn('[data-r="refuerzo"]').classList.contains('selected') && d.getElementById('variantMenu').textContent.includes('Blanco y Rojo contra Azul y Negro'), 'selector de 2 contra 2 con explicación y Refuerzo por defecto');
ok(d.getElementById('variantOnline').textContent.includes('Bughouse'), 'el mismo selector aparece al crear sala');
click(d.getElementById('btnStart'));
ok([...d.querySelectorAll('#players .pl')].map(x => x.textContent.includes('eq. 1') ? 1 : 2).join('') === '1221', 'equipos en orden de turno 1, 2, 2, 1 (Blanco y Rojo contra Azul y Negro)');
click(sq(13, 4)); // caballo blanco
ok(sq(13, 4).classList.contains('sel'), 'se juega normalmente en 2 contra 2');
// Dama de refuerzo: escena armada
let tg = E.newGame(['Blanco', 'Azul', 'Negro', 'Rojo'], { variant: 'teams', teamRule: 'refuerzo' });
tg.board = tg.board.map(() => null);
const tput = (r, c, p, t) => { tg.board[E.id(r, c)] = { p, t, m: true }; };
tput(0, 3, 2, 'K'); tput(0, 9, 0, 'R'); tput(13, 7, 0, 'K');
tput(7, 0, 1, 'K'); tput(9, 1, 1, 'P'); tput(7, 13, 3, 'K'); tput(5, 12, 3, 'P'); tg.turn = 0;
w.localStorage.setItem('polychess_v2', JSON.stringify({ state: tg, history: [], rotate: false }));
click(d.getElementById('btnMenu')); click(d.getElementById('btnContinue'));
click(sq(0, 9)); click(sq(0, 3));  // Blanco captura el rey negro
ok(d.getElementById('turnWho').textContent.includes('Rojo coloca la dama de refuerzo') && d.querySelectorAll('#board .sq.move').length === 7, 'Rojo (compañero de Blanco) coloca la dama: se marcan las casillas libres de su primera fila');
click(sq(4, 13));
ok(sq(4, 13).querySelector('.pc') && d.getElementById('turnWho').textContent.includes('Azul'), 'dama colocada y sigue Azul');
ok(d.getElementById('players').textContent.includes('ganó su duelo') && d.getElementById('players').textContent.includes('perdió el duelo'), 'panel muestra resultado de duelos');
const lines = d.querySelectorAll('.pl');
ok(lines.length === 4, '4 jugadores en el panel');
ok(errors.length === 0, 'sin errores de JavaScript ' + JSON.stringify(errors));
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
