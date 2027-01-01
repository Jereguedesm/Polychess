// Capturas de pantalla para comparar estilos: inicio, elegir partida, partida de 4 y Dice Chess, en PC y teléfono.
// Uso: node tools/capturas.js http://127.0.0.1:8099 <carpeta> <prefijo> [--page=versiones/...]
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const [BASE, DIR, PRE] = process.argv.slice(2); const PAGE = process.argv.find(a => a.startsWith('--page='))?.slice(7) || 'index.html';
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
  for (const [tag, vp] of [['pc', { width: 1366, height: 768 }], ['tel', { width: 390, height: 844 }]]) {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: tag === 'tel' ? 2 : 1 }); const p = await ctx.newPage();
    await p.goto(`${BASE}/${PAGE}`); await p.waitForFunction(() => window.__polychess && !document.getElementById('menu').classList.contains('hidden'));
    await p.waitForTimeout(300); await p.screenshot({ path: `${DIR}/${PRE}_inicio_${tag}.png` });
    await p.click('#btnWizard'); await p.waitForTimeout(300); await p.screenshot({ path: `${DIR}/${PRE}_crear_${tag}.png` });
    await p.click('#btnStart'); await p.waitForTimeout(300);
    await p.evaluate(() => { const P = window.__polychess, E = P.E; let s = P.state, seed = 5; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 14; i++) { const ms = E.allLegal(s, s.turn); s = E.applyMove(s, ms[Math.floor(r() * ms.length)], 'Q'); } P.load(s); });
    await p.waitForTimeout(400); await p.screenshot({ path: `${DIR}/${PRE}_partida_${tag}.png` });
    // 1 contra 1
    await p.evaluate(() => { localStorage.setItem('polychess_prefs', JSON.stringify({ players: 2, opponent: 'human', board: '' })); localStorage.removeItem('polychess_v2'); });
    await p.goto(`${BASE}/${PAGE}`); await p.waitForFunction(() => window.__polychess && !document.getElementById('menu').classList.contains('hidden'));
    await p.click('#btnWizard'); await p.click('#btnStart'); await p.waitForTimeout(300);
    await p.evaluate(() => { const P = window.__polychess, E = P.E; let s = P.state, seed = 9; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 9; i++) { const ms = E.allLegal(s, s.turn); s = E.applyMove(s, ms[Math.floor(r() * ms.length)], 'Q'); } P.load(s); });
    await p.waitForTimeout(400); await p.screenshot({ path: `${DIR}/${PRE}_1v1_${tag}.png` });
    await ctx.close();
  }
  await b.close();
})();
