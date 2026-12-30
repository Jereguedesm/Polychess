// Prueba del servidor de salas: cuatro dispositivos simulados con WebSockets reales juegan partidas completas.
// Uso: node tests/server_test.js [dirección del servidor]   (por defecto http://127.0.0.1:8787, con `npx wrangler dev --port 8787 --var IP_MAX:1000` en server/:
// la batería abre muchas conexiones seguidas, más que el tope de 60 por minuto y dirección del servidor real)
// Contra el servidor desplegado: node tests/server_test.js https://polychess.<subdominio>.workers.dev
// La misma batería corre en el navegador con prueba.html.
const fs = require('fs');
const path = require('path');
const { engineModule, out } = require('../tools/build-engine.js');
const { runSuite } = require('./server_suite.js');
const BASE = (process.argv[2] || 'http://127.0.0.1:8787').replace(/\/+$/, '');
// latencia simulada en ms (ida y vuelta), para reproducir una conexión real: LAG=250 node tests/server_test.js
const LAG = +(process.env.LAG || 0);
const ok = (c, m) => console.log((c ? 'ok  : ' : 'FAIL: ') + m);
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const E = new Function(html.split('// ===================== ENGINE START =====================')[1]
  .split('// ===================== ENGINE END =====================')[0] + '; return Engine;')();
(async () => {
  let fails = 0;
  const fresh = fs.readFileSync(out, 'utf8') === engineModule();
  ok(fresh, 'server/src/engine.js está al día con index.html (si falla: node tools/build-engine.js)'); if (!fresh) fails++;
  const r = await runSuite({ BASE, E, ok, log: console.log, lag: LAG });
  fails += r.fails;
  const l = r.latency.slice().sort((a, b) => a - b);
  if (l.length) console.log(`latencia por jugada (de enviar a que la reciben los cuatro): mediana ${l[l.length >> 1]} ms, p95 ${l[Math.floor(l.length * .95)]} ms, ${l.length} jugadas`);
  console.log(fails ? `\n${fails} FALLAS` : '\nTodo OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
