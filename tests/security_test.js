// Pruebas de seguridad (v8.9.2, ampliado en la 8.9.3 con el Gate). Uso:
//   (en server/) npx wrangler dev --port 8787            y   npx wrangler dev --port 8788 --var IP_MAX:5
//   JSDOM_PATH=... node tests/security_test.js index.html [http://127.0.0.1:8787] [http://127.0.0.1:8788]
// Solo contra servidores locales: las pruebas de abuso mandan muchos mensajes y no se corren contra el servidor real.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const file = process.argv[2] || 'index.html';
const html = fs.readFileSync(file, 'utf8');
const BASE = (process.argv[3] || 'http://127.0.0.1:8787').replace(/\/+$/, ''), BASE_IP = (process.argv[4] || 'http://127.0.0.1:8788').replace(/\/+$/, '');
const WS = BASE.replace(/^http/, 'ws'), WS_IP = BASE_IP.replace(/^http/, 'ws');
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(BASE) || !/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(BASE_IP)) { console.log('Solo contra servidores locales.'); process.exit(1); }
const src = html.split('// ===================== ENGINE START =====================')[1].split('// ===================== ENGINE END =====================')[0];
const E = eval(src + ';Engine');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok  : ' : 'FAIL: ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(pred, ms = 5000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (pred()) return true; } catch (e) {} await sleep(15); } return false; }
const tag = crypto.randomBytes(6).toString('hex');
const code = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[crypto.randomInt(32)]).join('');
const tok = n => ('sec' + n + tag).padEnd(20, 'x');
function client(base, room) {
  return new Promise(res => {
    const ws = new WebSocket(`${base}/ws/${room}`), c = { ws, msgs: [], closed: null, opened: false, last: null,
      send(m) { ws.send(typeof m === 'string' ? m : JSON.stringify(m)); }, clear() { c.msgs = []; },
      async wait(p, ms = 4000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const m = c.msgs.find(p); if (m) return m; await sleep(10); } return null; } };
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (er) { m = e.data; } c.msgs.push(m); c.last = m; };
    ws.onopen = () => { c.opened = true; res(c); };
    ws.onclose = e => { c.closed = e.code; res(c); };
    ws.onerror = () => {};
  });
}

