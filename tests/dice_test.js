// Pruebas de Dice Chess (v9.0): motor, compra en este dispositivo (de a dos y contra Stockfish) y en la conexión directa.
// Uso: JSDOM_PATH=... node tests/dice_test.js index.html
const fs = require('fs');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
const src = html.split('// ===================== ENGINE START =====================')[1].split('// ===================== ENGINE END =====================')[0];
const E = eval(src + ';Engine'), D = E.dice;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok  : ' : 'FAIL: ') + m); if (!c) fails++; };
const tick = (ms = 30) => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 4000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (f()) return true; } catch (e) {} await tick(20); } return false; };
const F = (...pairs) => { const f = new Array(16).fill(null); for (let i = 0; i < pairs.length; i += 2) f[pairs[i]] = pairs[i + 1]; return f; }; // F(4,'K', 12,'P') = rey en e1, peón en e2
const at = (st, sq) => { const c = sq.charCodeAt(0) - 97, r = 8 - +sq[1]; return st.board[r * 8 + c]; };

// ---------- 1. Motor ----------
{
  let rng = 0, sums = new Set(), okr = true;
  for (let i = 0; i < 3000; i++) { const r = D.roll(); okr = okr && r.length === 3 && r.every(n => Number.isInteger(n) && n >= 1 && n <= 6); sums.add(D.sum(r)); }
  ok(okr && Math.min(...sums) === 3 && Math.max(...sums) === 18 && sums.size === 16, `tiradas: 3 de un dado (Jere, 1/1), sumas entre 3 y 18 (vistas ${sums.size} distintas)`);
  ok(D.COST.Q === 9 && D.COST.R === 5 && D.COST.B === 3 && D.COST.N === 3 && D.COST.P === 1, 'precios: dama 9, torre 5, alfil 3, caballo 3, peón 1');
  ok(D.valid(D.form()) && D.form()[4] === 'K' && D.cost(D.form()) === 0, 'formación inicial: solo el rey en e1');
  ok(!D.valid(F(12, 'K')) && !D.valid(F(4, 'K', 5, 'K')) && !D.valid(F(1, 'Q')) && !D.valid(F(4, 'K', 0, 'X')), 'formación inválida: rey en la segunda fila, dos reyes, sin rey o pieza desconocida');
  ok(D.valid(F(4, 'K', 0, 'Q', 1, 'Q', 2, 'Q'), 27) && !D.valid(F(4, 'K', 0, 'Q', 1, 'Q', 2, 'Q'), 26), 'sin tope por tipo (tres damas) y sin pasarse del presupuesto');
  ok(D.valid(F(4, 'K', 0, 'P', 1, 'P', 8, 'P')), 'peones también en la primera fila (Jere)');
  let all = true; for (let s = 3; s <= 18; s++) { const f = D.auto(s); all = all && D.valid(f, s) && s - D.cost(f) <= 1 + (f.filter(Boolean).length === 16 ? 99 : 0); }
  ok(all, 'formación automática (Stockfish): válida y gasta todo o casi todo, para cada suma de 3 a 18');
  let rnd = true, spare = 0; for (let i = 0; i < 300; i++) { const bud = 3 + (i % 16), f = D.random(bud); rnd = rnd && D.valid(f, bud) && f.filter(t => t === 'K').length === 1; if (D.cost(f) < bud) spare++; }
  ok(rnd, 'formación al azar: siempre válida, con el rey en la primera fila y sin pasarse de los puntos');
  { // v9.4 (Jere, 1/1: "azar con posiciones siempre defendidas"): cada pieza defendida, comprobado con el motor del juego
    E.newGame(null, { layout: 'duo' }); const AL = [true, false, true, false]; let s = 11; const rr = () => (s = (s * 16807) % 2147483647) / 2147483647;
    let loose = 0, used = 0, bud = 0, n = 3000;
    for (let i = 0; i < n; i++) { const b = D.sum(D.roll(rr)), f = D.random(b, rr), bd = new Array(64).fill(null);
      f.forEach((t, j) => { if (t) bd[(j < 8 ? 7 : 6) * 8 + j % 8] = { p: 0, t, m: false }; });
      if (!D.valid(f, b) || f.some((t, j) => t && t !== 'K' && !E.isAttacked(bd, AL, j < 8 ? 7 : 6, j % 8, 2))) loose++; used += D.cost(f); bud += b; }
    ok(loose === 0 && used / bud > 0.9, `formación al azar: en ${n} formaciones ninguna pieza queda sin defender y se usa el ${(100 * used / bud).toFixed(1)} % de los puntos`);
  }

  const b = D.buy([0, 2], null, 1000);
  ok(b.next[0] === 1000 + 10000 && b.until[0] === null && b.shown[0] === 0 && b.seats.join() === '0,2', 'compra: 10 s para tirar el primer dado; los 40 s de armar arrancan después de los tres');
  ok(D.snap(b, [0], 1000).roll.length === 0 && D.snap(b, [0], 1000).rollLeft === 10000 && D.snap(b, [0], 1000).left === null, 'al empezar, ningún dado está tirado');
  ok(!D.setForm(b, 0, F(4, 'K', 8, 'P')), 'sin dados tirados no se compra nada');
  ok(D.reveal(b, 0, false, 3000) && b.shown[0] === 1 && b.next[0] === 13000, 'tirar un dado: se ve uno y hay 10 s para el próximo');
  D.autoRoll(b, 24000);
  ok(b.shown[0] === 3 && b.until[0] === 23000 + 40000, 'los que no se tiran a tiempo se tiran solos, cada uno al vencer su plazo (y ahí arrancan los 40 s)');
  ok(b.shown[2] === 2 && b.next[2] === 31000, 'el otro jugador tiene sus propios plazos');
  D.reveal(b, 2, true, 24500);
  ok(b.shown[2] === 3 && b.until[2] === 64500, 'se pueden tirar todos los que faltan de una vez');
  b.roll[0] = [6, 6, 6]; b.roll[2] = [1, 2, 3];
  ok(!D.setForm(b, 2, F(4, 'K', 0, 'Q')), 'no se puede comprar por más de lo que salió en los dados');
  ok(D.setForm(b, 2, F(4, 'K', 0, 'B', 9, 'P'), false) && !b.ok[2], 'se guarda la formación mientras se arma');
  ok(!D.done(b, 63100) && !D.done(b, 64000) && D.done(b, 64600), 'la compra termina cuando se acaban los 40 s de los dos…');
  ok(D.setForm(b, 0, F(3, 'K', 0, 'Q', 7, 'R', 8, 'P'), true) && !D.setForm(b, 0, F(4, 'K'), false), '…o con el listo, y después del listo no se cambia');
  D.setForm(b, 2, b.form[2], true);
  ok(D.done(b, 25000), 'con los dos listos, termina antes');
  const sn = D.snap(b, [2], 25000);
  ok(sn.seat === 2 && JSON.stringify(sn.roll) === JSON.stringify(b.roll[2]) && sn.form.filter(Boolean).length === 3 && sn.rivalOk === true && !('form0' in sn), 'cada dispositivo ve solo sus dados y su formación');
  ok(D.snap(b, [], 25000).seat === -1 && D.snap(b, [], 25000).roll === null, 'quien mira sin jugar no ve dados ni formaciones');
  const fin = D.finish(b);
  ok(fin.white === 2 && fin.black === 0 && fin.info.spent.join() === '4,15' && fin.info.pts.join() === '6,18', 'juega con blancas quien gastó menos (4 contra 15)');
  const bz = D.buy([0, 2], null, 1); D.autoRoll(bz, 30001); D.setForm(bz, 2, F(4, 'K', 8, 'P'), false);
  const fz = D.finish(bz), z0 = fz.white === 0 ? fz.forms[0] : fz.forms[1];
  ok(D.valid(z0, D.sum(bz.roll[0])) && z0.filter(Boolean).length > 1 && (fz.white === 2 ? fz.forms[0] : fz.forms[1]).filter(Boolean).length === 2,
    'si se acaba el tiempo sin ninguna pieza puesta, la formación sale al azar; si puso algo, se respeta (Jere)');
  let ws = { 0: 0, 2: 0 };
  for (let i = 0; i < 400; i++) { const t = D.buy([0, 2]); t.form[0] = F(4, 'K', 8, 'P'); t.form[2] = F(4, 'K', 9, 'P'); t.roll[0] = t.roll[2] = [1, 1, 1]; ws[D.finish(t).white]++; }
  ok(ws[0] > 150 && ws[2] > 150, `si gastaron lo mismo, el color se sortea (${ws[0]} y ${ws[2]} de 400)`);

  const st = E.newGame(['Blanco', 'Negro'], { layout: 'duo', rules: 'classic', dice: fin });
  ok(st.opts.dice && at(st, 'e1').t === 'K' && at(st, 'e1').p === 0 && at(st, 'a1').t === 'B' && at(st, 'b2').t === 'P', 'blancas: la formación tal cual la armó (rey e1, alfil a1, peón b2)');
  ok(at(st, 'e8').t === 'K' && at(st, 'e8').p === 2 && at(st, 'h8').t === 'Q' && at(st, 'a8').t === 'R' && at(st, 'h7').t === 'P', 'negras: girada media vuelta, así la ve igual desde su lado (rey d1→e8, dama a1→h8, peón a2→h7)');
  ok(st.board.filter(Boolean).length === 7, 'no hay más piezas que las compradas');
  ok(E.toFen(st) === 'r3k2q/7p/8/8/8/8/1P6/B3K3 w - - 0 1', 'FEN para el análisis, sin enroque: ' + E.toFen(st));
  ok(st.log[0].includes('gastó 4 de 6') && st.log[0].includes('15 de 18'), 'el registro dice cuánto gastó cada uno: ' + st.log[0]);
  // enroque: rey y torre en su lugar de siempre, sin mover
  const cs = E.newGame(null, { layout: 'duo', rules: 'classic', dice: { forms: [F(4, 'K', 7, 'R', 0, 'R'), F(4, 'K')] } });
  ok(E.legalMoves(cs, 7, 4).every(m => !m.castle) && !/[KQkq]/.test(E.toFen(cs).split(' ')[2]), 'sin enroque (Jere)');
  // peón: doble salto desde cualquier fila en su primera jugada
  const ps = E.newGame(null, { layout: 'duo', rules: 'classic', dice: { forms: [F(4, 'K', 0, 'P', 9, 'P'), F(4, 'K')] } });
  ok(E.legalMoves(ps, 7, 0).map(m => E.sqName(m.tr, m.tc)).sort().join() === 'a2,a3', 'peón en la primera fila: avanza uno o dos (Jere: "doble salto desde cualquier lugar")');
  const ps2 = E.applyMove(ps, E.legalMoves(ps, 7, 0).find(m => m.tr === 5));
  ok(E.legalMoves(ps2, 5, 0).length === 0 || E.legalMoves(E.applyMove(ps2, E.allLegal(ps2, 2)[0]), 5, 0).map(m => E.sqName(m.tr, m.tc)).join() === 'a4', 'después de moverse, avanza de a uno');
  ok(E.toFen(ps2).split(' ')[3] === '-', 'el paso que deja un peón que salta desde la primera fila no va al FEN (Stockfish no lo admite)');
  // primera jugada: sin capturar ni dar jaque al rey (Polychess y clásicas)
  for (const rules of ['polychess', 'classic']) {
    const q = E.newGame(null, { layout: 'duo', rules, dice: { forms: [F(0, 'K', 11, 'Q'), F(3, 'K')] } }); // dama blanca d2, rey negro e8
    const ms = E.allLegal(q, 0), chk = m => { const b = E.applyMove(q, m); return E.isAttacked(b.board, b.alive, 0, 4, 2); };
    ok(ms.length > 0 && ms.every(m => !chk(m)), `${rules}: la primera jugada de blancas no da jaque (la dama no puede ir a d7, e2, h5…)`);
    const q2 = E.applyMove(q, ms.find(m => m.fr === 6 && m.fc === 3 && m.tr === 6 && m.tc === 0)); // Da2
    const q3 = E.applyMove(q2, E.allLegal(q2, 2).find(m => m.tr === 0 && m.tc === 3)); // Rd8
    ok(E.allLegal(q3, 0).some(m => { const b = E.applyMove(q3, m); return E.isAttacked(b.board, b.alive, 0, 3, 2); }), `${rules}: desde la segunda jugada, ya se puede dar jaque`);
  }
  const kc = E.newGame(null, { layout: 'duo', rules: 'polychess', dice: { forms: [F(0, 'K', 12, 'R'), F(3, 'K')] } }); // torre e2 ya apunta al rey e8
  ok(!E.allLegal(kc, 0).some(m => m.tr === 0 && m.tc === 4), 'Polychess: en la primera jugada no se puede comer el rey aunque esté a tiro');
  const kc2 = E.applyMove(kc, E.allLegal(kc, 0).find(m => m.fr === 7 && m.fc === 0 && m.tc === 1));
  const kc3 = E.applyMove(kc2, E.allLegal(kc2, 2).find(m => m.tr === 0 && m.tc === 3)); // el rey negro escapa a d8
  ok(kc3.dmoved[0] && kc3.dmoved[2], 'cada uno marca su primera jugada');
  // datos de afuera: una formación rota se descarta
  ok(!E.newGame(null, { layout: 'duo', dice: { forms: [F(1, 'Q'), F(4, 'K')] } }).opts.dice, 'una formación inválida no arma la partida de Dice Chess');
}

