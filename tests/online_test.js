// Prueba del modo en línea con cuatro ventanas simuladas y una red falsa en memoria que imita a PeerJS.
// Uso: node online_test.js <html>   (necesita jsdom: npm install jsdom)
const fs = require('fs');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const html = fs.readFileSync(process.argv[2], 'utf8');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok  : ' : 'FAIL: ') + m); if (!c) fails++; };
const tick = (ms = 30) => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 3000) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await tick(20); } return false; }; // espera por condición, no por tiempo fijo

// ---------- Red falsa ----------
const bus = new Map();
class Emitter {
  constructor() { this.h = {}; }
  on(e, f) { (this.h[e] = this.h[e] || []).push(f); return this; }
  emit(e, ...a) { (this.h[e] || []).forEach(f => f(...a)); }
}
class FakeConn extends Emitter {
  constructor(peerId) { super(); this.peer = peerId; this.open = false; this.other = null; }
  send(msg) {
    if (!this.open) return;
    const o = this.other, data = JSON.parse(JSON.stringify(msg));
    setTimeout(() => { if (o.open) o.emit('data', data); }, 2);
  }
  close() {
    if (!this.open && !this.other.open) return;
    this.open = false; this.other.open = false;
    setTimeout(() => { this.emit('close'); this.other.emit('close'); }, 2);
  }
}
let anon = 0;
class FakePeer extends Emitter {
  constructor(id) {
    super();
    this.id = id || 'anon-' + (++anon);
    this.conns = [];
    setTimeout(() => {
      if (bus.has(this.id)) { this.emit('error', { type: 'unavailable-id' }); return; }
      bus.set(this.id, this); this.emit('open', this.id);
    }, 3);
  }
  connect(id) {
    const a = new FakeConn(id), b = new FakeConn(this.id);
    a.other = b; b.other = a;
    this.conns.push(a);
    setTimeout(() => {
      const t = bus.get(id);
      if (!t) { this.emit('error', { type: 'peer-unavailable' }); return; }
      t.conns.push(b);
      t.emit('connection', b);
      a.open = b.open = true;
      setTimeout(() => { b.emit('open'); a.emit('open'); }, 2);
    }, 3);
    return a;
  }
  reconnect() {}
  destroy() { this.conns.forEach(c => c.close()); if (bus.get(this.id) === this) bus.delete(this.id); }
}

function openWindow(name, url = 'http://localhost/?servidor=') { // ?servidor= vacío: conexión directa (P2P), la que simula esta prueba
  const errors = [];
  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url,
    beforeParse(w) { w.Peer = FakePeer; w.addEventListener('error', e => errors.push(e.message)); } });
  const w = dom.window, d = w.document;
  const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  return {
    name, w, d, errors, click,
    $: id => d.getElementById(id),
    sq: (r, c) => d.querySelectorAll('#board .sq')[r * 14 + c],
    visible: id => !d.getElementById(id).classList.contains('hidden'),
    pc: () => w.__polychess,
    move(fr, fc, tr, tc) { click(this.sq(fr, fc)); click(this.sq(tr, tc)); },
  };
}

