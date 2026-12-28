// Propuesta de tablero circular: S sectores iguales en 8 anillos, isla central de radio r0 (en grosores de anillo).
const fs = require('fs'); // Uso: node tools/diagram-circular.js (escribe circ2.svg, circ3.svg y circ4.svg en la carpeta actual)
const cfgs = [
  { n: 2, S: 32, r0: 1.75, armies: [{ c: '#f4f4f4', t: '#222' }, { c: '#222', t: '#f4f4f4' }] },
  { n: 3, S: 36, r0: 2, armies: [{ c: '#f4f4f4', t: '#222' }, { c: '#2f6fd6', t: '#fff' }, { c: '#222', t: '#f4f4f4' }] },
  { n: 4, S: 40, r0: 2.25, armies: [{ c: '#f4f4f4', t: '#222' }, { c: '#2f6fd6', t: '#fff' }, { c: '#222', t: '#f4f4f4' }, { c: '#d63b3b', t: '#fff' }] },
];
const RINGS = 8, back = 'RNBQKBNR';
for (const { n, S, r0, armies } of cfgs) {
  const R = r0 + RINGS, U = 300 / R, W = 640;
  const cx = W / 2, cy = W / 2 + 10;
  const pt = (r, a) => [cx + r * U * Math.sin(a), cy + r * U * Math.cos(a)]; // a=0 abajo, crece en sentido antihorario visto
  const da = 2 * Math.PI / S, gap = (S - 8 * n) / n;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W + 70}" font-family="DejaVu Sans,sans-serif"><rect width="100%" height="100%" fill="#fff"/>`;
  for (let k = 0; k < RINGS; k++) for (let s = 0; s < S; s++) {
    const ri = r0 + k, ro = ri + 1, a0 = s * da - 4 * da, a1 = a0 + da; // el ejército 0 queda centrado abajo
    const [x1, y1] = pt(ro, a0), [x2, y2] = pt(ro, a1), [x3, y3] = pt(ri, a1), [x4, y4] = pt(ri, a0);
    const fill = (k + s) % 2 ? '#769656' : '#eeeed2';
    svg += `<path d="M${x1},${y1} A${ro * U},${ro * U} 0 0 1 ${x2},${y2} L${x3},${y3} A${ri * U},${ri * U} 0 0 0 ${x4},${y4} Z" fill="${fill}" stroke="#555" stroke-width=".4"/>`;
  }
  svg += `<circle cx="${cx}" cy="${cy}" r="${r0 * U}" fill="#c9a227"/><text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="13" font-weight="700" fill="#3a2a00">isla</text>`;
  armies.forEach((A, p) => {
    const s0 = p * (8 + gap);
    for (let j = 0; j < 8; j++) for (const [k, t] of [[RINGS - 1, back[j]], [RINGS - 2, 'P']]) {
      const s = s0 + (7 - j), a = s * da - 4 * da + da / 2, [x, y] = pt(r0 + k + .5, a);
      const rad = Math.min(.36 * U, .36 * (r0 + k + .5) * U * da);
      svg += `<circle cx="${x}" cy="${y}" r="${rad}" fill="${A.c}" stroke="#000" stroke-width=".8"/><text x="${x}" y="${y + rad * .38}" text-anchor="middle" font-size="${rad * 1.05}" font-weight="700" fill="${A.t}">${t}</text>`;
    }
  });
  const inner = (2 * Math.PI * (r0 + .5) / S), outer = (2 * Math.PI * (r0 + RINGS - .5) / S);
  svg += `<text x="12" y="${W + 30}" font-size="13" font-weight="700">${n} jugadores: ${S} × 8 anillos = ${S * 8} casillas, ${gap} columnas libres entre ejércitos</text>`;
  svg += `<text x="12" y="${W + 54}" font-size="13">Isla: ${(100 * r0 / R).toFixed(0)}% del radio. Ancho/alto de casilla: ${outer.toFixed(2)} en el borde, ${inner.toFixed(2)} junto a la isla.</text></svg>`;
  fs.writeFileSync(`circ${n}.svg`, svg);
  console.log(n, S, 'isla', (100 * r0 / R).toFixed(1) + '%', 'aspecto borde', outer.toFixed(2), 'centro', inner.toFixed(2));
}
