// Prueba de la página con el servidor de salas real (wrangler dev local) y cuatro ventanas simuladas.
// Uso: (en server/) npx wrangler dev --port 8787   y después
//      JSDOM_PATH=... node tests/online_server_test.js index.html [http://127.0.0.1:8787]
const fs = require('fs');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const html = fs.readFileSync(process.argv[2], 'utf8');
const SERVER = process.argv[3] || 'http://127.0.0.1:8787';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok  : ' : 'FAIL: ') + m); if (!c) fails++; };
const tick = (ms = 30) => new Promise(r => setTimeout(r, ms));
async function until(pred, ms = 4000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (pred()) return true; await tick(15); } return false; }

function openWindow(name) {
  const errors = [];
  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/?servidor=' + encodeURIComponent(SERVER),
    beforeParse(w) { w.Peer = function () { throw new Error('no debería usar P2P'); }; w.addEventListener('error', e => errors.push(e.message)); } });
  const w = dom.window, d = w.document;
  const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  return { name, w, d, errors, click, $: id => d.getElementById(id),
    sq: (r, c) => d.querySelectorAll('#board .sq')[r * 14 + c],
    visible: id => !d.getElementById(id).classList.contains('hidden'),
    pc: () => w.__polychess,
    move(fr, fc, tr, tc) { click(this.sq(fr, fc)); click(this.sq(tr, tc)); },
    close() { try { w.__polychess.net.ws && w.__polychess.net.ws.close(); } catch (e) {} w.close(); } };
}

