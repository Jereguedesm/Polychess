// Corre prueba-pantalla.html en un Chromium real sin ventana (mide el diseño de verdad, cosa que jsdom no puede).
// Uso: node tests/pantalla_chromium_test.js <dirección donde se sirve el repo>   p. ej. http://127.0.0.1:8099
// Necesita playwright-core (PLAYWRIGHT_PATH) y un Chromium (CHROMIUM_PATH), p. ej. el del paquete @sparticuz/chromium.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright-core');
(async () => {
  const base = process.argv[2] || 'http://127.0.0.1:8099';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--no-zygote'] });
  const p = await b.newPage({ viewport: { width: 2000, height: 1200 } });
  p.on('pageerror', e => console.log('error de la página:', e.message));
  await p.goto(base + '/prueba-pantalla.html'); await p.waitForTimeout(500);
  await p.evaluate(() => document.getElementById('go').click()); await p.waitForTimeout(500);
  await p.waitForFunction(() => !document.getElementById('go').disabled, null, { timeout: 600000 });
  const ls = await p.$$eval('#out > div', d => d.map(x => x.textContent));
  ls.forEach(l => console.log(l.replace(/^FALLA:/, 'FAIL:')));
  const sum = await p.textContent('#sum'); console.log(`prueba-pantalla.html: "${sum}", ${ls.length - 1} comprobaciones`);
  await b.close(); process.exit(sum === 'Todo OK' ? 0 : 1);
})();