// ---------- red falsa (conexión directa) ----------
const bus = new Map();
class Em { constructor() { this.h = {}; } on(e, f) { (this.h[e] = this.h[e] || []).push(f); return this; } emit(e, ...a) { (this.h[e] || []).forEach(f => f(...a)); } }
const wire = [];
class FConn extends Em { constructor(peer) { super(); this.peer = peer; this.open = false; this.other = null; }
  send(m) { if (!this.open) return; const o = this.other, d = JSON.parse(JSON.stringify(m)); wire.push({ to: o.peer, d }); setTimeout(() => o.open && o.emit('data', d), 2); } close() { this.open = false; } }
let anon = 0;
class FPeer extends Em { constructor(id) { super(); this.id = id || 'anon-' + (++anon); setTimeout(() => { bus.set(this.id, this); this.emit('open', this.id); }, 3); }
  connect(id) { const a = new FConn(id), b = new FConn(this.id); a.other = b; b.other = a;
    setTimeout(() => { const t = bus.get(id); if (!t) { this.emit('error', { type: 'peer-unavailable' }); return; } t.emit('connection', b); a.open = b.open = true; setTimeout(() => { b.emit('open'); a.emit('open'); }, 2); }, 3); return a; }
  reconnect() {} destroy() {} }
function win(prefs, url = 'http://localhost/?servidor=') {
  const errors = [];
  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url,
    beforeParse(w) { w.Peer = FPeer; w.addEventListener('error', e => errors.push(e.message)); w.localStorage.setItem('polychess_prefs', JSON.stringify(prefs)); } });
  const w = dom.window, d = w.document;
  const P = { w, d, errors, $: id => d.getElementById(id), click: el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })), pc: () => w.__polychess,
    vis: id => !d.getElementById(id).classList.contains('hidden'),
    bsq: j => d.querySelector(`#buyBoard [data-j="${j}"]`), pal: t => d.querySelector(`#buyPal [data-t="${t}"]`) };
  // dados fijos para la prueba (en este dispositivo): los tres tirados con esos valores
  P.setRoll = r => { const b = P.pc().buy, lb = b.local.b, q = b.local.q; lb.roll[q] = r.slice(); lb.shown[q] = 3; lb.next[q] = null; lb.until[q] = Date.now() + 40000;
    b.roll = r.slice(); b.until = lb.until[q]; b.rollUntil = null; P.pc().renderBuy(); };
  P.place = (t, j) => { if (!P.pc().buy.sel || P.pc().buy.sel !== t) P.click(P.pal(t)); P.click(P.bsq(j)); };
  return P;
}
const PRE = { players: 2, c960: 'dice', opponent: 'human', board: '' };

