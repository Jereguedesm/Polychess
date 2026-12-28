// Dibuja docs/hexagono-centro.svg: casillas con sus nombres y las dos líneas de la dama que cruza el centro.
const fs = require('fs');
const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
const E = new Function(html.split('// ===================== ENGINE START =====================')[1].split('// ===================== ENGINE END =====================')[0] + '; return Engine;')();
const S = 46, ox = 9.2, oy = 9.4, P = ([x, y]) => [((x + ox) * S).toFixed(1), ((y + oy) * S).toFixed(1)];
const st = E.newGame(null, { layout: 'tri' });
const cen = (r, c) => { const p = E.tri.shape(r, c); return [p.reduce((a, q) => a + q[0], 0) / 4, p.reduce((a, q) => a + q[1], 0) / 4]; };
const queen = [1, 4], curve = [[2, 4], [3, 4], [11, 3], [10, 3], [9, 3], [8, 3]], straight = [[11, 4], [11, 5], [11, 6], [11, 7]];
const key = (r, c) => r * 8 + c, inC = new Set(curve.map(x => key(...x))), inS = new Set(straight.map(x => key(...x)));
let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${(18.4 * S) | 0}" height="${(17.6 * S) | 0}" font-family="system-ui,Segoe UI,sans-serif">\n<rect width="100%" height="100%" fill="#ffffff"/>\n`;
for (let r = 0; r < 12; r++) for (let c = 0; c < 8; c++) {
  const light = (r % 4 + c) % 2, k = key(r, c);
  const fill = k === key(...queen) ? '#9ec5f8' : inS.has(k) ? '#f2c94c' : inC.has(k) ? '#f4a3a3' : light ? '#eeeed2' : '#769656';
  out += `<polygon points="${E.tri.shape(r, c).map(p => P(p).join(',')).join(' ')}" fill="${fill}" stroke="#555" stroke-width=".6"/>\n`;
  const [x, y] = P(cen(r, c));
  out += `<text x="${x}" y="${+y + 5}" text-anchor="middle" font-size="13" fill="${light ? '#333' : '#fff'}">${E.sqLabel(st, r, c)}</text>\n`;
}
const [qx, qy] = P(cen(...queen));
out += `<text x="${qx}" y="${+qy - 12}" text-anchor="middle" font-size="12" font-weight="700">Dama</text>\n`;
out += `<g font-size="15"><rect x="10" y="10" width="16" height="16" fill="#f4a3a3"/><text x="32" y="23">Curva (ya existía): e3, e4, d12, d11, d10, d9</text>
<rect x="10" y="34" width="16" height="16" fill="#f2c94c"/><text x="32" y="47">Recta nueva (v8.0): después de d12 sigue por e12, f12, g12, h12</text>
<text x="10" y="71">Blanco filas 1–4 (abajo), Azul 5–8 (arriba a la izquierda), Negro 9–12 (arriba a la derecha)</text></g>\n</svg>\n`;
fs.writeFileSync(process.argv[3] || 'docs/hexagono-centro.svg', out);
