// Dibuja docs/circular-2.svg, docs/circular-3.svg y docs/circular-4.svg con la posición inicial, desde el motor del juego.
// Uso: node tools/diagram-circular.js [index.html]
const fs = require('fs');
const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
const E = new Function(html.split('// ===================== ENGINE START =====================')[1].split('// ===================== ENGINE END =====================')[0] + '; return Engine;')();
const COL = [{ c: '#f4f4f4', t: '#222' }, { c: '#2f6fd6', t: '#fff' }, { c: '#222', t: '#f4f4f4' }, { c: '#d63b3b', t: '#fff' }];
for (const n of [2, 3, 4]) {
  const L = 'circ' + n, g = E.geo(L), st = E.newGame(null, { layout: L, rand: () => 0 }), R = g.R0 + 8, U = 640 / (2 * R), W = 2 * R * U;
  const P = ([x, y]) => [((x + R) * U).toFixed(1), ((y + R) * U).toFixed(1)];
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W.toFixed(0)}" height="${(W + 40).toFixed(0)}" font-family="DejaVu Sans,sans-serif"><rect width="100%" height="100%" fill="#fff"/>`;
  for (let r = 0; r < 8; r++) for (let c = 0; c < g.S; c++) {
    const pts = E.circ.shape(L, r, c), light = (r + c) % 2 === 0;
    svg += `<polygon points="${pts.map(p => P(p).join(',')).join(' ')}" fill="${light ? '#eeeed2' : '#769656'}" stroke="#555" stroke-width=".3"/>`;
    const x = st.board[r * g.S + c];
    const rho = g.R0 + 7.5 - r, th = 2 * Math.PI * (c + .5) / g.S, [px, py] = P([-rho * Math.sin(th), rho * Math.cos(th)]);
    if (x) { const k = Math.min(1, 2 * Math.PI * rho / g.S), rad = .4 * k * U; svg += `<circle cx="${px}" cy="${py}" r="${rad}" fill="${COL[x.p].c}" stroke="#000" stroke-width=".7"/><text x="${px}" y="${+py + rad * .38}" text-anchor="middle" font-size="${rad * 1.05}" font-weight="700" fill="${COL[x.p].t}">${x.t}</text>`; }
    const co = E.coordOf(st, r, c);
    if (r === 0) { const t2 = 2 * Math.PI * (c + .5) / g.S, [lx, ly] = P([-(R + .0 - .22) * Math.sin(t2), (R - .22) * Math.cos(t2)]); svg += `<text x="${lx}" y="${+ly + 3}" text-anchor="middle" font-size="8" fill="#333">${co.rank}</text>`; }
  }
  const [cx, cy] = P([0, 0]);
  svg += `<circle cx="${cx}" cy="${cy}" r="${g.R0 * U}" fill="#2a2d33"/><text x="${cx}" y="${+cy + 4}" text-anchor="middle" font-size="12" fill="#bbb">isla</text>`;
  svg += `<text x="10" y="${(W + 26).toFixed(0)}" font-size="14" font-weight="700">${n} jugadores: ${g.S} columnas × 8 anillos; ${(g.S - 10 * n) / n} ${(g.S - 10 * n) / n === 1 ? "columna libre" : "columnas libres"} entre ejércitos</text></svg>`;
  fs.writeFileSync(`docs/circular-${n}.svg`, svg);
}
