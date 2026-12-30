// Seguridad en Chromium de verdad (la CSP y el marco no existen en jsdom). Uso:
//   python3 -m http.server 8099 (en la raíz del repo), después
//   PLAYWRIGHT_PATH=... CHROMIUM_PATH=... node tests/security_chromium_test.js http://127.0.0.1:8099
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const BASE = (process.argv[2] || 'http://127.0.0.1:8099').replace(/\/+$/, '');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok  : ' : 'FAIL: ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI)); });
  await p.goto(BASE + '/index.html');
  ok(await p.evaluate(() => !!document.querySelector('meta[http-equiv="Content-Security-Policy"]') && !!window.__polychess), 'la página arranca con su política de seguridad (CSP) puesta');
  await p.click('#btnBot'); await p.waitForTimeout(300);
  const sq = (r, c) => p.locator('#board .sq').nth(r * 8 + c);
  await sq(6, 4).click(); await sq(4, 4).click();
  ok(await p.waitForFunction(() => window.__polychess.state.moveNo >= 2, null, { timeout: 25000 }).then(() => true, () => false), 'con la CSP, Stockfish (trabajador y WebAssembly) responde');
  const peer = await p.evaluate(() => new Promise(res => { const s = document.createElement('script'); s.src = 'vendor/peerjs/peerjs.min.js'; s.onload = () => res(!!window.Peer); s.onerror = () => res(false); document.head.appendChild(s); }));
  ok(peer === true, 'la copia propia de PeerJS carga con la CSP');
  const csp0 = await p.evaluate(() => window.__csp.slice());
  ok(csp0.length === 0, 'sin bloqueos de la CSP en el uso normal ' + JSON.stringify(csp0));
  const ran = await p.evaluate(() => { const d = document.createElement('div'); d.innerHTML = '<img src="data:," onerror="window.__xss=1"><img src="x" onerror="window.__xss=2">'; document.body.appendChild(d); return new Promise(r => setTimeout(() => r(window.__xss || 0), 400)); });
  ok(ran === 0, 'si algún día se colara HTML ajeno, sus manejadores de eventos no corren (la CSP los bloquea)');
  const ext = await p.evaluate(() => new Promise(res => { const s = document.createElement('script'); s.src = 'http://localhost:9/x.js'; s.onload = () => res('cargó'); s.onerror = () => res('bloqueado'); document.head.appendChild(s); setTimeout(() => res('bloqueado'), 1500); }));
  ok(ext === 'bloqueado', 'un script de otro sitio no carga');
  ok(errs.length === 0, 'sin errores de JavaScript ' + JSON.stringify(errs));
  // Marco: otro sitio (localhost en vez de 127.0.0.1 es otro origen) no puede meter el juego adentro; el mismo sitio sí (las pruebas)
  const other = BASE.includes('127.0.0.1') ? BASE.replace('127.0.0.1', 'localhost') : BASE.replace('localhost', '127.0.0.1');
  const q = await b.newPage();
  await q.goto(other + '/version.json');
  await q.setContent(`<iframe id="f" src="${BASE}/index.html" width="900" height="600"></iframe>`);
  await q.waitForTimeout(1500);
  const fr = q.frames().find(f => f.url().startsWith(BASE));
  const framed = fr ? await fr.evaluate(() => ({ game: !!window.__polychess, link: !!document.querySelector('a[target="_top"]') })) : null;
  ok(framed && !framed.game && framed.link, 'dentro de una página de otro sitio, el juego no arranca y ofrece abrirse en su pestaña (clickjacking)');
  const s2 = await b.newPage();
  await s2.goto(BASE + '/version.json');
  await s2.setContent(`<iframe id="f" src="${BASE}/index.html" width="900" height="600"></iframe>`);
  await s2.evaluate(base => { /* la página vacía hereda el origen de version.json */ }, BASE);
  await s2.waitForTimeout(1500);
  const fr2 = s2.frames().find(f => f.url().startsWith(BASE + '/index.html'));
  ok(fr2 && await fr2.evaluate(() => !!window.__polychess), 'dentro de una página del mismo sitio (las pruebas de pantalla), el juego arranca');
  await b.close();
  console.log(fails ? `\n${fails} FALLAS` : '\nTodo OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
