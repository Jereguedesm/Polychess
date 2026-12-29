// Flechas, círculos y premove con un mouse real, en Chromium sin ventana (v8.6).
// Uso: node tests/tablero_chromium_test.js <dirección donde se sirve el repo>   p. ej. http://127.0.0.1:8099
// Necesita playwright-core (PLAYWRIGHT_PATH) y un Chromium (CHROMIUM_PATH). Contra Stockfish usa el motor real (vendor/).
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright-core');
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'ok  : ' : 'FAIL: ') + m); };
(async () => {
  const base = process.argv[2] || 'http://127.0.0.1:8099';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--no-zygote'] });
  const p = await b.newPage({ viewport: { width: 1366, height: 657 } });
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  const start = async prefs => { await p.goto(base + '/index.html'); await p.evaluate(pr => { localStorage.clear(); localStorage.setItem('polychess_prefs', JSON.stringify(pr)); }, prefs); await p.reload(); await p.waitForTimeout(300);
    await p.evaluate(() => { document.getElementById('btnWizard').click(); document.getElementById('btnStart').click(); }); await p.waitForTimeout(300); };
  const W = () => p.evaluate(() => window.__polychess.state.layout === 'duo' ? 8 : 14);
  const ctr = async (r, c) => { const w = await W(); return p.evaluate(([r, c, w]) => { const e = document.querySelectorAll('#board .sq')[r * w + c].getBoundingClientRect(); return [e.left + e.width / 2, e.top + e.height / 2]; }, [r, c, w]); };
  const rclick = async (r, c) => { const [x, y] = await ctr(r, c); await p.mouse.move(x, y); await p.mouse.down({ button: 'right' }); await p.mouse.up({ button: 'right' }); };
  const rdrag = async (a, z, mods = []) => { const [x, y] = await ctr(...a), [x2, y2] = await ctr(...z); await p.mouse.move(x, y); for (const k of mods) await p.keyboard.down(k);
    await p.mouse.down({ button: 'right' }); await p.mouse.move(x2, y2, { steps: 5 }); await p.mouse.up({ button: 'right' }); for (const k of mods) await p.keyboard.up(k); };
  const lclick = async (r, c) => { const [x, y] = await ctr(r, c); await p.mouse.click(x, y); };
  const count = () => p.evaluate(() => [document.querySelectorAll('#annot circle').length, document.querySelectorAll('#annot line').length]);

  // ----- 1 contra 1 contra Stockfish (nivel 4) -----
  await start({ players: 2, opponent: 'bot', botLevel: 4, botSide: 'white' });
  await rclick(6, 4);
  ok((await count()).join() === '1,0', 'clic derecho en una casilla: círculo');
  await rdrag([6, 4], [4, 4]);
  ok((await count()).join() === '1,1' && await p.evaluate(() => document.querySelector('#annot line').getAttribute('stroke')) === '#15781b', 'arrastre con clic derecho: flecha verde');
  ok(await p.evaluate(() => document.querySelector('#annot marker').getAttribute('markerWidth') === '3.52'), 'cabeza de flecha un 12 % más chica que en la v8.6 (3,52 en vez de 4 veces el grosor)');
  await rdrag([6, 3], [4, 3], ['Shift']);
  ok(await p.evaluate(() => [...document.querySelectorAll('#annot line')].some(l => l.getAttribute('stroke') === '#b02a2a')), 'con Shift: flecha roja');
  await rdrag([6, 2], [4, 2], ['Alt']);
  ok(await p.evaluate(() => [...document.querySelectorAll('#annot line')].some(l => l.getAttribute('stroke') === '#1a4fb0')), 'con Alt: flecha azul');
  await rdrag([6, 4], [4, 4]);
  ok((await count()).join() === '1,2', 'repetir la misma flecha la borra');
  const cm = await p.evaluate(() => { const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); document.getElementById('board').dispatchEvent(e); return e.defaultPrevented; });
  ok(cm, 'el clic derecho no abre el menú del navegador sobre el tablero');
  await lclick(4, 0);
  ok((await count()).join() === '0,0', 'un clic izquierdo en el tablero borra flechas y círculos');
  await rclick(3, 3); await lclick(6, 4); await lclick(4, 4);
  await p.waitForFunction(() => window.__polychess.state.moveNo >= 1);
  ok((await count()).join() === '0,0', 'al jugar se borran las marcas');
  // premove: mientras piensa Stockfish, d2-d4
  await lclick(6, 3); await lclick(4, 3);
  ok(await p.evaluate(() => window.__polychess.state.turn === 2 && document.querySelectorAll('#board .sq.pre').length === 2), 'premove: fuera de turno se marca origen y destino');
  await p.waitForFunction(() => window.__polychess.state.moveNo >= 3, null, { timeout: 30000 }).catch(() => {});
  ok(await p.evaluate(() => window.__polychess.state.sans[2] === 'd4' && !document.querySelector('#board .sq.pre')), `premove: se juega solo al llegar el turno (${await p.evaluate(() => window.__polychess.state.sans.join(' '))})`);
  await p.waitForFunction(() => window.__polychess.state.moveNo >= 4, null, { timeout: 30000 }).catch(() => {});
  // premove cancelado con clic derecho
  await p.evaluate(() => { const P = window.__polychess; }); // turno propio: jugar y premover
  await lclick(7, 6); const tgt = await p.evaluate(() => window.__polychess.state.board[5 * 8 + 5] ? [5, 7] : [5, 5]); await lclick(...tgt);
  await p.waitForFunction(() => window.__polychess.state.turn === 2);
  await lclick(6, 7); await lclick(5, 7); // h3 como premove
  const marked = await p.evaluate(() => document.querySelectorAll('#board .sq.pre').length);
  await rclick(3, 0);
  ok(marked === 2 && await p.evaluate(() => !document.querySelector('#board .sq.pre')), 'premove: el clic derecho lo cancela');
  await p.waitForFunction(() => window.__polychess.state.moveNo >= 6, null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(400);
  ok(await p.evaluate(() => window.__polychess.state.turn === 0 && !window.__polychess.state.sans.slice(4).includes('h3')), 'premove cancelado: no se juega');

  // ----- 4 jugadores en el dispositivo: flechas en el tablero en cruz; sin premove (todos juegan acá) -----
  await start({ players: 4, mode: 'ffa' });
  await rdrag([12, 5], [10, 5]); await rclick(13, 7);
  ok((await count()).join() === '1,1', 'tablero en cruz: flecha y círculo');
  ok(errors.length === 0, 'sin errores de JavaScript ' + JSON.stringify(errors));
  await b.close();
  console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
})();
