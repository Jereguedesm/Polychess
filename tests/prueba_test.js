// Corre prueba.html en jsdom contra un servidor local, para comprobar que la página de prueba funciona.
// Uso: python3 -m http.server 8099 (en la raíz del repo) y `npx wrangler dev --port 8787` (en server/), después:
//      JSDOM_PATH=... node tests/prueba_test.js [http://127.0.0.1:8099] [http://127.0.0.1:8787]
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const PAGE = (process.argv[2] || 'http://127.0.0.1:8099') + '/prueba.html?servidor=' + encodeURIComponent(process.argv[3] || 'http://127.0.0.1:8787');
(async () => {
  const dom = await JSDOM.fromURL(PAGE, { runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true,
    beforeParse(w) { w.fetch = (u, o) => fetch(new URL(u, w.location.href), o); } });
  const w = dom.window, d = w.document, t0 = Date.now();
  while (Date.now() - t0 < 150000) {
    const sum = d.getElementById('sum') && d.getElementById('sum').textContent;
    if (sum && sum !== 'Probando…') break;
    await new Promise(r => setTimeout(r, 200));
  }
  const sum = d.getElementById('sum').textContent;
  const lines = d.getElementById('out').textContent;
  const okCount = (lines.match(/ok  :/g) || []).length;
  console.log(`prueba.html: "${sum}", ${okCount} comprobaciones ok`);
  console.log(lines.split('ok  :').length > 1 ? '' : lines.slice(0, 500));
  process.exit(sum === 'Todo OK' && okCount > 30 ? 0 : 1);
})();
