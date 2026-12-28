// Copia el motor del juego (bloque Engine de index.html) al servidor, para que ambos usen exactamente las mismas reglas.
// Uso: node tools/build-engine.js   (lo corre también tests/server_test.js para comprobar que la copia está al día)
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
function engineModule() {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const src = html.split('// ===================== ENGINE START =====================')[1]
                  .split('// ===================== ENGINE END =====================')[0];
  return '// ARCHIVO GENERADO por tools/build-engine.js a partir de index.html. No editar a mano.\n' +
         src.trim() + '\n\nexport default Engine;\n';
}
const out = path.join(root, 'server', 'src', 'engine.js');
if (require.main === module) { fs.writeFileSync(out, engineModule()); console.log('server/src/engine.js actualizado'); }
module.exports = { engineModule, out };