(async () => {
  const A = openWindow('A'), B = openWindow('B'), C = openWindow('C'), D = openWindow('D');
  // Anfitrión crea la sala
  A.click(A.$('btnWizOnline'));
  ok(A.visible('online') && A.visible('createBox'), 'pantalla de juego en línea, con la sala por crear');
  A.$('nameInput').value = 'Ana';
  A.click(A.$('btnCreate'));
  await tick(60);
  ok(A.visible('lobby'), 'sala creada');
  const code = A.$('lobbyCode').textContent;
  ok(/^[A-Z2-9]{5}$/.test(code), 'código de 5 caracteres: ' + code);
  ok(A.$('lobbyLink').textContent.endsWith('?sala=' + code + '&servidor='), 'link para compartir con el código (y la conexión directa elegida)');

  // Tres invitados se unen
  for (const [P, n] of [[B, 'Beto'], [C, 'Caro'], [D, 'Dani']]) {
    P.click(P.$('btnOnline'));
    P.$('nameInput').value = n;
    P.$('codeInput').value = code.toLowerCase();
    P.click(P.$('btnJoin'));
  }
  await tick(100);
  ok([B, C, D].every(P => P.visible('lobby') && P.$('lobbyCode').textContent === code), 'los tres invitados ven la sala');

  // Cada uno toma un lugar
  const claim = (P, q) => P.click(P.d.querySelector(`.seatbtn[data-q="${q}"][data-a="claim"]`));
  claim(A, 0); await tick(40);
  claim(B, 1); await tick(40);
  ok(!B.d.querySelector('.seatbtn[data-q="0"]'), 'un lugar tomado ya no se puede tomar');
  claim(C, 2); await tick(40);
  ok(A.$('btnLobbyStart').disabled, 'no se puede empezar con lugares libres');
  claim(D, 3); await tick(60);
  ok(!A.$('btnLobbyStart').disabled, 'con los cuatro lugares se puede empezar');
  ok(A.$('lobbyDiag').textContent.includes('jugador 1: conectada') && A.$('lobbyDiag').textContent.includes('jugador 3: conectada'), 'el anfitrión ve el estado de cada conexión entrante');
  const bs = B.d.querySelector('.seatstylepick[data-q="1"]');
  ok(bs && !B.d.querySelector('.seatstylepick[data-q="0"]'), 'cada uno elige estilo solo en sus lugares');
  bs.dispatchEvent(new B.w.MouseEvent('click', { bubbles: true }));
  ok(!B.$('styleOverlay').classList.contains('hidden') && B.d.querySelectorAll('#styleList .styleopt').length === 7, 'en la sala se abre la galería de estilos');
  B.d.querySelector('#styleList .styleopt[data-style="letras"]').dispatchEvent(new B.w.MouseEvent('click', { bubbles: true })); await tick(40);
  ok(A.$('seats').textContent.includes('Letras'), 'el estilo elegido llega a la sala');
  ok(B.$('btnLobbyStart').classList.contains('hidden'), 'solo el anfitrión ve Empezar');
  ok(D.$('seats').textContent.includes('Dani (vos)') && D.$('seats').textContent.includes('Ana'), 'nombres en la sala');

  // Chat en la sala
  const say = (P, text, ctrl) => { P.$('chatInput').value = text; P.$('chatInput').dispatchEvent(new P.w.KeyboardEvent('keydown', { key: 'Enter', ctrlKey: !!ctrl, bubbles: true })); };
  ok(B.visible('chat') && B.$('chat').parentElement.id !== 'panel', 'chat visible en la sala');
  say(B, 'hola <b>todos</b>'); await tick(40);
  ok([A, C, D].every(P => P.$('chatLog').textContent.includes('Beto:hola <b>todos</b>')), 'mensaje general llega a todos, sin HTML inyectado');
  say(C, 'secreto', true); await tick(40);
  ok(!A.$('chatLog').textContent.includes('secreto') && C.$('chatHint').textContent.includes('no se envió') && C.$('chatInput').value === 'secreto', 'Ctrl+Enter sin equipos no manda nada y avisa');
  C.pc().net.hostConn.send({ type: 'chat', text: 'colado', scope: 'team' }); await tick(40);
  ok(!A.$('chatLog').textContent.includes('colado'), 'el anfitrión rechaza chat de equipo sin equipos');
  C.$('chatInput').value = '';
  A.click(A.$('btnLobbyStart'));
  await tick(60);
  ok([A, B, C, D].every(P => P.visible('game') && P.d.querySelectorAll('#board .sq .pc').length === 64), 'la partida arranca en las cuatro ventanas');
  ok(C.sq(7, 0).querySelector('.pc.tok.letras'), 'el estilo de Azul se ve en todos los dispositivos');
  ok(A.$('turnWho').textContent.includes('te toca') && !B.$('turnWho').textContent.includes('te toca'), 'cada uno sabe si le toca');
  // Cada dispositivo ve su ejército abajo
  const rot = P => P.$('board').style.transform;
  ok(rot(A) === 'rotate(0deg)' && rot(B) === 'rotate(-90deg)' && rot(C) === 'rotate(-180deg)' && rot(D) === 'rotate(-270deg)', 'cada uno ve su ejército abajo');

  ok(A.$('chat').parentElement.id === 'panel' && A.$('chatLog').textContent.includes('hola'), 'el chat sigue en la partida con el historial');
  say(A, 'suerte'); await tick(40);
  ok(D.$('chatLog').textContent.includes('Ana:suerte'), 'el anfitrión también chatea');
  // Fuera de turno: B no puede seleccionar
  // (desde la v8.6, tocar una pieza propia fuera de turno la elige para un premove, que se juega recién en su turno)
  const mv0 = B.pc().state.moveNo;
  B.click(B.sq(7, 1)); B.click(B.sq(7, 3));
  ok(B.pc().state.moveNo === mv0 && B.sq(7, 1).querySelector('.pc') && B.sq(7, 1).classList.contains('pre') && B.sq(7, 3).classList.contains('pre'), 'fuera de turno no se mueve: queda como premove');
  B.click(B.sq(5, 5));
  ok(!B.d.querySelector('#board .sq.pre'), 'un clic en otra casilla cancela el premove');
  // Jugadas
  A.move(12, 7, 10, 7); await tick(40);
  ok([B, C, D].every(P => P.sq(10, 7).querySelector('.pc') && P.pc().state.turn === 1), 'la jugada de Blanco llega a todos');
  B.move(7, 1, 7, 3); await tick(40);
  ok(A.pc().state.turn === 2 && D.sq(7, 3).querySelector('.pc'), 'la jugada de Azul llega a todos');
  // Jugada ilegal o fuera de turno enviada a mano: el anfitrión la rechaza
  D.pc().net.hostConn.send({ type: 'move', mv: { fr: 7, fc: 12, tr: 7, tc: 10 } });
  await tick(40);
  ok(A.pc().state.turn === 2 && !A.sq(7, 10).querySelector('.pc'), 'el anfitrión rechaza jugadas fuera de turno');
  C.pc().net.hostConn.send({ type: 'move', mv: { fr: 0, fc: 7, tr: 5, tc: 7 } });
  await tick(40);
  ok(A.pc().state.turn === 2, 'el anfitrión rechaza jugadas ilegales');
  C.move(1, 6, 3, 6); await tick(40);
  D.move(6, 12, 6, 10); await tick(40);
  ok(A.pc().state.turn === 0 && B.pc().state.moveNo === 4, 'vuelta completa sincronizada');

  // Corte de conexión de un invitado
  D.pc().net.hostConn.close(); await tick(40);
  ok(A.visible('banner') && A.$('banner').textContent.includes('Rojo se desconectó'), 'el anfitrión avisa que Rojo se desconectó');
  ok(B.$('banner').textContent.includes('Rojo se desconectó'), 'los demás también ven el aviso');
  ok(D.visible('banner') && D.$('banner').textContent.includes('Se cortó la conexión'), 'el desconectado ve el aviso con Reconectar');
  D.click(D.$('btnReconnect')); await tick(80);
  ok(!A.visible('banner') && !D.visible('banner') && D.pc().state.moveNo === 4, 'reconecta y recupera su lugar y la partida');
  A.move(13, 6, 10, 9); await tick(40); // dama blanca en diagonal (camino libre por el peón movido)
  ok(D.pc().state.turn === 1, 'sigue sincronizado tras reconectar');

  // Alguien que llega tarde a una partida empezada
  const Z = openWindow('Z');
  Z.click(Z.$('btnOnline')); Z.$('codeInput').value = code; Z.click(Z.$('btnJoin')); await tick(80);
  ok(Z.visible('online') && Z.$('onlineStatus').textContent.includes('ya empezó'), 'sala llena: aviso para quien llega tarde');

  // Link con el código
  const L = openWindow('L', 'http://localhost/?sala=' + code + '&servidor=');
  ok(L.visible('online') && L.$('codeInput').value === code, 'el link abre directo para unirse');

  // Código inexistente
  const X = openWindow('X');
  X.click(X.$('btnOnline')); X.$('codeInput').value = 'ZZZZZ'; X.click(X.$('btnJoin')); await until(() => X.$('onlineStatus').textContent.includes('No hay una sala') && X.$('diagText').textContent.includes('Motivo:'));
  ok(X.$('onlineStatus').textContent.includes('No hay una sala'), 'código inexistente: aviso claro');

  // Diagnóstico de conexión
  ok(X.$('diagText').textContent.includes('Servidor de salas (PeerJS): conectado') && X.$('diagText').textContent.includes('Motivo: No hay una sala'), 'el diagnóstico distingue servidor de salas conectado y sala inexistente');
  ok(A.$('diagText').textContent.includes('conectado (sala creada)'), 'el diagnóstico del anfitrión muestra la sala creada');
  X.click(X.$('btnDiagTest')); await tick(80);
  ok(X.$('diagText').textContent.includes('Motivo:') && X.errors.length === 0, 'Probar conexión informa el resultado sin errores');
  X.$('turnUrl').value = 'turn:ejemplo.org:3478'; X.$('turnUrl').dispatchEvent(new X.w.Event('change'));
  ok(JSON.parse(X.w.localStorage.getItem('polychess_prefs')).turn.url === 'turn:ejemplo.org:3478', 'se puede cargar un servidor TURN propio');

  // Se cae el anfitrión
  A.pc().net.peer.destroy(); await tick(40);
  ok(B.$('banner').textContent.includes('Se cortó la conexión con quien creó la sala'), 'si se cae el anfitrión, los demás lo ven');

  // ---------- Sala 2 contra 2 ----------
  const [A2, B2, C2, D2] = ['A2', 'B2', 'C2', 'D2'].map(n => openWindow(n));
  A2.click(A2.d.querySelector('#teamMenu [data-t="cross"]'));
  A2.click(A2.d.querySelector('#variantMenu [data-m="bughouse"]'));
  A2.click(A2.d.querySelector('#variantMenu [data-s="mixed"]'));
  const p2 = A2.d.querySelector('#gameOptsMenu .o-pass'); p2.checked = true; p2.dispatchEvent(new A2.w.Event('change'));
  A2.click(A2.$('btnWizOnline'));
  A2.$('nameInput').value = 'Ana'; A2.click(A2.$('btnCreate')); await tick(60);
  const code2 = A2.$('lobbyCode').textContent;
  ok(A2.$('lobbyVariant').textContent.includes('2 contra 2, Bughouse') && A2.$('lobbyVariant').textContent.includes('un sorteo distinto para cada jugador'), 'la sala muestra el tipo de partida y la posición 960');
  for (const [P, n] of [[B2, 'Beto'], [C2, 'Caro'], [D2, 'Dani']]) {
    P.click(P.$('btnOnline')); P.$('nameInput').value = n; P.$('codeInput').value = code2; P.click(P.$('btnJoin'));
  }
  await tick(100);
  ok(D2.$('lobbyVariant').textContent.includes('Bughouse'), 'los invitados ven el tipo de partida');
  ok(D2.$('lobbyVariant').textContent.includes('Pasar el turno: sí, 3 pases por jugador'), 'la sala muestra las opciones elegidas');
  say(A2, 'secreto en la sala', true); await tick(40);
  ok(!B2.$('chatLog').textContent.includes('secreto en la sala') && A2.$('chatScope').querySelector('option[value="team"]').disabled, 'en la sala de espera solo hay chat general');
  A2.$('chatInput').value = '';
  claim(A2, 0); await tick(30); claim(B2, 1); await tick(30); claim(C2, 2); await tick(30); claim(D2, 3); await tick(50);
  A2.click(A2.$('btnLobbyStart')); await tick(60);
  ok(B2.pc().state.teams && B2.pc().state.teamRule === 'bughouse', 'la partida arranca en 2 contra 2 para todos');
  ok(A2.pc().state.opts.c960 === 'mixed' && [B2, C2, D2].every(P => JSON.stringify(P.pc().state.board) === JSON.stringify(A2.pc().state.board)), '960 en línea: todos reciben el mismo sorteo del anfitrión');
  // chat de equipo: Blanco (A2) y Azul (B2) son equipo
  say(A2, 'vamos por Rojo', true); await tick(40);
  ok(D2.$('chatLog').textContent.includes('vamos por Rojo') && !B2.$('chatLog').textContent.includes('vamos por Rojo') && !C2.$('chatLog').textContent.includes('vamos por Rojo'), 'chat de equipo: solo lo ve el compañero (Rojo)');
  ok(!B2.$('chatScope').querySelector('option[value="team"]').disabled, 'opción Equipo habilitada');
  say(C2, 'hola a todos'); await tick(40);
  ok(A2.$('chatLog').textContent.includes('hola a todos') && D2.$('chatLog').textContent.includes('hola a todos'), 'chat general en 2 contra 2');
  ok(!C2.$('btnPass').classList.contains('hidden') && C2.$('btnPass').disabled && !A2.$('btnPass').disabled, 'Pasar habilitado solo para quien tiene el turno');
  C2.pc().net.hostConn.send({ type: 'pass' }); await tick(30);
  ok(A2.pc().state.turn === 0, 'el anfitrión rechaza pases fuera de turno');
  A2.click(A2.$('btnPass')); await tick(40);
  ok(B2.pc().state.turn === 1 && B2.$('players').textContent.includes('pases: 2'), 'el anfitrión pasa y todos lo ven');
  B2.click(B2.$('btnPass')); await tick(40);
  ok(A2.pc().state.passesUsed[1] === 1 && A2.pc().state.over && B2.visible('winOverlay') && B2.$('winText').textContent === 'Empate', 'un invitado pasa; dos pases seguidos terminan en empate para todos');
  A2.click(A2.$('btnAgain')); await tick(50);
  ok(!B2.pc().state.over && B2.pc().state.turn === 0, 'el anfitrión empieza otra partida');
  // una jugada normal en 2 contra 2
  A2.move(12, 7, 10, 7); await tick(40);
  // dama de refuerzo en línea: escena armada en el anfitrión, la coloca Azul desde su dispositivo
  const E2 = A2.w.eval('Engine');
  const tg2 = E2.newGame(['Blanco', 'Azul', 'Negro', 'Rojo'], { variant: 'teams', teamRule: 'refuerzo' });
  tg2.board = tg2.board.map(() => null);
  [[7, 0, 1, 'K'], [7, 13, 3, 'K'], [5, 12, 3, 'P']].forEach(([r, c, p, t]) => { tg2.board[E2.id(r, c)] = { p, t, m: true }; });
  tg2.alive = [false, true, false, true]; tg2.duels[0].result = 2; tg2.awaitQueen = 1; tg2.turn = 2; tg2.colors = ['blanco', 'azul', 'negro', 'rojo'];
  A2.pc().load(tg2); await tick(40);
  ok(B2.$('turnWho').textContent.includes('tocá una casilla') && !C2.$('turnWho').textContent.includes('tocá'), 'solo Azul puede colocar su dama');
  C2.pc().net.hostConn.send({ type: 'queen', r: 5, c: 0 }); await tick(30);
  ok(A2.pc().state.awaitQueen === 1, 'el anfitrión rechaza que otro coloque la dama');
  B2.click(B2.sq(5, 0)); await tick(40);
  ok([A2, C2, D2].every(P => P.sq(5, 0).querySelector('.pc')) && D2.pc().state.turn === 3, 'Azul coloca la dama y todos la ven; juega Rojo');

  // ---------- Sala 2 contra 2 con niebla ----------
  const [A3, B3, C3, D3] = ['A3', 'B3', 'C3', 'D3'].map(n => openWindow(n));
  A3.click(A3.d.querySelector('#teamMenu [data-t="cross"]'));
  const fg = A3.d.querySelector('#variantMenu .o-fog'); fg.checked = true; fg.dispatchEvent(new A3.w.Event('change'));
  A3.click(A3.$('btnWizOnline'));
  ok(A3.$('createSummary').textContent.includes('niebla de guerra'), 'la sala por crear muestra la niebla');
  A3.$('nameInput').value = 'Ana'; A3.click(A3.$('btnCreate')); await tick(60);
  const code3 = A3.$('lobbyCode').textContent;
  for (const P of [B3, C3, D3]) { P.click(P.$('btnOnline')); P.$('codeInput').value = code3; P.click(P.$('btnJoin')); }
  await tick(100);
  ok(C3.$('lobbyVariant').textContent.includes('niebla de guerra'), 'la sala avisa que hay niebla');
  claim(A3, 0); await tick(30); claim(B3, 1); await tick(30); claim(C3, 2); await tick(30); claim(D3, 3); await tick(50);
  A3.click(A3.$('btnLobbyStart')); await tick(60);
  const pieces = (P, f) => P.pc().state.board.filter(x => x && f(x)).length;
  ok(pieces(C3, x => x.p === 0 || x.p === 3) === 0 && pieces(C3, x => x.p === 1 || x.p === 2) === 32, 'el invitado recibe solo las piezas de su equipo (no se puede espiar)');
  ok(A3.d.querySelectorAll('#board .sq.fog').length > 50 && !A3.sq(0, 7).querySelector('.pc') && A3.sq(0, 7).classList.contains('fog'), 'el anfitrión también ve el tablero tapado');
  ok(B3.sq(5, 2).classList.contains('fog') === false && B3.sq(13, 7).classList.contains('fog'), 'cada equipo ve lo que descubren sus piezas');
  ok(!A3.d.querySelector('#board .sq.check'), 'sin aviso de rey atacado con niebla');
  A3.move(12, 7, 10, 7); await tick(40);
  ok(!C3.pc().state.log.some(l => l.startsWith('Blanco')) && D3.pc().state.log.some(l => l.startsWith('Blanco')), 'el registro de jugadas también llega filtrado');
  B3.move(7, 1, 7, 3); await tick(40);
  ok(C3.pc().state.turn === 2 && A3.pc().state.turn === 2, 'la partida avanza con niebla');
  // Tablas y rendición por P2P: ofrece un invitado, aceptan los otros tres, incluido el anfitrión
  B3.click(B3.$('btnDrawOffer')); await tick(60);
  ok(!A3.$('drawBox').classList.contains('hidden') && !A3.$('btnDrawYes').classList.contains('hidden') && B3.$('btnDrawYes').classList.contains('hidden'), 'P2P: la oferta de tablas llega; quien la hizo no la puede aceptar');
  for (const P of [A3, C3]) { P.click(P.$('btnDrawYes')); await tick(50); }
  ok(!A3.pc().E.isOver(A3.pc().state) && A3.pc().state.drawOffer.yes.length === 2, 'P2P: con dos de tres todavía no hay tablas');
  D3.click(D3.$('btnDrawNo')); await tick(60);
  ok(!A3.pc().state.drawOffer && A3.$('drawBox').classList.contains('hidden'), 'P2P: un rechazo anula la oferta');
  C3.click(C3.$('btnResign')); C3.click(C3.$('btnConfirmYes')); await tick(60);
  ok(A3.pc().state.duels.some(x => x.result !== null), 'P2P: quien se rinde pierde su duelo');

  const errs = [A, B, C, D, Z, L, X, A2, B2, C2, D2, A3, B3, C3, D3].flatMap(P => P.errors);
  ok(errs.length === 0, 'sin errores de JavaScript ' + JSON.stringify(errs));
  console.log(fails ? fails + ' FALLAS' : 'Todo OK');
  process.exit(fails ? 1 : 0);
})();
