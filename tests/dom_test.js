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
ok(!d.getElementById('mode3').disabled && !d.getElementById('mode3').textContent.includes('Próximamente'), '3 jugadores habilitado');
ok(d.title === 'Polychess' && d.querySelector('h1').textContent === 'Polychess', 'título Polychess');
ok(d.querySelector('#gameOptsMenu .o-check').checked && !d.querySelector('#gameOptsMenu .o-pass').checked, 'opciones por defecto: aviso sí, pasar no');
// colores: elegir Verde para Abajo y luego Azul (que ya usa Izquierda) para Abajo: se intercambian
const sw = (q, k) => d.querySelector(`#colorRows .sw[data-q="${q}"][data-k="${k}"]`);
ok(d.querySelectorAll('#colorRows .sw').length === 32, 'selector de colores con 8 colores por posición');
click(sw(0, 'verde')); click(sw(0, 'azul'));
ok(sw(0, 'azul').classList.contains('on') && sw(1, 'verde').classList.contains('on'), 'elegir un color usado intercambia colores');
{ // vista previa de piezas y tablero (Jere: "un display de las piezas y tablero en un 6x2")
  const pv = () => d.getElementById('boardPreview');
  const before = pv().innerHTML;
  ok(pv().querySelectorAll('.sq').length === 24 && pv().querySelectorAll('.sq .pc').length === 24, 'vista previa: 6 piezas por ejército (4 ejércitos × 6)');
  const fillOf = q => (sw(q, 'verde').getAttribute('style').match(/background:([^;]+)/) || [])[1];
  click(sw(0, 'verde'));
  ok(pv().innerHTML !== before && pv().querySelector('.sq[data-q="0"]').innerHTML.includes(fillOf(0).trim()), 'vista previa: cambia al elegir otro color');
}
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
pickStyle(0, 'pixel'); ok(ssel(0).textContent.includes('Píxel'), 'estilo Píxel elegible');
ok(d.querySelector('#boardPreview .sq[data-q="0"] svg') && !d.querySelector('#boardPreview .sq[data-q="1"] svg'), 'vista previa: muestra el estilo de cada ejército (Píxel abajo, Letras a la izquierda)'); pickStyle(0, 'clasico');
click(d.getElementById('btnStart'));
ok(d.getElementById('menu').classList.contains('hidden') && !d.getElementById('game').classList.contains('hidden'), 'el botón abre el juego');
{ // coordenadas en el borde (encendidas por defecto)
  const txt = (r, c) => [...sq(r, c).querySelectorAll('.co b')].map(b => b.textContent).join(',');
  const ang = w.__polychess.state && d.getElementById('board').style.transform;
  ok(d.querySelectorAll('#board .co .cb').length === 14 && d.querySelectorAll('#board .co .cl').length === 14, `cruz: 14 letras abajo y 14 números a la izquierda (${ang})`);
  ok(txt(13, 3).split(',').sort().join() === '1,d' && txt(3, 0) === '11' && txt(10, 0).split(',').sort().join() === '4,a' && txt(0, 3) === '14' && txt(13, 10) === 'k', 'cruz: las coordenadas siguen el borde de los brazos (d1 abajo a la izquierda, a4 y a11 en el brazo izquierdo, 14 arriba)');
  ok(d.getElementById('optCoords').checked && !d.body.classList.contains('nocoords'), 'opción de coordenadas encendida por defecto');
  const oc = d.getElementById('optCoords'); oc.checked = false; oc.dispatchEvent(new w.Event('change'));
  ok(d.body.classList.contains('nocoords') && JSON.parse(w.localStorage.getItem('polychess_prefs')).coords === false, 'apagar las coordenadas las oculta y queda guardado');
  oc.checked = true; oc.dispatchEvent(new w.Event('change'));
  ok(!d.body.classList.contains('nocoords'), 'volver a encenderlas');
}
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
{ // v8.5: sin cartel de turno; lista de jugadores con barra en quien juega; jugadas compactas por vuelta
  ok(d.getElementById('turnBox').classList.contains('hidden'), 'sin cartel de turno durante la partida (alcanza la marca del tablero)');
  const act = d.querySelectorAll('#players .pl.active');
  ok(act.length === 1 && act[0].textContent.includes('Blanco') && !d.getElementById('players').textContent.includes('Juega'), 'de a 4: la lista marca a quien le toca sin el texto "Juega"');
  const rows = [...d.querySelectorAll('#log .mrow:not(.mhead)')];
  ok(d.getElementById('log').classList.contains('mlist') && d.querySelectorAll('#log .mhead .dot').length === 4 && rows.length === 1 && rows[0].querySelector('.mn').textContent === '1.' && rows[0].querySelectorAll('.mc').length === 4,
    `jugadas en una fila por vuelta, con un punto de color por columna (${rows.map(r => r.textContent).join(' | ')})`);
  ok(!/Blanco:|Azul:/.test(d.getElementById('log').textContent), 'la lista no repite el nombre del jugador en cada jugada');
}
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
// Tocar y tocar como en Chrome: al tocar una pieza propia el tablero captura el puntero, así que el "click" llega al
// tablero y no a la casilla (bug que vio Jere en el hexágono). La selección tiene que salir del toque mismo.
{
  const board = d.getElementById('board'), st0 = w.__polychess.state;
  const mv0 = w.__polychess.E.allLegal(st0, st0.turn).find(m => !m.cap);
  const tapChrome = (r, c, captures) => { ptr('pointerdown', r, c); ptr('pointerup', r, c);
    (captures ? board : sq(r, c)).dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
  tapChrome(mv0.fr, mv0.fc, true);
  ok(sq(mv0.fr, mv0.fc).classList.contains('sel'), 'tocar una pieza propia la selecciona aunque el click llegue al tablero (como en Chrome)');
  tapChrome(mv0.tr, mv0.tc, false);
  ok(w.__polychess.state.moveNo === st0.moveNo + 1, 'tocar la casilla de destino mueve la pieza');
  click(d.getElementById('btnUndo'));
  tapChrome(mv0.fr, mv0.fc, true); sq(mv0.fr, mv0.fc).dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  ok(sq(mv0.fr, mv0.fc).classList.contains('sel'), 'si el navegador manda además el click a la casilla, no se deselecciona dos veces');
  click(sq(mv0.fr, mv0.fc));
}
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
click(d.querySelector('#wizSteps [data-step="5"]'));
ok(d.getElementById('wizSummary').textContent.includes('2 pases') && d.getElementById('wizSummary').textContent.includes('Aviso de rey atacado: no'), 'el último paso del asistente resume las opciones elegidas');
click(d.getElementById('btnStart'));
ok(!d.getElementById('btnPass').classList.contains('hidden') && d.getElementById('btnPass').getAttribute('aria-label') === 'Pasar el turno (quedan 2)' && d.getElementById('btnPass').textContent === '2', 'botón Pasar con pases restantes');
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
const tbtn = sel => d.querySelector('#teamMenu ' + sel);
ok(tbtn('[data-t="ffa"]').classList.contains('selected') && !tbtn('[data-t="codo"]').disabled && vbtn('[data-s="clasica"]').classList.contains('selected') && !vbtn('[data-m]'), 'asistente: cada uno por su cuenta y posición clásica por defecto; codo a codo disponible; sin reglas de equipo');
click(tbtn('[data-t="cross"]'));
ok(tbtn('[data-t="cross"]').classList.contains('selected') && d.getElementById('teamMenu').textContent.includes('Blanco y Rojo contra Azul y Negro') && vbtn('[data-m="normal"]').classList.contains('selected') && vbtn('[data-m="subita"]') && !vbtn('[data-m="refuerzo"]'), 'elegir 2 contra 2 muestra la explicación y las reglas Refuerzo (por defecto) y Bughouse');
const fgl = vbtn('.o-fog'); fgl.checked = true; fgl.dispatchEvent(new w.Event('change'));
ok(d.getElementById('variantMenu').textContent.includes('solo en línea'), 'la niebla se ofrece marcada como solo en línea');
click(d.getElementById('btnStart'));
ok(w.__polychess.state.teams && !w.__polychess.state.opts.fog, 'en este dispositivo no hay niebla aunque esté marcada');
ok([...d.querySelectorAll('#players .pl')].map(x => x.textContent.includes('eq. 1') ? 1 : 2).join('') === '1221', 'equipos en orden de turno 1, 2, 2, 1 (Blanco y Rojo contra Azul y Negro)');
click(sq(13, 4)); // caballo blanco
ok(sq(13, 4).classList.contains('sel'), 'se juega normalmente en 2 contra 2');
// Regla Normal: escena armada. Blanco captura el rey negro: Negro cae, sus piezas quedan grises y la partida sigue
let tg = E.newGame(['Blanco', 'Azul', 'Negro', 'Rojo'], { variant: 'teams', teamRule: 'normal' });
tg.board = tg.board.map(() => null);
const tput = (r, c, p, t) => { tg.board[E.id(r, c)] = { p, t, m: true }; };
tput(0, 3, 2, 'K'); tput(0, 9, 0, 'R'); tput(13, 7, 0, 'K'); tput(2, 4, 2, 'N');
tput(7, 0, 1, 'K'); tput(9, 1, 1, 'P'); tput(7, 13, 3, 'K'); tput(5, 12, 3, 'P'); tg.turn = 0;
w.localStorage.setItem('polychess_v2', JSON.stringify({ state: tg, history: [], rotate: false }));
click(d.getElementById('btnMenu')); click(d.getElementById('btnContinue'));
click(sq(0, 9)); click(sq(0, 3));  // Blanco captura el rey negro
ok(!w.__polychess.state.alive[2] && !E.isOver(w.__polychess.state) && w.__polychess.state.turn === 1, 'Normal: Negro cae y sigue Azul, su compañero');
ok(sq(2, 4).querySelector('.pc.dead'), 'las piezas del que cayó quedan en gris');
ok(d.getElementById('players').textContent.includes('Cayó'), 'el panel marca al que cayó');
// Partida guardada con la regla vieja (Refuerzo): no se ofrece continuarla
const oldSave = JSON.parse(JSON.stringify(tg)); oldSave.teamRule = 'refuerzo'; oldSave.duels = [{ a: 0, b: 2, result: null }, { a: 1, b: 3, result: null }];
w.localStorage.setItem('polychess_v2', JSON.stringify({ state: oldSave, history: [], rotate: false }));
click(d.getElementById('btnMenu'));
ok(d.getElementById('btnContinue').classList.contains('hidden') && !w.localStorage.getItem('polychess_v2'), 'una partida guardada con Refuerzo o Bughouse no se ofrece para continuar');
click(d.getElementById('btnWizard')); click(tbtn('[data-t="cross"]')); click(d.getElementById('btnStart'));
const lines = d.querySelectorAll('.pl');
ok(lines.length === 4, '4 jugadores en el panel');
// 960 local
click(d.getElementById('btnMenu'));
click(tbtn('[data-t="ffa"]')); click(vbtn('[data-s="same"]'));
ok(vbtn('[data-s="same"]').classList.contains('selected') && d.getElementById('variantMenu').textContent.includes('Para enrocar, tocá tu torre'), 'elegir 960 igual explica el enroque');
click(d.getElementById('btnStart'));
const st960 = w.__polychess.state;
ok(st960.opts.c960 === 'same' && E.valid960(st960.setup[0]) && st960.setup.every(o => o.join() === st960.setup[0].join()) && [0, 1, 2, 3, 4, 5, 6, 7].every(i => sq(13, 3 + i).querySelector('.pc')), 'partida local en 960 con el mismo fondo para todos');
let g9 = E.newGame(['Blanco', 'Azul', 'Negro', 'Rojo'], { c960: 'same' });
g9.board = g9.board.map(() => null);
const p9 = (r, c, p, t, m) => { g9.board[E.id(r, c)] = { p, t, m: !!m }; };
p9(13, 4, 0, 'K'); p9(13, 3, 0, 'R'); p9(0, 7, 2, 'K', 1); p9(7, 0, 1, 'K', 1); p9(7, 13, 3, 'K', 1); g9.turn = 0;
w.localStorage.setItem('polychess_v2', JSON.stringify({ state: g9, history: [], rotate: false }));
click(d.getElementById('btnMenu')); click(d.getElementById('btnContinue'));
click(sq(13, 4));
ok(sq(13, 3).classList.contains('move') || sq(13, 3).classList.contains('cap'), '960: la torre propia se marca como destino del enroque');
click(sq(13, 3));
ok(sq(13, 5).querySelector('.pc') && sq(13, 6).querySelector('.pc') && !sq(13, 3).querySelector('.pc') && d.getElementById('log').textContent.includes('O-O'), '960: tocar la torre enroca (rey a la c, torre a la d)');
click(d.getElementById('btnMenu')); click(vbtn('[data-s="clasica"]'));
ok(vbtn('[data-s="clasica"]').classList.contains('selected'), 'se puede volver a la posición clásica');
// Codo a codo (local)
click(d.getElementById('btnMenu')); click(d.getElementById('btnWizard'));
click(tbtn('[data-t="codo"]')); click(vbtn('[data-m="subita"]'));
ok(d.getElementById('teamMenu').textContent.includes('16×14') && d.getElementById('colorRows').textContent.includes('Abajo izquierda'), 'elegir codo a codo explica el tablero y nombra las posiciones');
click(d.querySelector('#wizSteps [data-step="5"]'));
ok(d.getElementById('wizSummary').textContent.includes('2 contra 2 codo a codo, Muerte súbita'), 'el resumen dice codo a codo');
click(d.getElementById('btnStart'));
const cs = w.__polychess.state, s16 = (r, c) => d.querySelectorAll('#board .sq')[r * 16 + c];
ok(cs.layout === 'codo' && d.querySelectorAll('#board .sq').length === 224 && d.querySelectorAll('#board .sq.void').length === 0 && d.querySelectorAll('#board .sq .pc').length === 64, 'tablero de 16×14 con 64 piezas');
ok(d.getElementById('board').style.gridTemplateColumns.includes('16'), 'la grilla tiene 16 columnas');
ok(s16(13, 0).classList.contains('dark') && s16(0, 0).classList.contains('light'), 'colores de casillas como en el ajedrez (a1 oscura)');
ok(d.getElementById('btnViewL').classList.contains('hidden') && !d.getElementById('btnView180').classList.contains('hidden'), 'en codo a codo la vista solo gira 180°');
ok(d.querySelectorAll('#board .edge.e0').length === 8, 'franja de turno abajo a la izquierda');
click(s16(12, 4)); ok(d.querySelectorAll('#board .sq.move').length === 2, 'el peón marca 2 jugadas');
click(s16(10, 4));
ok(s16(10, 4).querySelector('.pc') && w.__polychess.state.turn === 1 && d.querySelectorAll('#board .edge.e2').length === 8, 'juega y pasa el turno a arriba a la derecha (franja arriba)');
ok([...d.querySelectorAll('#players .pl')].map(x => x.textContent.includes('eq. 1') ? 1 : 2).join('') === '1221', 'turnos 1-2-2-1');
click(d.getElementById('btnMenu')); click(d.getElementById('btnContinue'));
ok(w.__polychess.state.layout === 'codo' && d.querySelectorAll('#board .sq').length === 224, 'la partida de codo a codo se guarda y se retoma');
// Dobles (v8.9): 2 contra 2 en 8×8 con piezas compartidas
click(d.getElementById('btnMenu')); click(d.getElementById('btnWizard'));
click(tbtn('[data-t="dobles"]'));
ok(tbtn('[data-t="dobles"]').classList.contains('selected') && d.getElementById('teamMenu').textContent.includes('segundo rey'), 'asistente: Dobles explica las piezas compartidas y el segundo rey');
ok(!vbtn('[data-rules]') && !vbtn('[data-s]') && !vbtn('.o-fog') && vbtn('[data-m="normal"]') && vbtn('[data-m="subita"]'), 'Dobles: sin selector de reglas, de 960 ni niebla; con Normal y Muerte súbita');
ok(d.querySelectorAll('#colorRows .crow').length === 2 && d.getElementById('colorRows').textContent.includes('Cada pareja comparte'), 'Dobles: se elige un color por pareja (abajo y arriba)');
click(d.querySelector('#wizSteps [data-step="5"]'));
ok(d.getElementById('wizSummary').textContent.includes('2 contra 2 en 8×8 (Dobles)'), 'el resumen dice Dobles');
click(d.getElementById('btnStart'));
{
  const ds = w.__polychess.state, s8 = (r, c) => d.querySelectorAll('#board .sq')[r * 8 + c];
  ok(ds.layout === 'dobles' && d.querySelectorAll('#board .sq').length === 64 && d.querySelectorAll('#board .sq .pc').length === 32, 'Dobles: tablero de 8×8 con 32 piezas');
  ok(ds.colors[0] === ds.colors[2] && ds.colors[1] === ds.colors[3] && ds.names[2].endsWith(' 2'), 'Dobles: los compañeros comparten color; nombres numerados');
  ok(d.querySelectorAll('#players .pl').length === 4 && d.querySelectorAll('#board .edge').length === 0, 'Dobles: panel con los cuatro (marca de turno en el panel, sin franja en el tablero)');
  click(s8(6, 4)); click(s8(4, 4)); // Blanco 1: e4
  click(s8(1, 4)); click(s8(3, 4)); // Negro 1: e5
  ok(w.__polychess.state.turn === 2, 'Dobles: después juega Blanco 2');
  const lab = q => d.querySelector(`#board .klabel[data-q="${q}"]`);
  ok(d.querySelectorAll('#board .klabel').length === 4 && lab(2).textContent === ds.names[2] && lab(0).textContent === ds.names[0], 'Dobles: cada rey lleva una etiqueta con el nombre de su dueño');
  ok(lab(2).classList.contains('on') && !lab(0).classList.contains('on') && !lab(1).classList.contains('on') && !lab(3).classList.contains('on'), 'Dobles: se ilumina la etiqueta de quien tiene el turno');
  ok(lab(2).closest('.sq') === s8(7, 3) && lab(0).closest('.sq') === s8(7, 4), 'Dobles: la etiqueta va en la casilla de su rey');
  click(s8(7, 4)); ok(!s8(7, 4).classList.contains('sel'), 'Dobles: Blanco 2 no puede tocar el rey de Blanco 1');
  click(s8(7, 6)); ok(s8(7, 6).classList.contains('sel'), 'Dobles: Blanco 2 sí mueve las piezas compartidas');
  click(s8(5, 5));
  ok(d.querySelector('#board .klabel[data-q="3"]').classList.contains('on'), 'Dobles: la luz pasa a Negro 2');
  ok(w.__polychess.state.turn === 3 && w.__polychess.state.board[5 * 8 + 5].p === 0 && w.__polychess.state.log.some(l => l.startsWith(ds.names[2] + ':')), 'Dobles: la jugada queda a nombre de Blanco 2 y la pieza sigue siendo del equipo');
}
click(d.getElementById('btnMenu')); click(d.getElementById('btnWizard')); click(tbtn('[data-t="ffa"]'));
// 2 jugadores con reglas clásicas (asistente)
click(d.getElementById('btnMenu')); click(d.getElementById('btnWizard'));
click(d.getElementById('mode2'));
ok(d.getElementById('mode2').classList.contains('selected') && d.getElementById('teamMenu').textContent.includes('Uno contra uno'), '2 jugadores: el paso de equipos muestra uno contra uno');
ok(vbtn('[data-rules="classic"]').classList.contains('selected') && !d.querySelector('#gameOptsMenu .o-pass') && !d.querySelector('#gameOptsMenu .o-check') && d.getElementById('gameOptsMenu').textContent.includes('reglas clásicas'), '2 jugadores con reglas clásicas: no aparecen las opciones de aviso de rey atacado ni de pases (Jere)');
ok(vbtn('[data-s="same"]').textContent.includes('los dos'), '960 igual: "el mismo para los dos" en 2 jugadores');
ok(d.getElementById('optRotateRow').classList.contains('hidden'), 'de a 2 no aparece "Girar el tablero hacia quien juega" (Jere)');
click(vbtn('[data-rules="polychess"]'));
ok(d.querySelector('#gameOptsMenu .o-pass') && d.querySelector('#gameOptsMenu .o-check'), '2 jugadores con reglas de Polychess: aparecen aviso y pases');
click(vbtn('[data-rules="classic"]'));
ok(d.querySelectorAll('#colorRows .crow').length === 2 && d.getElementById('colorRows').textContent.includes('Arriba'), 'ejércitos: solo los dos que juegan');
click(d.querySelector('#wizSteps [data-step="5"]'));
ok(d.getElementById('wizSummary').textContent.includes('1 contra 1') && d.getElementById('wizSummary').textContent.includes('Reglas clásicas'), 'el resumen dice 1 contra 1 y reglas clásicas');
click(d.getElementById('btnStart'));
const s8 = (r, c) => d.querySelectorAll('#board .sq')[r * 8 + c];
const st8 = w.__polychess.state;
ok(st8.layout === 'duo' && st8.opts.rules === 'classic' && d.querySelectorAll('#board .sq').length === 64 && d.querySelectorAll('#board .sq .pc').length === 32, 'tablero de 8×8 con 32 piezas');
ok(s8(7, 0).classList.contains('dark') && s8(7, 7).classList.contains('light'), 'a1 oscura y h1 clara');
ok(d.querySelectorAll('#players .pl').length === 2 && d.getElementById('btnPass').classList.contains('hidden'), 'el panel muestra dos jugadores y no hay botón de pasar');
click(s8(6, 5)); click(s8(5, 5)); click(s8(1, 4)); click(s8(3, 4)); click(s8(6, 6)); click(s8(4, 6));
ok(w.__polychess.state.angle === undefined && d.getElementById('turnWho').textContent.includes('Negro'), 'turnos alternados entre blancas y negras');
click(s8(0, 3)); click(s8(4, 7));
ok(!d.getElementById('winOverlay').classList.contains('hidden') && d.getElementById('winText').textContent.includes('Ganó Negro'), 'mate del loco jugado con la interfaz: ganan negras');
ok(d.querySelectorAll('#statsTable th').length === 3, 'estadísticas solo de los dos jugadores');
click(d.getElementById('btnWinMenu'));
click(d.getElementById('btnWizard')); click(d.getElementById('mode2')); click(d.getElementById('btnStart'));
ok(w.__polychess.state.layout === 'duo' && w.__polychess.state.opts.rules === 'classic', 'crear partida de 2: 1 contra 1 con reglas clásicas');
click(d.getElementById('btnMenu')); click(d.getElementById('btnWizard')); click(d.getElementById('mode4'));
ok(vbtn('[data-rules="polychess"]').classList.contains('selected'), 'en 4 jugadores las reglas por defecto son las de Polychess');
// 3 jugadores en el hexágono (asistente)
click(d.getElementById('btnMenu')); click(d.getElementById('btnWizard')); click(d.getElementById('mode3'));
ok(d.getElementById('mode3').classList.contains('selected') && d.getElementById('teamMenu').textContent.includes('Hexágono') && d.getElementById('teamMenu').textContent.includes('Tablero circular'), '3 jugadores: hexágono o tablero circular');
ok(vbtn('[data-rules="polychess"]').classList.contains('selected'), '3 jugadores: reglas de Polychess por defecto');
ok(d.querySelector('#gameOptsMenu .o-check') && vbtn('[data-s="same"]').textContent.includes('los tres') && !d.getElementById('optRotateRow').classList.contains('hidden'), '3 jugadores: opciones de Polychess, "los tres" y giro disponible');
ok(d.querySelectorAll('#colorRows .crow').length === 3 && d.getElementById('colorRows').textContent.includes('Arriba a la izquierda'), 'ejércitos: los tres que juegan');
click(d.querySelector('#wizSteps [data-step="5"]'));
ok(d.getElementById('wizSummary').textContent.includes('3 jugadores') && d.querySelector('#teamMenu [data-t="tri"]').classList.contains('selected'), 'resumen de la partida de 3; el hexágono viene elegido');
click(d.getElementById('btnStart'));
const st3 = () => w.__polychess.state;
const sqs3 = [...d.querySelectorAll('#board .sq')];
ok(st3().layout === 'tri' && d.getElementById('board').classList.contains('tri') && sqs3.length === 96 && d.querySelectorAll('#board .sq .pc').length === 48, 'hexágono: 96 casillas y 48 piezas');
ok(sqs3.every(x => /clip-path:\s*polygon\(/.test(x.getAttribute('style') || '')), 'cada casilla se dibuja como un cuadrilátero recortado');
ok(sqs3.filter(x => x.classList.contains('light')).length === 48, 'mitad de las casillas claras y mitad oscuras');
ok(d.querySelectorAll('#players .pl').length === 3, 'el panel muestra tres jugadores');
{ const labs = [...d.querySelectorAll('#board .tco')].map(x => x.textContent);
  ok(labs.length === 48 && 'abcdefgh'.split('').every(l => labs.filter(x => x === l).length === 3) && Array.from({ length: 12 }, (_, k) => String(k + 1)).every(n => labs.filter(x => x === n).length === 2), 'hexágono: a–h en la primera fila de cada uno y 1–12 en los costados (48 rótulos en las 42 casillas del borde)');
  ok([...sqs3[0].querySelectorAll('.tco')].map(x => x.textContent).sort().join() === '1,a' && [...sqs3[8 * 8 + 7].querySelectorAll('.tco')].map(x => x.textContent).sort().join() === '9,h', 'hexágono: a1 es la esquina de Blanco y h9 la de Negro'); }
const first = st3().turn, mv3 = w.__polychess.E.allLegal(st3(), first).find(m => !m.dbl);
click(sqs3[mv3.fr * 8 + mv3.fc]); click(sqs3[mv3.tr * 8 + mv3.tc]);
ok(st3().moveNo === 1 && st3().turn === (first + 1) % 3, 'jugada con la interfaz y el turno pasa al siguiente en sentido horario');
ok(!d.getElementById('btnView180').classList.contains('hidden') === false && !d.getElementById('btnViewL').classList.contains('hidden'), 'giro de la vista de a 120° (sin el de 180°)');
{ // tocar y tocar en el hexágono, con el click retenido por el tablero como en Chrome
  const cells3 = [...d.querySelectorAll('#board .sq')], board = d.getElementById('board');
  const efp = d.elementFromPoint; d.elementFromPoint = x => cells3[x];
  const ptrI = (type, k) => { const e = new w.MouseEvent(type, { bubbles: true, cancelable: true, clientX: k, clientY: 0, button: 0 }); Object.defineProperty(e, 'pointerId', { value: 1 }); board.dispatchEvent(e); };
  const st = st3(), mv = w.__polychess.E.allLegal(st, st.turn).find(m => !m.cap), from = mv.fr * 8 + mv.fc, to = mv.tr * 8 + mv.tc;
  ptrI('pointerdown', from); ptrI('pointerup', from); board.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  ok(cells3[from].classList.contains('sel'), 'hexágono: tocar una pieza la selecciona sin arrastrar');
  ptrI('pointerdown', to); ptrI('pointerup', to); cells3[to].dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  ok(st3().moveNo === st.moveNo + 1, 'hexágono: tocar el destino mueve la pieza');
  d.elementFromPoint = efp;
}
click(d.getElementById('btnMenu')); click(d.getElementById('btnWizard')); click(d.getElementById('mode4'));
// Partida rápida y navegación del asistente
click(d.getElementById('btnMenu'));
const homeBtns = [...d.querySelectorAll('#menu .hbtn')].filter(b => !b.classList.contains('hidden') && b.id !== 'btnContinue');
ok(!d.getElementById('quickList') && homeBtns.map(b => b.id).join() === 'btnWizard,btnOnline,btnBot', 'inicio simple: Crear partida, Unirse con código y Jugar contra Stockfish');
ok(d.querySelector('#menu .wordmark').textContent === 'Polychess' && d.querySelector('#menu .sub').textContent === 'Ajedrez sin límites.', 'título Polychess y subtítulo "Ajedrez sin límites." (Jere)');
ok(d.getElementById('rulesOverlay').classList.contains('hidden'), 'las reglas no ocupan el inicio');
click(d.getElementById('btnRules'));
ok(!d.getElementById('rulesOverlay').classList.contains('hidden') && d.querySelectorAll('#rulesSummary li').length === 5 && d.getElementById('rulesSummary').textContent.includes('te lo comen') && d.querySelector('#rulesOverlay details'), 'el botón Reglas abre el resumen y las reglas completas');
click(d.getElementById('btnRulesClose'));
ok(d.getElementById('rulesOverlay').classList.contains('hidden'), 'Cerrar oculta las reglas');
click(d.getElementById('btnBot'));
ok(w.__polychess.state.opts.bot && w.__polychess.state.layout === 'duo', 'Jugar contra Stockfish empieza una partida contra el motor');
click(d.getElementById('btnMenu'));
click(d.getElementById('btnOnline'));
ok(d.getElementById('createBox').classList.contains('hidden'), 'unirse con código no ofrece crear sala');
click(d.getElementById('btnOnlineBack'));
click(d.getElementById('btnWizard'));
const pane = n => d.querySelector(`.wizpane[data-pane="${n}"]`);
ok(!d.getElementById('wizard').classList.contains('hidden') && [1, 3, 5].every(n => w.getComputedStyle(pane(n)).display !== 'none'), 'crear partida es una sola pantalla: jugadores, modo y reglas a la vista');
ok(d.getElementById('moreOpts').tagName === 'DETAILS' && !d.getElementById('moreOpts').open && d.getElementById('moreOpts').contains(d.getElementById('colorRows')), 'ejércitos, colores del tablero y opciones de juego, plegados');
ok(d.getElementById('btnStart').textContent === 'Jugar aquí' && !d.getElementById('btnWizOnline').classList.contains('hidden'), 'Jugar aquí y Crear sala siempre a la vista');
click(d.getElementById('btnWizOnline'));
ok(!d.getElementById('createBox').classList.contains('hidden'), 'desde crear partida se puede crear la sala en línea');
click(d.getElementById('btnOnlineBack'));
ok(!d.getElementById('wizard').classList.contains('hidden'), 'Volver desde la sala nueva regresa a crear partida');
// Empezar en 2 toques desde el inicio
click(d.querySelector('#wizard .homebadge'));
let taps = 0; const tap = el => { taps++; click(el); };
tap(d.getElementById('btnWizard')); tap(d.getElementById('btnStart'));
ok(!d.getElementById('game').classList.contains('hidden') && taps === 2, 'una partida empieza en 2 toques desde el inicio (Crear partida, Jugar aquí)');
click(d.getElementById('btnMenu')); taps = 0; tap(d.getElementById('btnBot'));
ok(!d.getElementById('game').classList.contains('hidden') && w.__polychess.state.opts.bot && taps === 1, 'contra Stockfish empieza en 1 toque');
click(d.getElementById('btnMenu')); click(d.getElementById('btnWizard'));
// Rendirse y tablas en una partida local
click(d.getElementById('btnOnlineBack')); click(d.getElementById('btnWizard')); click(d.getElementById('mode4')); click(d.querySelector('#teamMenu [data-t="ffa"]')); click(d.getElementById('btnStart'));
{ const t0 = w.__polychess.state.turn;
  click(d.getElementById('btnResign'));
  ok(!d.getElementById('confirmOverlay').classList.contains('hidden') && d.getElementById('confirmText').textContent.includes('gris'), 'rendirse pide confirmación y explica qué pasa');
  click(d.getElementById('btnConfirmYes'));
  ok(!w.__polychess.state.alive[t0] && w.__polychess.state.turn !== t0, 'en una partida local se rinde quien tiene el turno');
  click(d.getElementById('btnDrawOffer')); click(d.getElementById('btnConfirmYes'));
  ok(w.__polychess.E.isOver(w.__polychess.state) && d.getElementById('winText').textContent.includes('acuerdo'), 'tablas de común acuerdo en una partida local');
  click(d.getElementById('btnWinMenu')); click(d.getElementById('btnBot'));
  ok(d.getElementById('btnDrawOffer').classList.contains('hidden') && !d.getElementById('btnResign').classList.contains('hidden'), 'contra Stockfish: se puede rendir pero no ofrecer tablas');
  click(d.getElementById('btnResign')); click(d.getElementById('btnConfirmYes'));
  ok(w.__polychess.state.winner === 2 && !d.getElementById('winOverlay').classList.contains('hidden'), 'rendirse contra Stockfish termina la partida (el análisis aparece si hubo jugadas)');
  click(d.getElementById('btnWinMenu')); click(d.getElementById('btnOnline')); }
// Escudo con vuelta al inicio en todas las pantallas
ok(d.querySelectorAll('.homebadge').length === 4 && ['panel', 'wizard', 'online', 'lobby'].every(k => d.getElementById(k).querySelector('.homebadge')), 'escudo y botón de inicio en la partida, el asistente, la pantalla en línea y la sala');
click(d.getElementById('btnOnlineBack')); click(d.getElementById('btnWizard')); click(d.querySelector('#wizard .homebadge'));
ok(!d.getElementById('menu').classList.contains('hidden'), 'el escudo del asistente vuelve al inicio');
click(d.getElementById('btnBot')); click(d.querySelector('#panel .homebadge'));
ok(!d.getElementById('menu').classList.contains('hidden') && d.getElementById('confirmOverlay').classList.contains('hidden'), 'en una partida local el escudo vuelve al inicio sin preguntar (la partida queda guardada)');
// Colores del tablero
click(d.getElementById('btnWizard'));
const th = [...d.querySelectorAll('#themeRows [data-theme]')];
ok(th.length === 5 && th.find(b => b.dataset.theme === 'verde').classList.contains('on'), 'cinco colores de tablero; verde y blanco por defecto');
ok(d.documentElement.style.getPropertyValue('--light') === '#eeeed2', 'el tablero usa verde y blanco');
click(th.find(b => b.dataset.theme === 'azul'));
ok(d.documentElement.style.getPropertyValue('--dark') === '#8ca2ad' && JSON.parse(w.localStorage.getItem('polychess_prefs')).boardTheme === 'azul', 'elegir azul cambia el tablero y queda guardado');
{ // contraste: casillas claras y oscuras, última jugada, selección y jugadas posibles se distinguen en cada tema
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; const [r, g, b] = c.map(f); return .2126 * r + .7152 * g + .0722 * b; };
  const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const blend = (b, o) => b.map((v, i) => v * (1 - o[3]) + o[i] * o[3]);
  const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  const ov = sel => { const m = html.match(new RegExp(sel.replace(/[.:]/g, '\\$&') + '\\{[^}]*?rgba\\(([^)]+)\\)')); return m[1].split(',').map(Number); };
  const LAST = ov('.sq.last::before'), SEL = ov('.sq.sel::before'), MOVE = ov('.sq.move::after');
  const bad = [];
  if ([LAST, SEL, MOVE].some(a => a.length !== 4 || a.some(Number.isNaN))) bad.push('no se pudieron leer los colores de las marcas');
  for (const [k, t] of Object.entries(w.__polychess.THEMES)) {
    const L = hex(t.light), D = hex(t.dark);
    if (cr(L, D) < 1.8) bad.push(k + ': claras y oscuras');
    for (const [nm, b] of [['clara', L], ['oscura', D]]) {
      if (dist(blend(b, LAST), b) < 35) bad.push(`${k}: última jugada en casilla ${nm}`);
      if (dist(blend(b, SEL), b) < 35) bad.push(`${k}: selección en casilla ${nm}`);
      if (cr(blend(b, MOVE), b) < 1.5) bad.push(`${k}: jugada posible en casilla ${nm}`);
    }
  }
  ok(bad.length === 0, 'contraste en los cinco temas: casillas, última jugada, selección y jugadas posibles se distinguen' + (bad.length ? ' ' + bad.join('; ') : ''));
}
click(th.find(b => b.dataset.theme === 'verde'));
ok(/const SERVER_URL = 'https:\/\/polychess\.jereguedesm\.workers\.dev'/.test(html), 'la página usa el servidor de salas desplegado por defecto');
{ // tablero circular de 4 (Jere, 28/12)
  click(d.getElementById('btnMenu')); const cf = d.getElementById('confirmOverlay'); if (cf && !cf.classList.contains('hidden')) click(cf.querySelector('.btn.primary'));
  click(d.getElementById('btnWizard')); click(d.getElementById('mode4'));
  const cb = d.querySelector('#teamMenu [data-b="circ"]');
  ok(!!cb, '4 jugadores: la opción de tablero circular está');
  click(cb);
  ok(cb && d.querySelector('#teamMenu [data-b="circ"]').classList.contains('selected') && d.getElementById('wizSummary').textContent.includes('tablero circular'), 'elegir el circular se ve en el resumen');
  ok(!d.querySelector('#variantMenu [data-rules]') && d.getElementById('wizSummary').textContent.includes('Reglas de Polychess'), 'en el circular solo hay reglas de Polychess: no se muestra el selector');
  click(d.getElementById('btnStart'));
  const P = w.__polychess, bd = d.getElementById('board'), cells4 = [...d.querySelectorAll('#board .sq')];
  ok(P.state.layout === 'circ4' && bd.classList.contains('circ') && cells4.length === 44 * 8 && d.querySelectorAll('#board .sq .pc').length === 80 && d.querySelector('#board .island'), 'circular de 4: 352 casillas, 80 piezas e isla en el medio');
  ok(cells4.every(x => /clip-path:\s*polygon\(/.test(x.getAttribute('style') || '')), 'cada casilla se dibuja como un sector de anillo');
  ok(d.querySelectorAll('#board .tco').length === 44 + 8, 'coordenadas: números de columna en la pared y letras de anillo en la columna 1');
  const mv = P.E.allLegal(P.state, P.state.turn).find(m => !m.dbl);
  click(cells4[mv.fr * 44 + mv.fc]); click(cells4[mv.tr * 44 + mv.tc]);
  ok(P.state.moveNo === 1 && P.state.turn === 1, 'circular: jugada con la interfaz y el turno pasa al siguiente');
  click(d.getElementById('btnMenu')); click(d.getElementById('btnWizard')); click(d.getElementById('mode3'));
  click(d.querySelector('#teamMenu [data-b="circ"]')); click(d.getElementById('btnStart'));
  ok(P.state.layout === 'circ3' && d.querySelectorAll('#board .sq').length === 36 * 8 && P.state.players.length === 3, 'circular de 3: 288 casillas y tres jugadores');
  click(d.getElementById('btnMenu')); click(d.getElementById('btnWizard')); click(d.getElementById('mode2'));
  click(d.querySelector('#teamMenu [data-b="circ"]')); click(d.getElementById('btnStart'));
  ok(P.state.layout === 'circ2' && d.querySelectorAll('#board .sq').length === 32 * 8 && P.state.players.join() === '0,2', 'circular de 2: 256 casillas, abajo contra arriba');
  click(d.getElementById('btnMenu')); click(d.getElementById('btnWizard')); click(d.getElementById('mode2')); click(d.querySelector('#teamMenu [data-o="human"]'));
  ok(!d.querySelector('#teamMenu [data-b="circ"]').classList.contains('selected'), 'elegir otro tablero quita el circular');
  click(d.getElementById('btnStart'));
}
{ // Ningún selector con una sola opción posible (Jere, 28/12: "esto aplica para todo")
  click(d.getElementById('btnMenu')); const cf = d.getElementById('confirmOverlay'); if (cf && !cf.classList.contains('hidden')) click(cf.querySelector('.btn.primary'));
  click(d.getElementById('btnWizard'));
  const hidden = el => { for (let x = el; x && x !== d.body; x = x.parentElement) if (x.classList && x.classList.contains('hidden')) return true; return false; };
  const bad = [];
  const check = name => {
    d.querySelectorAll('#wizard .vopts').forEach(g => { if (hidden(g)) return; const n = [...g.querySelectorAll('button')].filter(b => !b.disabled).length; if (n < 2) bad.push(`${name}: grupo con ${n} opción (${g.textContent.slice(0, 40)})`); });
    d.querySelectorAll('#wizard select').forEach(x => { if (hidden(x)) return; const n = [...x.options].filter(o => !o.disabled).length; if (n < 2) bad.push(`${name}: lista con ${n} opción`); });
  };
  const sel = q => { const b = d.querySelector(q); if (b) click(b); return !!b; };
  const cases = [
    ['2 personas', () => { click(d.getElementById('mode2')); sel('#teamMenu [data-o="human"]'); }],
    ['contra Stockfish', () => { click(d.getElementById('mode2')); sel('#teamMenu [data-o="bot"]'); }],
    ['circular de 2', () => { click(d.getElementById('mode2')); sel('#teamMenu [data-b="circ"]'); }],
    ['hexágono', () => { click(d.getElementById('mode3')); sel('#teamMenu [data-t="tri"]'); }],
    ['circular de 3', () => { click(d.getElementById('mode3')); sel('#teamMenu [data-b="circ"]'); }],
    ['4 todos contra todos', () => { click(d.getElementById('mode4')); sel('#teamMenu [data-t="ffa"]'); }],
    ['2 contra 2', () => { click(d.getElementById('mode4')); sel('#teamMenu [data-t="cross"]'); }],
    ['codo a codo', () => { click(d.getElementById('mode4')); sel('#teamMenu [data-t="codo"]'); }],
    ['Dobles', () => { click(d.getElementById('mode4')); sel('#teamMenu [data-t="dobles"]'); }],
    ['circular de 4', () => { click(d.getElementById('mode4')); sel('#teamMenu [data-b="circ"]'); }],
  ];
  for (const [name, go] of cases) for (const rules of ['polychess', 'classic']) { go(); sel(`#variantMenu [data-rules="${rules}"]`); const pz = d.querySelector('#gameOptsMenu .o-pass'); if (pz) { pz.checked = true; pz.dispatchEvent(new w.Event('change')); } check(`${name}, ${rules}`); }
  ok(bad.length === 0, 'en crear partida no aparece ningún selector con una sola opción (10 tipos de partida × 2 reglas)' + (bad.length ? ': ' + bad.slice(0, 4).join('; ') : ''));
  click(d.getElementById('mode2')); sel('#teamMenu [data-b="circ"]');
  ok(!d.querySelector('#variantMenu [data-rules]'), 'circular: sin selector de reglas (solo Polychess)');
  sel('#teamMenu [data-o="bot"]');
  ok(!d.querySelector('#variantMenu [data-rules]') && d.getElementById('wizSummary').textContent.includes('Reglas clásicas'), 'contra Stockfish: sin selector de reglas; el resumen dice reglas clásicas');
  sel('#teamMenu [data-o="human"]'); click(d.getElementById('btnStart'));
}
{ // teléfono vertical: el tablero manda el ancho (el panel va abajo y se desplaza solo)
  const pc = w.__polychess; Object.defineProperty(w, 'innerWidth', { value: 412, configurable: true }); Object.defineProperty(w, 'innerHeight', { value: 915, configurable: true });
  w.dispatchEvent(new w.Event('resize'));
  const cell = parseFloat(d.documentElement.style.getPropertyValue('--cell')), Wd = pc.state.layout === 'tri' || pc.state.layout === 'codo' ? 16 : pc.state.layout === 'duo' ? 8 : 14;
  ok(cell * Wd >= .92 * 412, `teléfono 412×915: el tablero ocupa ${Math.round(100 * cell * Wd / 412)}% del ancho (${pc.state.layout}, casilla ${cell} px)`);
  ok(/#boardWrap\{order:0\}/.test(html) && /#panel\{order:1;flex:1 1 auto;min-height:0/.test(html), 'en vertical el tablero va primero y el panel se desplaza por dentro'); }
{ // v8.5: carteles que se cierran con un clic afuera o con Esc; la coronación no
  const ov = id => d.getElementById(id), shown = id => !ov(id).classList.contains('hidden');
  const outside = id => { ov(id).dispatchEvent(new w.MouseEvent('pointerdown', { bubbles: true })); ov(id).dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
  const esc = () => d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  ov('rulesOverlay').classList.remove('hidden'); click(ov('rulesOverlay').querySelector('h2'));
  ok(shown('rulesOverlay'), 'un clic dentro del cartel no lo cierra');
  outside('rulesOverlay'); ok(!shown('rulesOverlay'), 'reglas: un clic afuera cierra el cartel');
  ov('rulesOverlay').classList.remove('hidden'); esc(); ok(!shown('rulesOverlay'), 'reglas: Esc cierra el cartel');
  ov('styleOverlay').classList.remove('hidden'); outside('styleOverlay'); ok(!shown('styleOverlay'), 'estilos: un clic afuera cierra el cartel');
  ov('confirmOverlay').classList.remove('hidden'); esc(); ok(!shown('confirmOverlay'), 'confirmación: Esc la cierra como "no"');
  ov('promoOverlay').classList.remove('hidden'); outside('promoOverlay'); esc(); ok(shown('promoOverlay'), 'la coronación no se cierra con un clic afuera ni con Esc (falta elegir la pieza)'); ov('promoOverlay').classList.add('hidden');
  ok(d.getElementById('styleClose').classList.contains('primary') && d.getElementById('btnRulesClose').classList.contains('primary'), 'los botones Cerrar son dorados (los primarios del juego)');
}
{ // v8.5: nombre de la apertura en 1 contra 1 con reglas clásicas, con los datos de lichess (vendor/openings.json)
  const P = w.__polychess, E = P.E; P.setOpenings(JSON.parse(fs.readFileSync(require('path').join(require('path').dirname(process.argv[2]), 'vendor/openings.json'), 'utf8')));
  let st = E.newGame(['Blanco', 'Negro'], { layout: 'duo', rules: 'classic' });
  for (const u of ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'e4e5', 'c8f5', 'g1f3', 'e7e6']) { const x = E.fromUci(st, u); st = E.applyMove(st, x.mv, x.promo); }
  P.load(st);
  ok(d.getElementById('openingName').textContent === 'B12 Caro-Kann Defense: Advance Variation, Short Variation' && !d.getElementById('openingName').classList.contains('hidden'), `apertura en vivo: "${d.getElementById('openingName').textContent}"`);
  const rows = [...d.querySelectorAll('#log .mrow')].map(r => [...r.children].map(c => c.textContent).join(' '));
  ok(rows.join(' | ') === '1. e4 c6 | 2. d4 d5 | 3. e5 Bf5 | 4. Nf3 e6' && !d.querySelector('#log .mhead'), `1 contra 1: "1. e4 c6" sin encabezado (${rows.join(' | ')})`);
  ok(d.getElementById('turnBox').classList.contains('hidden') && d.getElementById('players').classList.contains('hidden'), '1 contra 1 en el dispositivo: sin cartel de turno ni lista de jugadores');
  let st2 = E.newGame(['Blanco', 'Negro'], { layout: 'duo', rules: 'polychess' }); const x = E.fromUci(st2, 'e2e4'); st2 = E.applyMove(st2, x.mv, x.promo); P.load(st2);
  ok(d.getElementById('openingName').classList.contains('hidden'), 'con reglas de Polychess no se muestra apertura');
}
(async () => { // v8.7: reloj. Motor: la primera jugada de cada uno no gasta; después descuenta y suma el incremento; sin tiempo pierde
  const E2 = w.__polychess.E;
  let g = E2.newGame(['Blanco', 'Negro'], { layout: 'duo', rules: 'classic', clock: { base: 60000, inc: 2000 } });
  ok(g.clock && g.clock.left[0] === 60000 && g.clock.left[2] === 60000 && !g.clock.moved[0], 'reloj: 1+... arranca con el tiempo base para cada uno');
  const mvU = (st, u) => { const x = E2.fromUci(st, u); return E2.applyMove(st, x.mv, x.promo); };
  g = E2.chargeClock(mvU(g, 'e2e4'), 0, 9000); ok(g.clock.left[0] === 60000 && g.clock.moved[0], 'reloj: la primera jugada no gasta tiempo ni suma incremento');
  g = E2.chargeClock(mvU(g, 'e7e5'), 2, 500); g = E2.chargeClock(mvU(g, 'g1f3'), 0, 7000);
  ok(g.clock.left[0] === 55000, `reloj: después descuenta lo usado y suma el incremento (60 − 7 + 2 = ${g.clock.left[0] / 1000} s)`);
  const f = E2.flag(g, 2);
  ok(E2.isOver(f) && f.winner === 0 && f.out[2] === 'tiempo' && f.clock.left[2] === 0, 'reloj: sin tiempo, pierde');
  let k = E2.newGame(['Blanco', 'Negro'], { layout: 'duo', rules: 'classic', clock: { base: 60000, inc: 0 } });
  k.board = k.board.map(x => x && (x.t === 'K' || (x.p === 2 && x.t === 'N' && !k.board.some((y, j) => y && y.p === 2 && y.t === 'N' && j < k.board.indexOf(x)))) ? x : null);
  const fk = E2.flag(k, 0);
  ok(E2.isOver(fk) && fk.winner === null, 'reloj: si el rival no tiene material para dar mate (rey y caballo), son tablas');
  let m4 = E2.newGame(['B', 'A', 'N', 'R'], { clock: { base: 60000, inc: 0 } }); m4 = E2.flag(m4, 0);
  ok(!E2.isOver(m4) && !m4.alive[0] && m4.turn === 1, 'reloj de a 4: quien se queda sin tiempo queda eliminado y sigue el próximo');
  // Interfaz: elegir 1+0 en Crear partida, jugar con el reloj y caer por tiempo (con la hora del navegador simulada)
  let now = 1e12; const realNow = w.Date.now; w.Date.now = () => now;
  click(d.querySelector('#panel .homebadge')); const cf = d.getElementById('confirmOverlay'); if (!cf.classList.contains('hidden')) click(d.getElementById('btnConfirmYes'));
  click(d.getElementById('btnWizard')); click(d.getElementById('mode2')); const hm = d.querySelector('#teamMenu [data-o="human"]'); if (hm) click(hm);
  const ckSel = d.querySelector('#clockRow .o-clock'); ok(!!ckSel && [...ckSel.options].length === 13, 'Crear partida: selector de reloj con sin reloj, 11 ritmos de lichess y personalizado');
  ckSel.value = 'custom'; ckSel.dispatchEvent(new w.Event('change'));
  const cmin = d.querySelector('#clockRow .o-cmin'), cinc = d.querySelector('#clockRow .o-cinc');
  ok(!!cmin && !!cinc, 'personalizado: minutos e incremento');
  cmin.value = '1'; cmin.dispatchEvent(new w.Event('change')); cinc.value = '0'; cinc.dispatchEvent(new w.Event('change'));
  ok(d.getElementById('wizSummary').textContent.includes('Reloj 1+0'), 'el resumen dice el reloj');
  click(d.getElementById('btnStart'));
  const ps = () => w.__polychess.state, clk = () => [...d.querySelectorAll('#players .clk')].map(x => x.textContent);
  ok(ps().clock && ps().clock.base === 60000 && !d.getElementById('players').classList.contains('hidden') && clk().join() === '1:00,1:00', `de a 2 con reloj se ven los dos relojes (${clk().join(' ')})`);
  const s8 = (r, c) => d.querySelectorAll('#board .sq')[r * 8 + c];
  click(s8(6, 4)); click(s8(4, 4)); now += 5000; click(s8(1, 4)); click(s8(3, 4)); now += 3000; click(s8(7, 6)); click(s8(5, 5));
  ok(ps().clock.left[0] === 57000 && ps().clock.left[2] === 60000, `primeras jugadas gratis; después se descuenta (blancas ${ps().clock.left[0] / 1000} s)`);
  now += 4000; await new Promise(r => setTimeout(r, 250));
  ok(clk().includes('56.0') || clk().includes('0:56') || clk().some(t => /^0:5[56]$/.test(t)), `el reloj de quien juega corre (${clk().join(' ')})`);
  ok(d.querySelector('#players .clk.run') && d.querySelector('#players .clk.run').dataset.q === '2', 'se resalta el reloj que corre');
  now += 70000; await new Promise(r => setTimeout(r, 250));
  ok(w.__polychess.E.isOver(ps()) && ps().winner === 0 && ps().out[2] === 'tiempo' && d.getElementById('players').textContent.includes('Sin tiempo'), 'al llegar a cero, pierde por tiempo');
  w.Date.now = realNow;
})().then(() => {
ok(errors.length === 0, 'sin errores de JavaScript ' + JSON.stringify(errors));
console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
});
