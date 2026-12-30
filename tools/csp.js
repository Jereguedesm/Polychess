// Pone en index.html la política de seguridad (Content-Security-Policy) con el resumen sha256 del script de la página.
// Hay que correrlo después de cada cambio en el script: node tools/csp.js   (tests/security_test.js avisa si quedó viejo)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const file = path.join(__dirname, '..', 'index.html');
const html = fs.readFileSync(file, 'utf8');
const m = html.match(/<script>([\s\S]*?)<\/script>/);
if (!m) throw new Error('no hay script en index.html');
const hash = crypto.createHash('sha256').update(m[1], 'utf8').digest('base64');
const SERVER = 'polychess.jereguedesm.workers.dev';
const policy = [
  "default-src 'self'",
  `script-src 'self' 'sha256-${hash}'`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' https://${SERVER} wss://${SERVER} https://0.peerjs.com wss://0.peerjs.com http://localhost:* ws://localhost:* http://127.0.0.1:* ws://127.0.0.1:*`,
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');
const out = html.replace(/(<meta http-equiv="Content-Security-Policy" content=")[^"]*(")/, `$1${policy}$2`);
if (out === html) { console.log('CSP sin cambios'); } else { fs.writeFileSync(file, out); console.log('CSP actualizada: sha256-' + hash); }
module.exports = { policy };