(async () => {
  // ---------- 2. De a dos en este dispositivo ----------
  {
    const P = win(PRE, 'http://localhost/');
    await tick(50);
    P.click(P.$('btnWizard')); await tick(20);
    ok(P.$('variantMenu').textContent.includes('Dice Chess') && P.d.querySelector('[data-s="dice"]').classList.contains('selected'), 'el asistente ofrece Dice Chess como posición inicial de 1 contra 1');
    ok(P.$('variantMenu').textContent.includes('juega con blancas quien gastó menos'), 'y explica las reglas');
    P.click(P.$('btnStart')); await tick(30);
    ok(P.vis('buyCurtain') && P.$('curtainTitle').textContent.includes('Jugador 1'), 'antes de cada compra, un aviso para que el otro no mire');
    P.click(P.$('btnCurtain')); await tick(20);
    const b = P.pc().buy;
    ok(P.vis('buyOverlay') && b && b.q === 0, 'Jugador 1 arma su ejército');
    ok(P.d.querySelectorAll('#buyBoard .sq').length === 48 && P.d.querySelectorAll('#buyBoard [data-j]').length === 16 && P.d.querySelector('#buyBoard .buyfog'), 'la niebla tapa solo las dos filas del rival (Jere); el medio se ve y se arma en las dos propias');
    ok(P.d.querySelectorAll('#buyBoard .pc.dead').length === 1 && P.bsq(4).querySelector('.pc.dead'), 'piezas grises (el color se decide al final): solo el rey en e1');
    ok(P.pal('P').disabled && !P.vis('buyRollRow') === false && P.d.querySelectorAll('#buyDice .die.wait').length === 3, 'antes de tirar: tres dados por tirar y la compra bloqueada');
    P.click(P.$('btnRoll')); await tick(20);
    ok(P.d.querySelector('#buyDice .die.spin') && P.$('btnRoll').disabled, 'al tocar "Tirar", el dado gira (animación)');
    await until(() => P.pc().buy.roll.length === 1, 2000);
    ok(P.pc().buy.roll.length === 1 && P.d.querySelectorAll('#buyDice .die.wait').length === 2 && /2 de 3/.test(P.$('btnRoll').getAttribute('aria-label')), 'después queda el número y sigue el segundo dado');
    P.pc().buy.rollUntil = Date.now() - 1; await until(() => P.pc().buy.roll.length === 2, 2500);
    ok(P.pc().buy.roll.length === 2, 'si no se toca en 10 s, el dado se tira solo');
    P.click(P.$('btnRoll')); await until(() => P.pc().buy.roll.length === 3, 2000);
    ok(P.pc().buy.roll.length === 3 && !P.vis('buyRollRow') && P.pc().buy.until > Date.now() + 38000, 'con los tres tirados empiezan los 40 s para armar');
    P.click(P.$('btnBuyRandom'));
    const rf = P.pc().buy.form;
    ok(D.valid(rf, D.sum(P.pc().buy.roll)) && rf.filter(Boolean).length >= 2, 'el botón "Al azar" arma una formación entera con esos puntos');
    P.setRoll([6, 6, 6]); P.pc().buy.form = D.form(); P.pc().renderBuy(); // 18 puntos, para que la prueba sea fija
    P.place('Q', 3); P.place('R', 0); P.place('P', 8); P.place('P', 9);
    ok(P.pc().buy.form[3] === 'Q' && P.pc().buy.form[0] === 'R' && P.pc().buy.form[8] === 'P' && P.$('buyPts').textContent.includes('2'), 'comprar: dama, torre y dos peones (quedan 2 puntos)');
    ok(P.pal('Q').disabled && P.pal('B').disabled && !P.pal('P').disabled, 'lo que ya no alcanza queda deshabilitado');
    P.place('P', 0); // con un peón elegido, tocar la torre la reemplaza (se vende la torre)
    ok(P.pc().buy.form[0] === 'P' && P.$('buyPts').textContent.includes('6'), 'tocar una pieza con otra elegida la reemplaza (se revende)');
    P.click(P.pal('P')); P.click(P.bsq(0)); // el peón deja de estar elegido; tocar el peón de a1 lo vende
    ok(P.pc().buy.form[0] === null, 'sin pieza elegida, tocar una pieza la vende');
    P.click(P.bsq(4)); P.click(P.bsq(12));
    ok(P.pc().buy.form[4] === 'K', 'el rey no va a la segunda fila');
    P.click(P.bsq(6));
    ok(P.pc().buy.form[6] === 'K' && P.pc().buy.form[4] === null, 'el rey se mueve dentro de la primera fila');
    P.click(P.$('btnBuyOk')); await tick(30);
    ok(P.vis('buyCurtain') && P.$('curtainTitle').textContent.includes('Jugador 2') && !P.vis('buyOverlay'), 'después del listo, le toca a Jugador 2');
    P.click(P.$('btnCurtain')); await tick(20);
    const b2 = P.pc().buy;
    ok(b2.q === 2 && b2.form.filter(Boolean).length === 1, 'Jugador 2 no ve la formación del 1');
    P.setRoll([1, 1, 2]);
    P.place('P', 12); P.place('B', 2); P.place('P', 13);
    ok(P.pc().buy.form[2] === 'B' && P.pc().buy.form[12] === 'P' && P.pc().buy.form[13] === null, 'Jugador 2 gasta justo sus 4 puntos (peón y alfil) y no puede comprar más');
    b2.until = Date.now() - 1; await tick(400); // se acabaron los 40 s: vale lo que ya está puesto
    const st = P.pc().state;
    ok(P.vis('game') && !P.vis('buyOverlay') && st && st.opts.dice, 'a los 40 s empieza la partida con lo que estaba puesto');
    ok(st.dice.spent.join() === '4,11' && st.dice.pts.join() === '4,18', 'juega con blancas Jugador 2, que gastó menos (4 contra 11): ' + JSON.stringify(st.dice));
    ok(at(st, 'c1') && at(st, 'c1').t === 'B' && at(st, 'e2') && at(st, 'e2').p === 0 && at(st, 'e2').t === 'P' && at(st, 'b8').t === 'K' && at(st, 'b8').p === 2 && at(st, 'e8').t === 'Q', 'tablero: blancas con la formación de Jugador 2, negras con la de Jugador 1 girada');
    ok(P.$('banner').textContent.includes('Blancas: Jugador 2') && P.$('banner').classList.contains('info'), 'aviso de quién juega con qué color: ' + P.$('banner').textContent);
    ok(P.errors.length === 0, 'sin errores de la página ' + P.errors.slice(0, 2));
    P.w.close();
  }
  // ---------- 3. Contra Stockfish ----------
  {
    const P = win({ ...PRE, opponent: 'bot', botLevel: 1 }, 'http://localhost/');
    await tick(50);
    P.click(P.$('btnWizard')); await tick(20);
    ok(!P.d.querySelector('.o-side'), 'contra Stockfish no se elige color (lo deciden los dados)');
    P.click(P.$('btnStart')); await tick(30);
    ok(!P.vis('buyCurtain') && P.vis('buyOverlay'), 'sin aviso para no mirar: el motor arma su ejército solo');
    P.setRoll([6, 6, 6]); P.place('Q', 3); P.place('Q', 2);
    P.click(P.$('btnBuyOk')); await tick(60);
    const st = P.pc().state;
    ok(st && st.opts.dice && st.opts.bot && [0, 2].includes(st.opts.bot.seat), 'empieza contra Stockfish');
    const meWhite = st.opts.bot.seat === 2;
    ok(meWhite === (st.dice.spent[0] === 18), 'el color sale de lo gastado: ' + JSON.stringify(st.dice) + ' motor en ' + st.opts.bot.seat);
    ok(st.names[st.opts.bot.seat].startsWith('Stockfish'), 'el motor juega con su nombre');
    ok(P.errors.length === 0, 'sin errores ' + P.errors.slice(0, 2));
    P.w.close();
  }
  // ---------- 4. En línea, conexión directa ----------
  {
    const A = win(PRE), B = win(PRE);
    await tick(50);
    A.click(A.$('btnWizard')); await tick(10); A.click(A.$('btnWizOnline')); A.$('nameInput').value = 'Ana'; A.click(A.$('btnCreate'));
    await until(() => A.vis('lobby'));
    const code = A.$('lobbyCode').textContent;
    ok(A.$('lobbyVariant').textContent.includes('Dice Chess'), 'la sala dice que es Dice Chess');
    B.click(B.$('btnOnline')); B.$('nameInput').value = 'Beto'; B.$('codeInput').value = code; B.click(B.$('btnJoin'));
    await until(() => B.vis('lobby'));
    ok(B.$('lobbyVariant').textContent.includes('Dice Chess'), 'quien se une también lo ve');
    A.click(A.d.querySelector('.seatbtn[data-q="0"][data-a="claim"]')); await tick(40);
    B.click(B.d.querySelector('.seatbtn[data-q="2"][data-a="claim"]')); await tick(40);
    wire.length = 0;
    A.click(A.$('btnLobbyStart'));
    await until(() => A.vis('buyOverlay') && B.vis('buyOverlay'));
    ok(A.vis('buyOverlay') && B.vis('buyOverlay') && !A.vis('game') && !B.vis('game'), 'empieza la compra en los dos dispositivos');
    const toB = wire.filter(x => x.d.type === 'buy');
    ok(toB.length > 0 && toB.every(x => x.d.buy.seat === 2 && !JSON.stringify(x.d).includes('"form0"') && x.d.buy.form.filter(Boolean).length <= 1), 'a Beto le llegan solo sus dados y su formación');
    const rollAll = async P => { for (let i = 0; i < 3; i++) { P.click(P.$('btnRoll')); await until(() => P.pc().buy.roll.length === i + 1 && (P.pc().buy.anim === null || P.pc().buy.anim === undefined), 3000); } };
    ok(B.pc().buy.roll.length === 0 && B.pc().buy.rollUntil > Date.now() + 8000, 'en línea: cada uno empieza sin dados tirados y con 10 s para el primero');
    await rollAll(A); await rollAll(B);
    const ra = A.pc().buy.roll, rb = B.pc().buy.roll;
    ok(ra.length === 3 && rb.length === 3 && D.sum(ra) >= 3 && D.sum(rb) >= 3, `en línea: cada uno tira sus tres dados a mano: Ana ${ra.join('+')}, Beto ${rb.join('+')}`);
    ok(JSON.stringify(A.pc().net.buy.roll[2]) === JSON.stringify(rb) && wire.filter(x => x.d.type === 'buy').every(x => x.d.buy.roll.length <= 3 && JSON.stringify(x.d.buy.roll) === JSON.stringify(rb.slice(0, x.d.buy.roll.length))), 'en línea: los dados los pone quien creó la sala y a Beto le llegan solo los suyos, de a uno');
    // Beto pone un peón (gasta 1), Ana un peón y otro (gasta 2): blancas = Beto
    B.place('P', 8); await tick(400);
    ok(JSON.stringify(A.pc().net.buy.form[2]) === JSON.stringify(B.pc().buy.form), 'la formación de Beto llega a quien creó la sala mientras la arma');
    ok(!A.d.querySelector('#buyBoard').innerHTML.includes('data-j="8"') || A.pc().buy.form[8] === null, 'Ana no ve la formación de Beto');
    B.click(B.$('btnBuyOk')); await tick(80);
    ok(A.$('buyRival').textContent.includes('ya está listo'), 'Ana ve que Beto ya está listo');
    A.place('P', 8); A.place('P', 9);
    await tick(100);
    ok(wire.filter(x => x.d.type === 'buy').every(x => x.d.buy.seat === 2 && x.d.buy.form.filter(t => t === 'P').length <= 1), 'nada de la formación de Ana viaja a Beto (en ningún mensaje de la compra)');
    A.click(A.$('btnBuyOk'));
    await until(() => A.vis('game') && B.vis('game'));
    const sa = A.pc().state, sb = B.pc().state;
    ok(sa && sb && sa.opts.dice && sb.opts.dice && JSON.stringify(sa.board) === JSON.stringify(sb.board), 'con los dos listos, empieza la partida en los dos');
    ok(A.pc().net.seats[0].name === 'Beto' && A.pc().net.seats[2].name === 'Ana', 'Beto gastó menos: pasa a blancas (se intercambian los lugares)');
    ok(at(sa, 'a2') && at(sa, 'a2').p === 0 && at(sa, 'h7').p === 2 && at(sa, 'g7').p === 2, 'la niebla se despeja: se ven las dos formaciones');
    ok(B.$('turnWho').textContent.includes('te toca'), 'Beto (blancas) mueve primero');
    // la primera jugada no puede dar jaque (el servidor de la sala lo controla también)
    ok(A.errors.length === 0 && B.errors.length === 0, 'sin errores ' + A.errors.concat(B.errors).slice(0, 2));
    // otra partida: vuelve la compra
    A.pc().load(E.resign(A.pc().state, 0)); await tick(80);
    A.click(A.$('btnAgain'));
    await until(() => A.vis('buyOverlay') && B.vis('buyOverlay'));
    ok(A.vis('buyOverlay') && B.vis('buyOverlay'), '"Jugar de nuevo" arranca otra compra');
    { const nb = A.pc().net.buy; for (const q of nb.seats) { nb.shown[q] = 3; nb.next[q] = null; nb.until[q] = Date.now() - 1; } }
    A.click(A.$('btnBuyOk'));
    await until(() => A.vis('game') && B.vis('game'));
    ok(A.vis('game') && B.vis('game') && A.pc().state.opts.dice, 'al acabarse el tiempo sin el listo del otro, empieza igual');
    ok(A.pc().state.board.filter(x => x && x.p === (A.pc().net.seats[0].name === 'Beto' ? 0 : 2)).length > 1, 'quien no puso ninguna pieza recibe una formación al azar');
  }
  console.log(fails ? `\n${fails} FALLAS` : '\nTodo OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