(async () => {
  // ---------- 1. Política de seguridad del contenido (CSP) y dependencias ----------
  const meta = (html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)"/) || [])[1] || '';
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const hash = crypto.createHash('sha256').update(script, 'utf8').digest('base64');
  ok(meta.includes(`'sha256-${hash}'`), 'CSP: el resumen del script coincide (si falla: node tools/csp.js)');
  const scriptSrc = (meta.match(/script-src ([^;]*)/) || [])[1] || '';
  ok(scriptSrc && !scriptSrc.includes("'unsafe-inline'") && !scriptSrc.includes("'unsafe-eval'") && !/https?:/.test(scriptSrc), "CSP: el script solo puede venir de la página y del propio sitio (sin 'unsafe-inline', sin eval, sin otros sitios)");
  ok(/object-src 'none'/.test(meta) && /base-uri 'none'/.test(meta) && /form-action 'none'/.test(meta) && /default-src 'self'/.test(meta), 'CSP: sin plugins, sin <base> ajena, sin formularios hacia afuera');
  ok((html.match(/<script/g) || []).length === 1 && !/ on[a-z]+="/i.test(html.replace(/<script>[\s\S]*<\/script>/, '')), 'un solo script y ningún manejador de eventos en el HTML (la CSP los bloquea)');
  ok(!/https?:\/\/(cdn|unpkg|cdnjs)/.test(script) && fs.existsSync(path.join(path.dirname(file), 'vendor/peerjs/peerjs.min.js')), 'sin librerías de CDN ajenos: PeerJS va en vendor/');
  ok(!/\beval\(|new Function\(|setTimeout\(\s*['"`]/.test(script), 'el script no usa eval, new Function ni setTimeout con texto');

  // ---------- 2. Cliente: XSS con datos de otros jugadores, ?servidor= y credencial ----------
  const evil = `<img src=x data-xss=1 onerror="window.__xss=1"><b data-xss=1>x</b>`;
  const opened = [];
  function win(url, wsLog) {
    const errors = [];
    const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url,
      beforeParse(w) { w.addEventListener('error', e => errors.push(e.message)); if (wsLog) { w.WebSocket = function (u) { wsLog.push(u); return { readyState: 0, send() {}, close() {} }; }; } } });
    const w = dom.window, d = w.document; opened.push(w);
    return { w, d, errors, $: id => d.getElementById(id), click: el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })), pc: () => w.__polychess };
  }
  const xssIn = P => P.d.querySelectorAll('[data-xss]').length > 0 || P.w.__xss === 1;
  // ?servidor=: solo el oficial o uno local
  const log1 = [], A1 = win('http://localhost/?servidor=' + encodeURIComponent('https://atacante.example'), log1);
  A1.click(A1.$('btnWizard')); A1.click(A1.$('btnWizOnline')); A1.$('nameInput').value = 'x'; A1.click(A1.$('btnCreate')); await sleep(200);
  ok(log1.length && log1.every(u => u.startsWith('wss://polychess.jereguedesm.workers.dev/')), `?servidor= con otro sitio: se conecta al servidor oficial, no al ajeno (${log1[0]})`);
  const log2 = [], A2 = win('http://localhost/?servidor=' + encodeURIComponent(BASE), log2);
  A2.click(A2.$('btnWizard')); A2.click(A2.$('btnWizOnline')); A2.$('nameInput').value = 'x'; A2.click(A2.$('btnCreate')); await sleep(300);
  ok(log2.length && log2[0].startsWith(WS + '/ws/'), '?servidor= con un servidor local: se usa (para las pruebas)');
  const tk = A1.w.localStorage.getItem('polychess_token');
  ok(/^[0-9a-f]{32}$/.test(tk), 'la credencial nueva del dispositivo tiene 128 bits del generador criptográfico');
  // XSS: nombres de la sala, de los jugadores y chat con HTML, en 2 contra 2 con niebla, en Dobles y en el final de la partida
  for (const layout of ['cross', 'dobles']) {
    const P = [0, 1, 2, 3].map(() => win('http://localhost/?servidor=' + encodeURIComponent(BASE)));
    P.forEach(x => x.pc()); // cada ventana con su credencial propia
    const room = code();
    // la sala se crea a mano con nombres maliciosos (como lo haría un cliente modificado)
    const raw = await client(WS, room);
    raw.send({ type: 'create', token: tok('raw' + layout), name: evil, colors: ['blanco', 'azul', 'negro', 'rojo'], names: [evil, evil, evil, evil], opts: { variant: 'teams', layout, fog: layout === 'cross' } });
    await raw.wait(m => m.type === 'lobby');
    raw.send({ type: 'chat', text: evil, scope: 'all' });
    for (const x of P) { x.click(x.$('btnOnline')); x.$('nameInput').value = evil; x.$('codeInput').value = room; x.click(x.$('btnJoin')); }
    const joined = await until(() => P.every(x => x.$('lobbyCode').textContent === room));
    if (!joined) console.log('DBG', P.map(x => [x.$('lobbyCode').textContent, x.errors, x.pc().mode, x.d.getElementById('onlineStatus') && x.d.getElementById('onlineStatus').textContent]));
    for (const [x, q] of P.map((x, q) => [x, q])) { x.click(x.d.querySelector(`.seatbtn[data-q="${q}"][data-a="claim"]`)); await until(() => x.pc().net.seats[q]); }
    raw.send({ type: 'start' });
    await until(() => P.every(x => x.pc().state && x.pc().net.started));
    P[0].$('chatInput').value = evil; P[0].click(P[0].$('chatSend'));
    P[2].pc().net.hostConn.send({ type: 'chat', text: evil, scope: layout === 'cross' ? 'team' : 'all' });
    await sleep(300);
    P[1].click(P[1].$('btnResign')); P[1].click(P[1].$('btnConfirmYes')); await sleep(200);
    P[2].click(P[2].$('btnResign')); P[2].click(P[2].$('btnConfirmYes'));
    await until(() => P.every(x => x.pc().state && x.pc().E.isOver(x.pc().state)));
    await sleep(200);
    ok(P.every(x => x.d.body.textContent.includes('<img src=x')), `${layout}: el HTML de los nombres y el chat se muestra como texto`);
    ok(!P.some(xssIn), `${layout}: ningún HTML de otro jugador se convierte en elementos de la página (lobby, panel, etiquetas, registro, chat, estadísticas)`);
    ok(P.every(x => x.errors.length === 0), `${layout}: sin errores de JavaScript ${JSON.stringify(P.map(x => x.errors))}`);
    P.forEach(x => { try { x.pc().net.ws && x.pc().net.ws.close(); } catch (e) {} x.w.close(); }); raw.ws.close();
  }

  // ---------- 3. Niebla: nada que deje reconstruir lo tapado ----------
  {
    const st0 = E.newGame(null, { variant: 'teams', fog: true, c960: 'mixed' });
    const v = E.fogView(st0, 0);
    ok(!('reps' in v) && !('setup' in v) && !('halfmove' in v) && v.stats === null, 'niebla: la vista no lleva resúmenes de posiciones, fondo 960 ni contador de jugadas');
    // ataque: con los resúmenes (reps) se probaban las jugadas posibles del rival hasta dar con la suya
    const attack = (before, after) => {
      if (!after.reps) return null;
      const keys = new Set(Object.keys(after.reps));
      const hits = E.allLegal(before, before.turn).filter(m => { const s2 = E.applyMove(before, m, 'Q'); return Object.keys(s2.reps || {}).every(k => keys.has(k)) && keys.size === Object.keys(s2.reps || {}).length; });
      return hits.length === 1 ? hits[0] : null;
    };
    let s = E.newGame(null, { variant: 'teams', fog: true }); s = E.applyMove(s, E.allLegal(s, 0).find(m => s.board[E.id(m.fr, m.fc)].t === 'N'), 'Q');
    const before = s, mv = E.allLegal(before, 1).find(m => before.board[E.id(m.fr, m.fc)].t === 'N'), after = E.applyMove(before, mv, 'Q');
    const found = attack(before, after);
    ok(found && found.fr === mv.fr && found.tr === mv.tr && found.tc === mv.tc, 'niebla (comprobación del ataque): con los resúmenes completos se deducía la jugada tapada del rival');
    ok(attack(before, E.fogView(after, 0)) === null, 'niebla: con la vista que manda el servidor ya no se puede');
    const fv = E.fogView(after, 0);
    ok(!fv.last || (fv.board[E.id(fv.last.fr, fv.last.fc)] !== undefined && fv.vis[E.id(fv.last.fr, fv.last.fc)] === '1'), 'niebla: la última jugada no dice de qué casilla tapada salió la pieza');
  }

  // ---------- 4. Servidor: mensajes mal formados, credenciales, colores, chat ----------
  {
    const room = code(), A = await client(WS, room);
    A.send({ type: 'create', token: 'corta', name: 'A' });
    ok(!!await A.wait(m => m.type === 'error' && /Credencial/.test(m.msg)), 'servidor: rechaza credenciales cortas (menos de 16 caracteres)');
    A.send('{no es json'); A.send('[1,2,3]'); A.send('null'); A.send(JSON.stringify({ type: 'move', mv: { fr: '__proto__', fc: {}, tr: [], tc: 1e9 } }));
    A.send('x'.repeat(5000));
    A.send({ type: 'create', token: tok('A'), name: 'A', colors: ['<b>', 'azul', 'negro', 'rojo'], names: ['x'.repeat(500), 'b', 'c', 'd'], opts: { layout: 'nada', clock: { base: -5, inc: 1e12 }, passLimit: 1e9 } });
    const lob = await A.wait(m => m.type === 'lobby');
    ok(!!lob && A.closed === null, 'servidor: sigue andando después de mensajes rotos, enormes y con tipos raros');
    ok(lob && lob.colors.join() === 'blanco,azul,negro,rojo' && lob.layout === 'cross' && lob.clock === null && lob.passLimit === 3, 'servidor: colores, tablero, reloj y pases fuera de rango se reemplazan por los de siempre');
    const B = await client(WS, room); B.send({ type: 'hello', token: tok('B'), name: 'B' }); await B.wait(m => m.type === 'lobby');
    A.send({ type: 'claim', seat: 0 }); B.send({ type: 'claim', seat: 1 });
    const C = await client(WS, room); C.send({ type: 'hello', token: tok('C'), name: 'C' }); await C.wait(m => m.type === 'lobby');
    C.send({ type: 'claim', seat: 2 }); const D = await client(WS, room); D.send({ type: 'hello', token: tok('D'), name: 'D' }); await D.wait(m => m.type === 'lobby'); D.send({ type: 'claim', seat: 3 });
    await until(() => A.last && A.last.seats && A.last.seats.every(Boolean));
    B.send({ type: 'start' }); await sleep(300);
    ok(!A.msgs.some(m => m.type === 'state'), 'servidor: solo quien creó la sala puede empezarla');
    A.send({ type: 'start' }); await A.wait(m => m.type === 'state');
    const X = await client(WS, room); X.send({ type: 'hello', token: tok('X'), name: 'Mirón' }); await X.wait(m => m.type === 'full');
    X.clear(); X.send({ type: 'chat', text: 'spam', scope: 'all' });
    ok(!!await X.wait(m => m.type === 'error' && /chat/.test(m.msg)), 'servidor: con la partida empezada, quien solo mira no puede escribir en el chat');
    X.send({ type: 'move', mv: { fr: 12, fc: 4, tr: 10, tc: 4 } }); X.send({ type: 'resign' }); X.send({ type: 'drawOffer' }); X.send({ type: 'again' }); X.send({ type: 'undoAsk' }); X.send({ type: 'flag' }); X.send({ type: 'claim', seat: 0 });
    await sleep(400);
    const st = A.last && A.last.state;
    ok(st && st.moveNo === 0 && st.alive.every(Boolean) && !st.drawOffer && A.last.seats[0].name === 'A', 'servidor: quien no tiene lugar no puede jugar, rendirse, ofrecer tablas, deshacer, cantar caída ni sacar un lugar');
    ok(A.last.seats.every((s, q) => s.token === (q === 0 ? tok('A') : 'otro' + q)), 'servidor: a cada uno le llega solo su credencial (las ajenas, tapadas)');
    for (const c of [A, B, C, D, X]) c.ws.close();
  }
  // ---------- 5. Servidor: límites contra abusos ----------
  {
    const room = code(), A = await client(WS, room);
    A.send({ type: 'create', token: tok('flood'), name: 'F' }); await A.wait(m => m.type === 'lobby');
    for (let i = 0; i < 120; i++) { try { A.send({ type: 'chat', text: 'x' + i, scope: 'all' }); } catch (e) {} }
    ok(await until(() => A.closed === 4008), `servidor: una conexión que manda mensajes en masa se corta (código ${A.closed})`);
    const lobbyN = A.msgs.filter(m => m.type === 'lobby').length;
    ok(lobbyN < 90, `servidor: no procesa la tanda entera (${lobbyN} de 120 mensajes respondidos)`);
    const many = [];
    for (let i = 0; i < 14; i++) many.push(await client(WS, room));
    const refused = many.filter(c => !c.opened).length;
    ok(refused >= 2, `servidor: una sala no acepta más de 12 conexiones a la vez (${refused} de 14 rechazadas)`);
    many.forEach(c => { try { c.ws.close(); } catch (e) {} });
    await sleep(300);
    const ipc = [];
    for (let i = 0; i < 8; i++) ipc.push(await client(WS_IP, code()));
    const ipRef = ipc.filter(c => !c.opened).length;
    ok(ipRef >= 3, `servidor: una misma dirección no puede abrir conexiones sin límite (con tope de 5 por minuto: ${ipRef} de 8 rechazadas)`);
    ipc.forEach(c => { try { c.ws.close(); } catch (e) {} });
  }
  opened.forEach(w => { try { w.close(); } catch (e) {} });
  console.log(fails ? `\n${fails} FALLAS` : '\nTodo OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