(async () => {
  const [A, B, C, D] = ['A', 'B', 'C', 'D'].map(openWindow);
  A.click(A.$('btnWizard'));
  A.click(A.d.querySelector('#teamMenu [data-t="cross"]'));
  A.click(A.d.querySelector('#variantMenu [data-m="subita"]'));
  A.click(A.d.querySelector('#variantMenu [data-s="same"]'));
  const fg = A.d.querySelector('#variantMenu .o-fog'); fg.checked = true; fg.dispatchEvent(new A.w.Event('change'));
  A.click(A.$('btnWizOnline'));
  A.$('nameInput').value = 'Ana'; A.click(A.$('btnCreate'));
  ok(await until(() => A.visible('lobby') && A.$('lobbyCode').textContent.length === 5), 'sala creada en el servidor');
  const code = A.$('lobbyCode').textContent;
  ok(A.$('lobbyLink').textContent.includes('sala=' + code) && A.$('lobbyLink').textContent.includes('servidor='), 'el link para compartir lleva el servidor elegido');
  ok(!A.$('btnLobbyStart').classList.contains('hidden') && A.pc().net.isAdmin && A.pc().mode === 'guest', 'quien crea la sala la administra (botón Empezar)');
  ok(A.$('lobbyVariant').textContent.includes('Muerte súbita') && A.$('lobbyVariant').textContent.includes('niebla') && A.$('lobbyVariant').textContent.includes('960'), 'la sala muestra modo, niebla y 960');
  for (const [P, n] of [[B, 'Beto'], [C, 'Caro'], [D, 'Dani']]) {
    P.click(P.$('btnOnline')); P.$('nameInput').value = n; P.$('codeInput').value = code.toLowerCase(); P.click(P.$('btnJoin'));
  }
  ok(await until(() => [B, C, D].every(P => P.visible('lobby') && P.$('lobbyCode').textContent === code)), 'los otros tres entran con el código');
  ok([B, C, D].every(P => P.$('btnLobbyStart').classList.contains('hidden')), 'solo el administrador ve Empezar');
  const claim = (P, q) => P.click(P.d.querySelector(`.seatbtn[data-q="${q}"][data-a="claim"]`));
  for (const [P, q] of [[A, 0], [B, 1], [C, 2], [D, 3]]) { claim(P, q); await until(() => P.pc().net.seats[q]); }
  ok(await until(() => !A.$('btnLobbyStart').disabled), 'con los cuatro lugares tomados se puede empezar');
  // estilo desde la galería
  B.click(B.d.querySelector('.seatstylepick[data-q="1"]')); B.click(B.d.querySelector('#styleList .styleopt[data-style="insignias"]'));
  ok(await until(() => A.$('seats').textContent.includes('Insignias')), 'el estilo elegido en la galería llega a todos');
  A.click(A.$('btnLobbyStart'));
  ok(await until(() => [A, B, C, D].every(P => P.visible('game'))), 'la partida empieza en los cuatro dispositivos');
  const st = A.pc().state;
  ok(st.teams && st.opts.fog && st.opts.c960 === 'same' && st.vis, 'partida 2 contra 2, con niebla y 960');
  ok(st.board.filter(Boolean).length < 64 && A.pc().state.fogTeam === 0 && B.pc().state.fogTeam === 1, 'cada equipo ve su propio tablero tapado');
  // jugada de Blanco por la interfaz
  A.move(12, 7, 10, 7);
  ok(await until(() => [A, B, C, D].every(P => P.pc().state.moveNo === 1)), 'la jugada de Blanco llega a todos');
  ok(B.$('turnWho').textContent.includes('te toca'), 'Azul ve que le toca');
  ok(!A.$('chatScope').classList.contains('hidden'), 'en 2 contra 2 aparece el selector de chat (general o equipo)');
  // Azul intenta mover una pieza ajena: no pasa nada
  B.click(B.sq(12, 6)); ok(!B.sq(12, 6).classList.contains('sel'), 'no se puede tocar una pieza ajena');
  // chat de equipo (Blanco y Rojo)
  A.$('chatInput').value = 'secreto'; A.$('chatInput').dispatchEvent(new A.w.KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
  ok(await until(() => D.$('chatLog').textContent.includes('secreto')) && !B.$('chatLog').textContent.includes('secreto'), 'chat de equipo solo para el compañero');
  // corte y reconexión automática de Caro
  C.pc().net.ws.close();
  ok(await until(() => A.$('banner').textContent.includes('se desconectó')), 'los demás ven a Negro desconectado');
  ok(await until(() => C.pc().net.ws && C.pc().net.ws.readyState === 1 && !C.pc().net.hostLost, 6000), 'Caro se reconecta sola');
  ok(await until(() => A.$('banner').classList.contains('hidden')), 'al volver, el aviso desaparece');
  // Azul juega después de la reconexión
  const bm = B.pc().state; const E = B.w.eval('Engine');
  const mv = E.allLegal(bm, 1).find(m => !m.castle);
  B.move(mv.fr, mv.fc, mv.tr, mv.tc);
  ok(await until(() => [A, B, C, D].every(P => P.pc().state.moveNo === 2)), 'la partida sigue después de la reconexión');
  // quien crea la sala se va: la partida sigue para los demás
  A.close();
  await tick(200);
  const cm = C.pc().state, mvc = E.allLegal(cm, 2).find(m => !m.castle);
  C.move(mvc.fr, mvc.fc, mvc.tr, mvc.tc);
  ok(await until(() => [B, C, D].every(P => P.pc().state.moveNo === 3)), 'si se va quien creó la sala, la partida sigue (vive en el servidor)');
  ok([B, C, D].every(P => P.errors.length === 0), 'sin errores de JavaScript ' + JSON.stringify([B, C, D].map(P => P.errors)));
  [B, C, D].forEach(P => P.close());
  // Sala de codo a codo
  const [A4, B4, C4, D4] = ['A4', 'B4', 'C4', 'D4'].map(openWindow);
  A4.click(A4.$('btnWizard')); A4.click(A4.d.querySelector('#teamMenu [data-t="codo"]'));
  A4.click(A4.$('btnWizOnline')); A4.$('nameInput').value = 'Ana'; A4.click(A4.$('btnCreate'));
  ok(await until(() => A4.visible('lobby') && A4.$('lobbyVariant').textContent.includes('codo a codo')), 'sala de codo a codo creada');
  const code4 = A4.$('lobbyCode').textContent;
  for (const P of [B4, C4, D4]) { P.click(P.$('btnOnline')); P.$('codeInput').value = code4; P.click(P.$('btnJoin')); }
  ok(await until(() => [B4, C4, D4].every(P => P.visible('lobby'))), 'los otros tres entran');
  ok(B4.$('seats').textContent.includes('arriba derecha') && B4.$('seats').textContent.includes('abajo izquierda'), 'los lugares se nombran según el tablero de codo a codo');
  for (const [P, q] of [[A4, 0], [B4, 1], [C4, 2], [D4, 3]]) { P.click(P.d.querySelector(`.seatbtn[data-q="${q}"][data-a="claim"]`)); await until(() => P.pc().net.seats[q]); }
  await until(() => !A4.$('btnLobbyStart').disabled);
  A4.click(A4.$('btnLobbyStart'));
  ok(await until(() => [A4, B4, C4, D4].every(P => P.visible('game'))), 'la partida de codo a codo empieza en los cuatro');
  const ang = P => P.$('board').style.transform;
  ok([A4, B4, C4, D4].every(P => P.d.querySelectorAll('#board .sq').length === 224), 'todos ven el tablero de 16×14');
  ok(ang(A4).includes('rotate(0deg)') && ang(B4).includes('rotate(180deg)') && ang(C4).includes('rotate(180deg)') && ang(D4).includes('rotate(0deg)'), 'cada uno ve a su ejército abajo (los de arriba, girado 180°)');
  A4.click(A4.d.querySelectorAll('#board .sq')[12 * 16 + 4]); A4.click(A4.d.querySelectorAll('#board .sq')[10 * 16 + 4]);
  ok(await until(() => [A4, B4, C4, D4].every(P => P.pc().state.moveNo === 1)), 'la primera jugada llega a todos');
  ok([A4, B4, C4, D4].every(P => P.errors.length === 0), 'sin errores de JavaScript en codo a codo');
  // Dos dispositivos con dos lugares cada uno, como en la prueba de Jere del 28/12: cada uno mueve solo en sus turnos, por la interfaz
  { const [P1, P2] = ['P1', 'P2'].map(openWindow);
    P1.click(P1.$('btnWizard')); P1.click(P1.d.querySelector('#teamMenu [data-t="codo"]'));
    P1.click(P1.$('btnWizOnline')); P1.$('nameInput').value = 'Jereguedesm'; P1.click(P1.$('btnCreate'));
    await until(() => P1.visible('lobby') && P1.$('lobbyCode').textContent.length === 5);
    P2.click(P2.$('btnOnline')); P2.$('codeInput').value = P1.$('lobbyCode').textContent; P2.click(P2.$('btnJoin'));
    await until(() => P2.visible('lobby'));
    for (const [P, q] of [[P1, 0], [P1, 1], [P2, 2], [P2, 3]]) { P.click(P.d.querySelector(`.seatbtn[data-q="${q}"][data-a="claim"]`)); await until(() => P.pc().net.seats[q]); }
    await until(() => !P1.$('btnLobbyStart').disabled); P1.click(P1.$('btnLobbyStart'));
    await until(() => P1.visible('game') && P2.visible('game'));
    const cells = P => P.d.querySelectorAll('#board .sq');
    let mine = 0, blocked = 0;
    for (let k = 0; k < 8; k++) {
      const st = P1.pc().state, t = st.turn, owner = t < 2 ? P1 : P2, other = owner === P1 ? P2 : P1;
      const mv = owner.pc().E.allLegal(owner.pc().state, t).filter(m => !m.cap && !m.castle)[k];
      other.click(cells(other)[mv.fr * 16 + mv.fc]); if (!cells(other)[mv.fr * 16 + mv.fc].classList.contains('sel')) blocked++;
      owner.click(cells(owner)[mv.fr * 16 + mv.fc]); owner.click(cells(owner)[mv.tr * 16 + mv.tc]);
      if (await until(() => [P1, P2].every(X => X.pc().state.moveNo === st.moveNo + 1))) mine++;
    }
    ok(mine === 8 && blocked === 8, `dos dispositivos con dos lugares cada uno: cada uno mueve en sus turnos y no puede tocar las piezas del otro (${mine}/8, ${blocked}/8)`);
    ok(P2.$('board').style.transform.includes('rotate(180deg)'), 'el que tiene Negro y Rojo ve su lado abajo');
    P1.close(); P2.close(); }
  [A4, B4, C4, D4].forEach(P => P.close());
  // Sala de 1 contra 1 (partida rápida clásica, en línea)
  const [A5, B5] = ['A5', 'B5'].map(openWindow);
  A5.click(A5.$('btnWizard')); A5.click(A5.$('mode2')); A5.click(A5.$('btnWizOnline')); A5.$('nameInput').value = 'Ana'; A5.click(A5.$('btnCreate'));
  ok(await until(() => A5.visible('lobby') && A5.$('lobbyVariant').textContent.includes('1 contra 1') && A5.$('lobbyVariant').textContent.includes('Reglas clásicas')), 'sala de 1 contra 1 con reglas clásicas');
  const code5 = A5.$('lobbyCode').textContent;
  B5.click(B5.$('btnOnline')); B5.$('codeInput').value = code5; B5.click(B5.$('btnJoin'));
  ok(await until(() => B5.visible('lobby')) && B5.d.querySelectorAll('.seat').length === 2, 'la sala de 1 contra 1 muestra solo dos lugares');
  A5.click(A5.d.querySelector('.seatbtn[data-q="0"][data-a="claim"]')); await until(() => A5.pc().net.seats[0]);
  B5.click(B5.d.querySelector('.seatbtn[data-q="2"][data-a="claim"]')); await until(() => A5.pc().net.seats[2]);
  ok(await until(() => !A5.$('btnLobbyStart').disabled), 'con los dos lugares tomados se puede empezar');
  A5.click(A5.$('btnLobbyStart'));
  ok(await until(() => A5.visible('game') && B5.visible('game')), 'empieza la partida de 1 contra 1');
  ok(A5.d.querySelectorAll('#board .sq').length === 64 && B5.$('board').style.transform.includes('rotate(180deg)'), 'tablero de 8×8; las negras lo ven girado');
  const s8 = (P, r, c) => P.d.querySelectorAll('#board .sq')[r * 8 + c];
  A5.click(s8(A5, 6, 4)); A5.click(s8(A5, 4, 4));
  ok(await until(() => B5.pc().state.moveNo === 1 && B5.$('turnWho').textContent.includes('te toca')), 'la jugada de blancas llega y les toca a las negras');
  ok(B5.pc().state.fens && B5.pc().state.fens.length === 2 && B5.pc().state.sans[0] === 'e4', 'el servidor guarda la partida para el análisis (posiciones y notación)');
  // v8.5: Pedir deshacer en línea (el rival acepta o rechaza; caduca a los 10 s). En línea no hay Deshacer directo.
  ok(A5.$('btnUndo').classList.contains('hidden') && !A5.$('btnUndoAsk').classList.contains('hidden'), 'en línea: sin Deshacer directo; aparece Pedir deshacer');
  A5.click(A5.$('btnUndoAsk'));
  ok(await until(() => !B5.$('undoBox').classList.contains('hidden') && !B5.$('btnUndoYes').classList.contains('hidden') && /pide deshacer.*\(\d+ s\)/.test(B5.$('undoText').textContent)), `el pedido llega al rival con cuenta regresiva: "${B5.$('undoText').textContent}"`);
  // (con espera: el estado le puede llegar a quien pidió un poco después que al rival; antes fallaba de vez en cuando)
  ok(await until(() => /Esperando respuesta/.test(A5.$('undoText').textContent) && A5.$('btnUndoYes').classList.contains('hidden') && A5.$('btnUndoAsk').classList.contains('hidden')), 'quien lo pidió ve que espera respuesta, sin botones para contestarse');
  B5.click(B5.$('btnUndoYes'));
  ok(await until(() => A5.pc().state.moveNo === 0 && B5.pc().state.moveNo === 0 && A5.$('undoBox').classList.contains('hidden')), 'si el rival acepta, la jugada se deshace en los dos dispositivos');
  A5.click(s8(A5, 6, 4)); A5.click(s8(A5, 4, 4));
  await until(() => B5.pc().state.moveNo === 1);
  B5.click(B5.d.querySelector('#panel .homebadge'));
  ok(!B5.$('confirmOverlay').classList.contains('hidden') && B5.$('confirmTitle').textContent.includes('partida en línea'), 'salir de una partida en línea en curso pide confirmación');
  B5.click(B5.$('btnConfirmNo'));
  ok(B5.visible('game') && B5.$('confirmOverlay').classList.contains('hidden'), '"Seguir jugando" se queda en la partida');
  B5.click(B5.$('btnDrawOffer'));
  ok(await until(() => !A5.$('drawBox').classList.contains('hidden') && !A5.$('btnDrawYes').classList.contains('hidden')), 'servidor: la oferta de tablas llega al rival');
  A5.click(A5.$('btnDrawYes'));
  ok(await until(() => [A5, B5].every(P => P.pc().E.isOver(P.pc().state) && P.pc().state.drawReason === 'acuerdo entre los jugadores')), 'servidor: tablas de común acuerdo');
  ok([A5, B5].every(P => P.errors.length === 0), 'sin errores de JavaScript en 1 contra 1');
  [A5, B5].forEach(P => P.close());
  // Sala de 3 en el hexágono
  const [A6, B6, C6] = ['A6', 'B6', 'C6'].map(openWindow);
  A6.click(A6.$('btnWizard')); A6.click(A6.$('mode3')); A6.click(A6.$('btnWizOnline')); A6.$('nameInput').value = 'Ana'; A6.click(A6.$('btnCreate'));
  ok(await until(() => A6.visible('lobby') && A6.$('lobbyVariant').textContent.includes('3 jugadores')), 'sala de 3 jugadores');
  const code6 = A6.$('lobbyCode').textContent;
  for (const P of [B6, C6]) { P.click(P.$('btnOnline')); P.$('codeInput').value = code6; P.click(P.$('btnJoin')); }
  ok(await until(() => B6.visible('lobby') && C6.visible('lobby')) && B6.d.querySelectorAll('.seat').length === 3, 'la sala de 3 muestra tres lugares');
  for (const [P, q] of [[A6, 0], [B6, 1], [C6, 2]]) { P.click(P.d.querySelector(`.seatbtn[data-q="${q}"][data-a="claim"]`)); await until(() => A6.pc().net.seats[q]); }
  ok(await until(() => !A6.$('btnLobbyStart').disabled), 'con los tres lugares tomados se puede empezar');
  A6.click(A6.$('btnLobbyStart'));
  ok(await until(() => [A6, B6, C6].every(P => P.visible('game'))), 'empieza la partida de 3');
  ok([A6, B6, C6].every(P => P.d.querySelectorAll('#board .sq').length === 96) && B6.$('board').style.transform.includes('rotate(-120deg)') && C6.$('board').style.transform.includes('rotate(-240deg)'), 'hexágono en los tres; cada uno ve su ejército abajo');
  const who = A6.pc().state.turn, PP = [A6, B6, C6][who], mv6 = PP.pc().E.allLegal(PP.pc().state, who)[0];
  const sq6 = (P, r, c) => P.d.querySelectorAll('#board .sq')[r * 8 + c];
  PP.click(sq6(PP, mv6.fr, mv6.fc)); PP.click(sq6(PP, mv6.tr, mv6.tc));
  ok(await until(() => [A6, B6, C6].every(P => P.pc().state.moveNo === 1 && P.pc().state.turn === (who + 1) % 3)), 'la jugada llega a los tres y el turno sigue en sentido horario');
  C6.click(C6.$('btnResign')); C6.click(C6.$('btnConfirmYes'));
  ok(await until(() => [A6, B6].every(P => !P.pc().state.alive[2]) && !A6.pc().E.isOver(A6.pc().state)), 'servidor: de a 3, quien se rinde queda eliminado y la partida sigue');
  B6.click(B6.$('btnResign')); B6.click(B6.$('btnConfirmYes'));
  ok(await until(() => A6.pc().state.winner === 0 && !A6.$('winOverlay').classList.contains('hidden')), 'servidor: cuando se rinden dos, gana el tercero');
  ok([A6, B6, C6].every(P => P.errors.length === 0), 'sin errores de JavaScript en la sala de 3');
  [A6, B6, C6].forEach(P => P.close());
  // Sala circular de 3
  { const [A7, B7, C7] = ['A7', 'B7', 'C7'].map(openWindow);
    A7.click(A7.$('btnWizard')); A7.click(A7.$('mode3')); A7.click(A7.d.querySelector('#teamMenu [data-b="circ"]'));
    A7.click(A7.$('btnWizOnline')); A7.$('nameInput').value = 'Ana'; A7.click(A7.$('btnCreate'));
    ok(await until(() => A7.visible('lobby') && A7.$('lobbyVariant').textContent.includes('circular')), 'sala circular de 3 creada');
    const code7 = A7.$('lobbyCode').textContent;
    for (const P of [B7, C7]) { P.click(P.$('btnOnline')); P.$('codeInput').value = code7; P.click(P.$('btnJoin')); }
    ok(await until(() => B7.visible('lobby') && C7.visible('lobby')) && B7.d.querySelectorAll('.seat').length === 3, 'la sala circular de 3 muestra tres lugares');
    for (const [P, q] of [[A7, 0], [B7, 1], [C7, 2]]) { P.click(P.d.querySelector(`.seatbtn[data-q="${q}"][data-a="claim"]`)); await until(() => A7.pc().net.seats[q]); }
    await until(() => !A7.$('btnLobbyStart').disabled); A7.click(A7.$('btnLobbyStart'));
    ok(await until(() => [A7, B7, C7].every(P => P.visible('game'))), 'empieza la partida circular de 3');
    ok([A7, B7, C7].every(P => P.d.querySelectorAll('#board .sq').length === 288 && P.$('board').classList.contains('circ')) && B7.$('board').style.transform.includes('rotate(-120deg)') && C7.$('board').style.transform.includes('rotate(-240deg)'), 'tablero circular en los tres; cada uno ve su ejército abajo');
    const who = A7.pc().state.turn, PP = [A7, B7, C7][who], mv = PP.pc().E.allLegal(PP.pc().state, who).find(m => !m.dbl);
    const cl = (P, r, c) => P.d.querySelectorAll('#board .sq')[r * 36 + c];
    PP.click(cl(PP, mv.fr, mv.fc)); PP.click(cl(PP, mv.tr, mv.tc));
    ok(await until(() => [A7, B7, C7].every(P => P.pc().state.moveNo === 1 && P.pc().state.turn === (who + 1) % 3)), 'circular: la jugada llega a los tres y el turno sigue en sentido horario');
    ok([A7, B7, C7].every(P => P.$('chatScope').classList.contains('hidden')), 'sin equipos no aparece el selector de chat (una sola opción)');
    ok([A7, B7, C7].every(P => P.errors.length === 0), 'sin errores de JavaScript en la sala circular');
    [A7, B7, C7].forEach(P => P.close()); }
  { // Dobles (v8.9): 2 contra 2 en 8×8 con piezas compartidas; las marcas de clic derecho las ve el compañero 3 segundos
    const [A8, B8, C8, D8] = ['A8', 'B8', 'C8', 'D8'].map(openWindow);
    A8.click(A8.$('btnWizard')); A8.click(A8.$('mode4')); A8.click(A8.d.querySelector('#teamMenu [data-t="dobles"]'));
    A8.click(A8.$('btnWizOnline')); A8.$('nameInput').value = 'Ana'; A8.click(A8.$('btnCreate'));
    ok(await until(() => A8.visible('lobby') && A8.$('lobbyVariant').textContent.includes('Dobles')), 'sala de Dobles creada');
    const code8 = A8.$('lobbyCode').textContent;
    for (const P of [B8, C8, D8]) { P.click(P.$('btnOnline')); P.$('codeInput').value = code8; P.click(P.$('btnJoin')); }
    ok(await until(() => [B8, C8, D8].every(P => P.visible('lobby'))), 'Dobles: los otros tres entran');
    ok(B8.$('seats').textContent.includes('rey de d1') && B8.$('seats').textContent.includes('rey de e8'), 'Dobles: los lugares dicen de quién es cada rey');
    for (const [P, q] of [[A8, 0], [B8, 1], [C8, 2], [D8, 3]]) { P.click(P.d.querySelector(`.seatbtn[data-q="${q}"][data-a="claim"]`)); await until(() => P.pc().net.seats[q]); }
    await until(() => !A8.$('btnLobbyStart').disabled); A8.click(A8.$('btnLobbyStart'));
    ok(await until(() => [A8, B8, C8, D8].every(P => P.visible('game') && P.d.querySelectorAll('#board .sq').length === 64)), 'Dobles: la partida empieza en los cuatro, en 8×8');
    const ang8 = P => P.$('board').style.transform;
    ok(ang8(A8).includes('rotate(0deg)') && ang8(C8).includes('rotate(0deg)') && ang8(B8).includes('rotate(180deg)') && ang8(D8).includes('rotate(180deg)'), 'Dobles: cada pareja ve su ejército abajo');
    ok([A8, B8, C8, D8].every(P => P.$('chatScope').classList.contains('hidden')), 'Dobles: sin chat de equipo (no aparece el selector)');
    const kl = (P, q) => P.d.querySelector(`#board .klabel[data-q="${q}"]`);
    ok([A8, B8, C8, D8].every(P => kl(P, 0) && kl(P, 0).textContent === 'Ana'), 'Dobles en línea: el rey de Ana lleva su nombre en las cuatro pantallas');
    ok([A8, B8, C8, D8].every(P => kl(P, 0).classList.contains('on') && !kl(P, 2).classList.contains('on')), 'Dobles en línea: se ilumina el nombre de quien tiene el turno');
    // flecha con clic derecho real en la ventana de Ana (Blanco 1): e2→e4
    const sqs = A8.d.querySelectorAll('#board .sq');
    A8.d.elementFromPoint = (x, y) => sqs[y * 8 + x];
    const bd = A8.$('board'), pe = (type, x, y) => bd.dispatchEvent(new A8.w.MouseEvent(type, { bubbles: true, button: 2, clientX: x, clientY: y }));
    pe('pointerdown', 4, 6); pe('pointerup', 4, 4);
    ok(A8.d.querySelectorAll('#annot line').length === 1, 'Dobles: Ana ve su flecha');
    ok(await until(() => C8.d.querySelectorAll('#annot line').length === 1), 'Dobles: la flecha le llega a su compañero');
    await tick(300);
    ok(B8.d.querySelectorAll('#annot line').length === 0 && D8.d.querySelectorAll('#annot line').length === 0, 'Dobles: la otra pareja no la ve');
    ok(await until(() => C8.d.querySelectorAll('#annot line').length === 0, 4500), 'Dobles: en la pantalla del compañero se borra sola a los 3 segundos');
    ok(A8.d.querySelectorAll('#annot line').length === 1, 'Dobles: la propia queda hasta un clic izquierdo o una jugada, como siempre');
    // turnos: Blanco 1, Negro 1, Blanco 2 (con una pieza compartida)
    const s8 = (P, r, c) => P.d.querySelectorAll('#board .sq')[r * 8 + c];
    A8.click(s8(A8, 6, 4)); A8.click(s8(A8, 4, 4));
    ok(await until(() => B8.pc().state.moveNo === 1 && B8.pc().state.turn === 1), 'Dobles: juega Blanco 1 y le toca a Negro 1');
    B8.click(s8(B8, 1, 4)); B8.click(s8(B8, 3, 4));
    ok(await until(() => C8.pc().state.moveNo === 2 && C8.pc().state.turn === 2), 'Dobles: le toca a Blanco 2');
    ok(await until(() => [A8, B8, C8, D8].every(P => kl(P, 2).classList.contains('on') && !kl(P, 0).classList.contains('on'))), 'Dobles en línea: la luz pasa al rey de Blanco 2');
    C8.click(s8(C8, 7, 6)); C8.click(s8(C8, 5, 5));
    ok(await until(() => A8.pc().state.moveNo === 3 && A8.pc().state.board[5 * 8 + 5] && A8.pc().state.board[5 * 8 + 5].p === 0 && A8.pc().state.turn === 3), 'Dobles: Blanco 2 mueve el caballo del equipo y todos lo ven');
    ok([A8, B8, C8, D8].every(P => P.errors.length === 0), 'sin errores de JavaScript en Dobles ' + JSON.stringify([A8, B8, C8, D8].map(P => P.errors)));
    [A8, B8, C8, D8].forEach(P => P.close()); }
  console.log(fails ? `\n${fails} FALLAS` : '\nTodo OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
