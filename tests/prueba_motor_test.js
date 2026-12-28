// Corre prueba-motor.html en jsdom, con fetch al archivo local y un Worker de prueba que corre Stockfish en Node.
// Uso: node prueba_motor_test.js <carpeta del repo> (desde una carpeta con jsdom instalado)
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const root = path.resolve(process.argv[2]);
const procs = [];
const dom = new JSDOM(fs.readFileSync(path.join(root, 'prueba-motor.html'), 'utf8'), { runScripts: 'dangerously', url: 'http://localhost/prueba-motor.html',
  beforeParse(w) {
    w.fetch = async u => ({ text: async () => fs.readFileSync(path.join(root, String(u).split('?')[0]), 'utf8') });
    w.Worker = class {
      constructor(url) {
        this.c = spawn(process.execPath, [path.join(root, String(url).split('?')[0])], { stdio: 'pipe' }); procs.push(this.c);
        let buf = ''; this.c.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l && this.onmessage) this.onmessage({ data: l }); } });
      }
      postMessage(t) { this.c.stdin.write(t + '\n'); }
      terminate() { this.c.kill(); }
    };
  } });
const d = dom.window.document;
const t0 = Date.now();
const iv = setInterval(() => {
  const s = d.getElementById('sum').textContent;
  if (s && s !== 'Probando…' || Date.now() - t0 > 120000) {
    clearInterval(iv); procs.forEach(c => c.kill());
    const lines = [...d.querySelectorAll('#out div')].map(x => x.textContent);
    lines.forEach(l => console.log(l));
    console.log(`prueba-motor.html: "${s}", ${lines.filter(l => l.startsWith('ok')).length} comprobaciones ok`);
    process.exit(s === 'Todo OK' ? 0 : 1);
  }
}, 100);
