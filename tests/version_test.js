// Aviso de versión nueva. Uso: node version_test.js <ruta al html> (desde una carpeta con jsdom)
const fs = require('fs'), path = require('path');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const html = fs.readFileSync(process.argv[2], 'utf8');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok  : ' : 'FAIL: ') + m); if (!c) fails++; };
const tick = ms => new Promise(r => setTimeout(r, ms));
const own = (html.match(/const APP_VERSION = '([^']+)'/) || [])[1];
const file = JSON.parse(fs.readFileSync(path.join(path.dirname(process.argv[2]), 'version.json'), 'utf8')).version;
ok(own && own === file, `version.json (${file}) coincide con la versión de la página (${own})`);
ok(html.includes(`id="appVersion">v${own}<`), 'el inicio muestra la misma versión');
(async () => {
  for (const [served, show] of [[own, false], ['99.0', true]]) {
    const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://jereguedesm.github.io/Polychess/?sala=ABCDE',
      beforeParse(w) { w.fetch = async (u, o) => { w.__asked = { u, o }; return { ok: true, json: async () => ({ version: served }) }; }; } });
    const w = dom.window, d = w.document; await tick(50);
    const box = d.getElementById('newVersion');
    ok(w.__asked && /^version\.json\?t=\d+$/.test(w.__asked.u) && w.__asked.o.cache === 'no-store', 'consulta version.json sin caché');
    ok(box.classList.contains('hidden') !== show, show ? 'con una versión publicada más nueva aparece el aviso' : 'con la misma versión no aparece nada');
    if (show) {
      ok(d.getElementById('newVersionText').textContent.includes('99.0'), 'el aviso dice qué versión hay');
      const nu = w.__polychess.newVersionUrl('https://jereguedesm.github.io/Polychess/?sala=ABCDE&servidor=', '99.0');
      ok(nu.includes('sala=ABCDE') && nu.includes('servidor=') && nu.endsWith('v=99.0'), `Actualizar abre la página con ?v=99.0 y conserva la sala: ${nu}`);
    }
    w.close();
  }
  console.log(fails ? fails + ' FALLAS' : 'Todo OK'); process.exit(fails ? 1 : 0);
})();
