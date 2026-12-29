// Arma vendor/openings.json (posición → nombre de la apertura) a partir de los archivos de lichess chess-openings
// (vendor/openings/a.tsv … e.tsv, dominio público / CC0: https://github.com/lichess-org/chess-openings).
// La clave es la FEN que calcula el propio juego (piezas, turno, enroques y al paso), así coincide con la de cada partida.
// Uso: node tools/build-openings.js
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const E = new Function(html.split('// ===================== ENGINE START =====================')[1].split('// ===================== ENGINE END =====================')[0] + '; return Engine;')();
const key = fen => fen.split(' ').slice(0, 4).join(' ');
const out = {}; let lines = 0, bad = 0;
for (const f of ['a', 'b', 'c', 'd', 'e']) {
  const rows = fs.readFileSync(path.join(ROOT, 'vendor/openings', f + '.tsv'), 'utf8').trim().split('\n').slice(1);
  for (const row of rows) {
    const [eco, name, pgn] = row.split('\t'); lines++;
    let st = E.newGame(['Blanco', 'Negro'], { layout: 'duo', rules: 'classic' }), okLine = true;
    for (const tok of pgn.split(/\s+/).filter(t => t && !/^\d+\.+$/.test(t))) {
      const san = tok.replace(/[+#]/g, '');
      const mv = E.allLegal(st, st.turn).flatMap(m => m.promo ? ['Q', 'R', 'B', 'N'].map(pt => [m, pt]) : [[m, undefined]])
        .find(([m, pt]) => E.sanOf(st, m, pt).replace(/[+#]/g, '') === san);
      if (!mv) { okLine = false; break; }
      st = E.applyMove(st, mv[0], mv[1]);
    }
    if (!okLine) { bad++; continue; }
    out[key(E.toFen(st))] = eco + ' ' + name;
  }
}
fs.writeFileSync(path.join(ROOT, 'vendor/openings.json'), JSON.stringify(out));
console.log(`${lines} aperturas leídas, ${bad} sin poder jugar, ${Object.keys(out).length} posiciones; vendor/openings.json: ${fs.statSync(path.join(ROOT, 'vendor/openings.json')).size} bytes`);
