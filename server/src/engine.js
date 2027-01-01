// ARCHIVO GENERADO por tools/build-engine.js a partir de index.html. No editar a mano.
// Lógica del juego, sin interfaz. Coordenadas: fila r (0 = arriba) y columna c (0 = izquierda).
const Engine = (() => {
  // Tableros: 'cross' = cruz de 14×14 sin las esquinas de 3×3 (cuatro ejércitos, uno por lado);
  // 'codo' = rectángulo de 16 de ancho por 14 de largo, dos ejércitos abajo y dos arriba, lado a lado (codo a codo).
  // La geometría se elige por partida (state.layout) y el motor la toma de cada estado o tablero que recibe.
  const LAYOUTS = {
    cross: {
      layout: 'cross', W: 14, H: 14, players: [0, 1, 2, 3],
      valid: (r, c) => r >= 0 && r < 14 && c >= 0 && c < 14 && !((r < 3 || r > 10) && (c < 3 || c > 10)),
      fwd: [[-1, 0], [0, 1], [1, 0], [0, -1]],
      // casilla de origen: i = 0..7 a lo largo del fondo, depth = 0 (fondo) o 1 (peones)
      home: (p, i, d) => [[13 - d, 3 + i], [3 + i, d], [d, 3 + i], [3 + i, 13 - d]][p],
      progress: (p, r, c) => [13 - r, c, r, 13 - c][p],
      rankIdx: (p, r, c) => (p === 0 || p === 2) ? c - 3 : r - 3,
      homeZone(r, c) {
        if (r >= 12 && c >= 3 && c <= 10) return 0;
        if (c <= 1 && r >= 3 && r <= 10) return 1;
        if (r <= 1 && c >= 3 && c <= 10) return 2;
        if (c >= 12 && r >= 3 && r <= 10) return 3;
        return -1;
      },
    },
    codo: {
      layout: 'codo', W: 16, H: 14, players: [0, 1, 2, 3],
      valid: (r, c) => r >= 0 && r < 14 && c >= 0 && c < 16,
      // 0 = abajo a la izquierda, 1 = arriba a la derecha, 2 = arriba a la izquierda, 3 = abajo a la derecha.
      // Así cada uno tiene a su rival enfrente (0 con 2, 1 con 3), los equipos son 0+3 y 1+2, y el orden
      // de turnos queda 1-2-2-1 como en la cruz.
      fwd: [[-1, 0], [1, 0], [1, 0], [-1, 0]],
      home: (p, i, d) => [[13 - d, i], [d, 8 + i], [d, i], [13 - d, 8 + i]][p],
      progress: (p, r, c) => (p === 0 || p === 3) ? 13 - r : r,
      rankIdx: (p, r, c) => (p === 0 || p === 2) ? c : c - 8,
      homeZone(r, c) {
        if (r >= 12) return c < 8 ? 0 : 3;
        if (r <= 1) return c < 8 ? 2 : 1;
        return -1;
      },
    },
  };
  // 'duo' = partida clásica de 2 jugadores en 8×8: juegan los lugares 0 (abajo, blancas) y 2 (arriba, negras);
  // los lugares 1 y 3 no existen (no tienen piezas y nunca tienen turno).
  LAYOUTS.duo = {
    layout: 'duo', W: 8, H: 8, players: [0, 2],
    valid: (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8,
    fwd: [[-1, 0], [0, 1], [1, 0], [0, -1]],
    home: (p, i, d) => p === 0 ? [7 - d, i] : [d, i],
    progress: (p, r, c) => p === 0 ? 7 - r : r,
    rankIdx: (p, r, c) => c,
    homeZone: (r, c) => r >= 6 ? 0 : r <= 1 ? 2 : -1,
  };
  // 'dobles' = 2 contra 2 en 8×8 con piezas compartidas (Jere, 29/12). Cuatro lugares: 0 y 2 abajo (blancas), 1 y 3 arriba
  // (negras); los turnos van 0, 1, 2, 3 (Blanco 1, Negro 1, Blanco 2, Negro 2). Las piezas del equipo son del primero de cada
  // pareja (0 o 1) y las mueve cualquiera de los dos; el segundo (2 o 3) es dueño solo de su rey, que ocupa la casilla de la dama.
  LAYOUTS.dobles = {
    layout: 'dobles', W: 8, H: 8, players: [0, 1, 2, 3], shared: true,
    valid: (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8,
    fwd: [[-1, 0], [1, 0], [-1, 0], [1, 0]],
    home: (p, i, d) => p % 2 ? [d, i] : [7 - d, i],
    progress: (p, r, c) => p % 2 ? r : 7 - r,
    rankIdx: (p, r, c) => c,
    homeZone: (r, c) => r >= 6 ? 0 : r <= 1 ? 1 : -1,
  };
  // 'tri' = hexágono de 3 jugadores (96 casillas): 6 cuadriláteros de 4×4, dos por jugador, jugadores en lados alternos.
  // Casilla (p, i, f): p = dueño de la zona (0 abajo, 1 arriba a la izquierda, 2 arriba a la derecha), i = fila desde
  // su borde (0 a 3, hacia el centro), f = columna de 0 a 7 de izquierda a derecha vista por p. Se guarda como r = 4p + i, c = f.
  // Al cruzar el borde del centro (i = 3 → 4) se entra a la zona del vecino: la columna f pasa a 7 − f y las direcciones
  // se invierten. Las columnas 0-3 llevan al vecino de la izquierda (el siguiente en sentido horario), las 4-7 al de la derecha.
  LAYOUTS.tri = {
    layout: 'tri', W: 8, H: 12, players: [0, 1, 2],
    valid: (r, c) => r >= 0 && r < 12 && c >= 0 && c < 8,
    fwd: [[1, 0], [1, 0], [1, 0], [1, 0]], // no se usa: los peones avanzan por su carril (ver triStep)
    home: (p, i, d) => [4 * p + d, i],
    progress: (p, r, c) => Math.floor(r / 4) === p ? r % 4 : 7 - r % 4, // 7 = fila de fondo del rival al final del carril
    rankIdx: (p, r, c) => c,
    homeZone: (r, c) => r % 4 <= 1 ? Math.floor(r / 4) : -1,
  };
  // 'circ2', 'circ3', 'circ4' = tablero circular (Jere, 28/12): 8 anillos alrededor de una isla central vacía, con 32, 36 o 40
  // casillas por anillo para 2, 3 o 4 jugadores (44 con 4, Jere). Casilla (r, c): r = anillo desde la pared (0) hasta la isla
  // (7), c = columna (sector) de 0 a S − 1 en sentido horario empezando abajo. Cada columna llega entera hasta la isla.
  // Cada ejército ocupa 10 columnas pegado a la pared: las 8 piezas en el anillo 0 con 8 peones delante, y una columna de
  // peones a cada costado (dos peones por costado), para que quede envuelto en peones (Jere): así las torres vecinas no se
  // ven por la pared. Los ejércitos quedan repartidos con la máxima separación. Los peones avanzan hacia la isla y coronan
  // en el anillo 7, la última casilla antes de la isla. La isla no se pisa ni se atraviesa.
  const CIRC = { 2: { S: 32, R0: 1.75 }, 3: { S: 36, R0: 2 }, 4: { S: 44, R0: 2.5 } };
  for (const n of [2, 3, 4]) {
    const { S, R0 } = CIRC[n], players = n === 2 ? [0, 2] : n === 3 ? [0, 1, 2] : [0, 1, 2, 3];
    const base = p => n === 3 ? p * S / 3 : p * S / 4; // el ejército p queda centrado en el borde de esta columna
    const idx = (p, c) => (((base(p) + 4 - c) % S) + S) % S; // columna del ejército p vista por él: 0 = costado izquierdo, 9 = derecho
    LAYOUTS['circ' + n] = {
      layout: 'circ' + n, circ: true, W: S, H: 8, S, R0, players, base,
      valid: (r, c) => r >= 0 && r < 8 && c >= 0 && c < S,
      fwd: [[1, 0], [1, 0], [1, 0], [1, 0]], // no se usa: el peón avanza hacia la isla (ver circTargets)
      home: (p, i, d) => [d, (((base(p) + 3 - i) % S) + S) % S], // i = 0..7: las 8 piezas, de izquierda a derecha
      sidePawns: p => [[0, 0], [1, 0], [0, 9], [1, 9]].map(([d, j]) => [d, (((base(p) + 4 - j) % S) + S) % S]),
      progress: (p, r, c) => r,
      rankIdx: (p, r, c) => idx(p, c) - 1,
      homeZone: (r, c) => { if (r > 1) return -1; for (const p of players) if (idx(p, c) < 10) return p; return -1; },
    };
  }
  for (const g of Object.values(LAYOUTS)) g.size = g.W * g.H;
  let G = LAYOUTS.cross;
  // Toma la geometría de un estado, un tablero o un nombre de tablero.
  const layoutOf = x => typeof x === 'string' ? (LAYOUTS[x] ? x : 'cross')
    // un tablero suelto no dice su forma: con el mismo tamaño se sigue con la geometría en uso (8×8 puede ser 1 contra 1 o Dobles)
    : Array.isArray(x) ? (G && G.size === x.length ? G.layout : (Object.values(LAYOUTS).find(g => g.size === x.length) || LAYOUTS.cross).layout)
    : x && x.board ? (x.layout && LAYOUTS[x.layout] && LAYOUTS[x.layout].size === x.board.length ? x.layout : layoutOf(x.board)) : 'cross';
  const use = x => (G = LAYOUTS[layoutOf(x)]);

  // --- Decisiones de diseño abiertas (fáciles de cambiar) ---
  // Coronación: cantidad de casillas que el peón tiene que avanzar desde su fila de fondo.
  // 13 = primera fila del ejército de enfrente. 7 = línea central (variante de las versiones online de 4 jugadores).
  const PROMO_PROGRESS = 13;
  // Captura al paso: 'round' = vale hasta que el dueño del peón vuelva a mover;
  // 'next' = solo para el jugador que mueve inmediatamente después (como en el ajedrez de dos).
  const EP_WINDOW = 'round';
  // Orden del fondo, de izquierda a derecha desde el punto de vista de Blanco (índice 3 = dama, 4 = rey).
  const ORDER = ['R','N','B','Q','K','B','N','R'];
  // Enroque estando en jaque: true = permitido, siempre que el rey no pase por una casilla atacada
  // ni llegue a una atacada (regla de Polychess). false = como en el ajedrez de dos.
  const CASTLE_IN_CHECK = true;
  // Modo 2 contra 2: equipo de cada posición. Abajo y derecha contra izquierda y arriba, así
  // cada equipo tiene a uno que abre su duelo y a otro que responde (orden de turnos: equipo 1, 2, 2, 1).
  const TEAM_OF = [0, 1, 1, 0];
  // Captura del rey (regla de Polychess): no hay restricción de jaque. Se puede dejar el propio rey atacado y se
  // pierde cuando lo capturan. Quien no tiene ninguna jugada pasa el turno. false = jaque y mate clásicos.
  const KING_CAPTURE = true;
  // Reglas por partida (state.opts.rules): 'polychess' = lo de arriba (captura del rey, sin restricción de jaque,
  // enroque en jaque, pases); 'classic' = ajedrez clásico: no se puede dejar el rey en jaque, no se enroca en jaque,
  // el mate gana (en 4, elimina) y, en 2 jugadores, ahogado, triple repetición, 50 jugadas y material insuficiente son tablas.
  const classic = state => !!(state.opts && state.opts.rules === 'classic');

  const PLAYERS = [
    { name: 'Blanco',   fwd: [-1, 0] },  // abajo, avanza hacia arriba
    { name: 'Azul',     fwd: [ 0, 1] },  // izquierda, avanza hacia la derecha
    { name: 'Negro',    fwd: [ 1, 0] },  // arriba, avanza hacia abajo
    { name: 'Rojo',     fwd: [ 0,-1] },  // derecha, avanza hacia la izquierda
  ];
  const NAMES = { K:'Rey', Q:'Dama', R:'Torre', B:'Alfil', N:'Caballo', P:'Peón' };
  const nm = (state, q) => (state.names && state.names[q]) || PLAYERS[q].name;
  // Valor material para las estadísticas (el rey no suma material).
  const VALUE = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };
  const blankStats = () => [0, 1, 2, 3].map(() => ({ moves: 0, caps: 0, capValue: 0, lost: 0, lostValue: 0,
    checksGiven: 0, checksRecv: 0, promos: 0, kingsTaken: 0 }));

  const valid = (r, c) => G.valid(r, c);
  const id = (r, c) => r * G.W + c;
  const fwdOf = p => G.fwd[p];
  const perp = p => { const f = G.fwd[p]; return [Math.abs(f[1]), Math.abs(f[0])]; };
  const home = (p, i, d) => G.home(p, i, d);
  const progress = (p, r, c) => G.progress(p, r, c);
  const homeZone = (r, c) => G.homeZone(r, c);
  const rankIdx = (p, r, c) => G.rankIdx(p, r, c);


  // Ajedrez 960: alfiles en casillas de distinto color (índices de distinta paridad), rey entre las torres.
  function setup960(rand) {
    rand = rand || Math.random;
    const o = new Array(8).fill(null);
    const pick = list => list[Math.floor(rand() * list.length)];
    const free = () => o.map((x, i) => x ? -1 : i).filter(i => i >= 0);
    o[pick([0, 2, 4, 6])] = 'B';
    o[pick([1, 3, 5, 7])] = 'B';
    o[pick(free())] = 'Q';
    o[pick(free())] = 'N';
    o[pick(free())] = 'N';
    const rest = free();
    o[rest[0]] = 'R'; o[rest[1]] = 'K'; o[rest[2]] = 'R';
    return o;
  }
  const valid960 = o => Array.isArray(o) && o.length === 8 &&
    ['K', 'Q', 'R', 'R', 'B', 'B', 'N', 'N'].sort().join() === o.slice().sort().join() &&
    o.indexOf('B') % 2 !== o.lastIndexOf('B') % 2 && o.indexOf('R') < o.indexOf('K') && o.indexOf('K') < o.lastIndexOf('R');

  // Copia profunda de un estado, con el mismo resultado que JSON.parse(JSON.stringify(x)) (undefined en listas pasa a null y
  // en objetos se omite), unas 6 veces más rápida (optimización de la v9.1: cada jugada copia el estado entero).
  // Copia de un estado para la jugada siguiente (v9.1): el registro solo crece y sus entradas no se modifican nunca, así que
  // las listas se copian sin duplicar cada entrada; lo demás se copia entero. Mismo resultado que copy(), en tiempo casi fijo.
  const LOG_KEYS = { log: 1, logBy: 1, logMv: 1, fens: 1, sans: 1, ucis: 1 };
  function copyState(s) {
    const o = {};
    for (const k in s) {
      if (!Object.prototype.hasOwnProperty.call(s, k)) continue;
      const v = s[k];
      if (v === undefined || typeof v === 'function') continue;
      if (LOG_KEYS[k] === 1 && Array.isArray(v)) o[k] = v.slice(); // entradas: texto, número u objeto chico que no se modifica
      else if (k === 'reps' && v && typeof v === 'object' && !Array.isArray(v)) o[k] = Object.assign({}, v);
      else o[k] = (v === null || typeof v !== 'object') ? (typeof v === 'number' ? (isFinite(v) ? v + 0 : null) : v) : copy(v);
    }
    return o;
  }
  function copy(x) {
    if (Array.isArray(x)) {
      const n = x.length, a = new Array(n);
      for (let i = 0; i < n; i++) { const v = x[i]; a[i] = v === undefined || typeof v === 'function' ? null : (v === null || typeof v !== 'object') ? (typeof v === 'number' ? (isFinite(v) ? v + 0 : null) : v) : copy(v); }
      return a;
    }
    const o = {};
    for (const k in x) {
      if (!Object.prototype.hasOwnProperty.call(x, k)) continue;
      const v = x[k];
      if (v === undefined || typeof v === 'function') continue;
      o[k] = (v === null || typeof v !== 'object') ? (typeof v === 'number' ? (isFinite(v) ? v + 0 : null) : v) : copy(v);
    }
    return o;
  }
  // Tablero en texto, una letra por casilla (v9.1: los mensajes en línea mandan esto en vez de la lista de piezas).
  // Letra = jugador × 12 + tipo × 2 + movida; "." = vacía.
  const PACK = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuv', PTYPES = 'KQRBNP';
  const packBoard = b => b.map(x => x ? PACK[x.p * 12 + PTYPES.indexOf(x.t) * 2 + (x.m ? 1 : 0)] : '.').join('');
  function unpackBoard(str) {
    if (typeof str !== 'string') return null;
    const out = new Array(str.length);
    for (let i = 0; i < str.length; i++) { const ch = str[i]; if (ch === '.') { out[i] = null; continue; } const k = PACK.indexOf(ch); if (k < 0) return null;
      out[i] = { p: Math.floor(k / 12), t: PTYPES[Math.floor((k % 12) / 2)], m: k % 2 === 1 }; }
    return out;
  }
  // ----- Dice Chess (Jere, 31/12) -----
  // Cada uno arranca solo con el rey, hace 3 tiradas de un dado (Jere, 1/1: "que sean 3 tiradas de un dado en lugar de dos de
  // dos"; antes, 2 de 2) y con la suma compra piezas (dama 9, torre 5, alfil 3,
  // caballo 3, peón 1; sin tope por tipo; lo que sobra se pierde) que coloca en sus dos primeras filas, peones incluidos en la
  // primera. Formación = 16 casillas vistas desde el propio lado: 0-7 primera fila de a a h, 8-15 segunda. El rey va en la primera.
  // Las tiradas son a mano, con un botón (Jere: "que las tiradas sean manuales, con botón y animación"). Los dados salen al
  // empezar la compra (en línea, en el servidor), pero cada uno se muestra recién al tirarlo. Tiempos (Jere, 1/1): "10
  // segundos para tirar cada dado (roll automático si no se clickea) y luego 40 segundos para ordenar el material": cada
  // jugador tiene sus propios plazos. Si se acaba el tiempo sin ninguna pieza puesta, la formación sale al azar.
  const DICE_COST = { Q: 9, R: 5, B: 3, N: 3, P: 1 }, DICE_BUY_MS = 40000, DICE_N = 3, DICE_ROLL_MS = 10000;
  const diceRoll = rand => { const d = () => 1 + Math.floor((rand || Math.random)() * 6); return Array.from({ length: DICE_N }, d); };
  const diceSum = roll => roll.flat().reduce((a, b) => a + b, 0);
  const formCost = f => f.reduce((a, t) => a + (DICE_COST[t] || 0), 0);
  function validForm(f, budget) {
    if (!Array.isArray(f) || f.length !== 16 || !f.every(t => t === null || t === 'K' || DICE_COST[t])) return false;
    const k = f.map((t, j) => t === 'K' ? j : -1).filter(j => j >= 0);
    return k.length === 1 && k[0] < 8 && (budget === undefined || formCost(f) <= budget);
  }
  const diceForm = () => { const f = new Array(16).fill(null); f[4] = 'K'; return f; }; // de entrada, solo el rey en e1
  // Fase de compra: dados de cada lugar, formación (empieza con el rey solo) y quién ya dio el "listo".
  function diceBuy(seats, rand, now) {
    const t = now || Date.now();
    // next[q]: hasta cuándo puede tirar el próximo dado; until[q]: fin de su compra (se fija al tirar el último dado)
    const b = { seats: seats.slice(), roll: {}, shown: {}, next: {}, until: {}, form: {}, ok: {} };
    for (const q of seats) { b.roll[q] = diceRoll(rand); b.shown[q] = 0; b.next[q] = t + DICE_ROLL_MS; b.until[q] = null; b.form[q] = diceForm(); b.ok[q] = false; }
    return b;
  }
  const diceShown = (b, q) => b.roll[q].slice(0, b.shown[q] ?? DICE_N); // los dados ya tirados
  function diceStep(b, q, at) { // un dado más, tirado en el momento "at"
    b.shown[q]++;
    if (b.shown[q] < DICE_N) b.next[q] = at + DICE_ROLL_MS; else { b.next[q] = null; b.until[q] = at + DICE_BUY_MS; }
  }
  // Tirar el próximo dado de q (all: todos los que faltan).
  function diceReveal(b, q, all, now) {
    if (!b || !b.seats.includes(q) || b.ok[q] || b.shown[q] >= DICE_N) return false;
    const t = now || Date.now();
    do diceStep(b, q, t); while (all && b.shown[q] < DICE_N);
    return true;
  }
  // Los dados que no se tiraron a tiempo se tiran solos (cada uno en el momento en que vencía su plazo).
  function diceAutoRoll(b, now) {
    const t = now || Date.now();
    for (const q of b.seats) while (b.shown[q] < DICE_N && b.next[q] !== null && t >= b.next[q]) diceStep(b, q, b.next[q]);
  }
  // Formación al azar (botón "Al azar" o tiempo vencido sin piezas). v9.4 (Jere, 1/1: "Cambiemos a azar con posiciones siempre
  // defendidas"): la compra sigue siendo al azar (puede sobrar; Jere: "No asegura que se consuma todo el material"), pero cada
  // pieza queda defendida por el propio ejército: el rey va al azar en la primera fila y cada pieza, en una casilla libre que
  // ya defienda lo que está puesto. Al final se revisa todo (una pieza nueva puede cortar la defensa de otra) y lo que quede
  // sin defender se saca, hasta que no quede nada suelto.
  function diceDefended(f, j, noKing) { // ¿la casilla j de la formación (0-7 primera fila, 8-15 segunda) está defendida por las propias?
    const at = k => { const r = k < 8 ? 0 : 1, c = k % 8; return [r, c]; }, pieceAt = (r, c) => (r === 0 || r === 1) && c >= 0 && c < 8 ? f[r * 8 + c] : null;
    const [r0, c0] = at(j); // fila 0 = primera (abajo), 1 = segunda; "arriba" es +1
    for (let k = 0; k < 16; k++) {
      const t = f[k]; if (!t || k === j) continue;
      const [r, c] = at(k), dr = r0 - r, dc = c0 - c, adr = Math.abs(dr), adc = Math.abs(dc);
      if (t === 'K' && adr <= 1 && adc <= 1) { if (noKing) continue; return true; }
      if (t === 'N' && ((adr === 1 && adc === 2) || (adr === 2 && adc === 1))) return true;
      if (t === 'P' && dr === 1 && adc === 1) return true; // el peón defiende en diagonal hacia adelante
      const line = (t === 'R' || t === 'Q') && (dr === 0 || dc === 0), diag = (t === 'B' || t === 'Q') && adr === adc;
      if (line || diag) { const sr = Math.sign(dr), sc = Math.sign(dc); let rr = r + sr, cc = c + sc, free = true;
        while (rr !== r0 || cc !== c0) { if (pieceAt(rr, cc)) { free = false; break; } rr += sr; cc += sc; }
        if (free) return true; }
    }
    return false;
  }
  function diceRandom(budget, rand) {
    const r = rand || Math.random, f = new Array(16).fill(null);
    f[Math.floor(r() * 8)] = 'K';
    let left = budget, fails = 0;
    for (;;) {
      const can = Object.keys(DICE_COST).filter(t => DICE_COST[t] <= left), free = f.map((t, j) => t ? -1 : j).filter(j => j >= 0);
      if (!can.length || !free.length || fails > 12) break;
      // mejor una casilla defendida por otra pieza: el rey no puede recapturar si la pieza que captura está defendida
      const t = can[Math.floor(r() * can.length)], ok0 = free.filter(j => diceDefended(f, j)), ok1 = ok0.filter(j => diceDefended(f, j, true)), ok = ok1.length ? ok1 : ok0;
      if (!ok.length) { fails++; continue; }
      f[ok[Math.floor(r() * ok.length)]] = t; left -= DICE_COST[t];
    }
    for (let loose = true; loose;) { // lo que una pieza nueva dejó sin defensa se saca
      loose = false;
      for (let j = 0; j < 16; j++) if (f[j] && f[j] !== 'K' && !diceDefended(f, j)) { f[j] = null; loose = true; }
    }
    return f;
  }
  // Un lugar actualiza su formación (y opcionalmente da el listo). Devuelve false si no vale (y no cambia nada).
  function diceSetForm(b, q, f, ok) {
    if (!b || !b.seats.includes(q) || b.ok[q] || !validForm(f, diceSum(diceShown(b, q)))) return false;
    b.form[q] = f.slice(); if (ok) b.ok[q] = true; return true;
  }
  // Lo que ve cada dispositivo de la compra: sus dados y su formación (los del rival quedan ocultos) y si el rival ya está listo.
  // mine = lugares de ese dispositivo; si tiene los dos, arma primero uno y después el otro.
  function diceSnap(b, mine, now) {
    const own = b.seats.filter(q => mine.includes(q)), seat = own.find(q => !b.ok[q]) ?? (own.length ? own[0] : -1);
    const t = now || Date.now();
    return { seat, roll: seat >= 0 ? diceShown(b, seat) : null, form: seat >= 0 ? b.form[seat].slice() : null, ok: seat >= 0 ? b.ok[seat] : false,
             rivalOk: b.seats.filter(q => !mine.includes(q)).every(q => b.ok[q]),
             left: seat >= 0 && b.until[seat] !== null ? Math.max(0, b.until[seat] - t) : null, rollLeft: seat >= 0 && b.next[seat] !== null ? Math.max(0, b.next[seat] - t) : null };
  }
  const diceDone = (b, now) => { const t = now || Date.now(); diceAutoRoll(b, t); return b.seats.every(q => b.ok[q] || (b.until[q] !== null && t >= b.until[q])); };
  // Fin de la compra: juega con blancas quien gastó menos (Jere: "juegue con blancas quién tiene menos material"); si gastaron
  // lo mismo, al azar (por defecto). Devuelve { white, black, forms, info } con los lugares de cada color.
  function diceFinish(b, rand) {
    for (const q of b.seats) {
      b.shown[q] = DICE_N; // al terminar se muestran todos (y cuentan en la información de la partida)
      if (!b.ok[q] && b.form[q].filter(Boolean).length === 1) b.form[q] = diceRandom(diceSum(b.roll[q]), rand); // no puso nada: al azar
    }
    const [a, c] = b.seats, ca = formCost(b.form[a]), cc = formCost(b.form[c]);
    const aWhite = ca < cc || (ca === cc && (rand || Math.random)() < 0.5);
    const w = aWhite ? a : c, k = aWhite ? c : a;
    return { white: w, black: k, forms: [b.form[w].slice(), b.form[k].slice()],
             info: { rolls: [b.roll[w], b.roll[k]], pts: [diceSum(b.roll[w]), diceSum(b.roll[k])], spent: [formCost(b.form[w]), formCost(b.form[k])] } };
  }
  // Formación automática (Stockfish o quien no armó nada): compra de mayor a menor con un reparto razonable y llena la
  // segunda fila de peones con lo que sobra. Rey en e1.
  function diceAuto(budget, rand) {
    const f = diceForm(), back = [3, 5, 2, 6, 1, 7, 0], front = [12, 11, 13, 10, 14, 9, 15, 8];
    let left = budget, want = [];
    if (left >= 14) { want.push('Q'); left -= 9; }
    while (left >= 8 && want.filter(t => t === 'R').length < 2) { want.push('R'); left -= 5; }
    const minors = ['N', 'B']; let mi = (rand || Math.random)() < .5 ? 0 : 1;
    while (left >= 4 && want.filter(t => t === 'N' || t === 'B').length < 4) { want.push(minors[mi]); mi ^= 1; left -= 3; }
    want.sort((x, y) => DICE_COST[y] - DICE_COST[x]);
    want.slice(0, back.length).forEach((t, i) => { f[back[i]] = t; });
    for (const j of front) { if (left < 1) break; f[j] = 'P'; left -= 1; }
    return f;
  }

  // opts: { variant: 'ffa' | 'teams', teamRule: 'normal' | 'subita', c960: null | 'same' | 'mixed', setup: [4 órdenes] }
  function newGame(names, opts) {
    opts = opts || {};
    use(LAYOUTS[opts.layout] ? opts.layout : 'cross');
    if (G.circ) { opts = { ...opts, variant: 'ffa', fog: false, rules: 'polychess' }; } // formatos raros: siempre Polychess (Jere)
    if (G.shared) { opts = { ...opts, variant: 'teams', fog: false, rules: 'polychess', c960: null, setup: null }; } // Dobles: solo Polychess (Jere), sin 960 ni niebla
    const board = new Array(G.size).fill(null);
    // Dice Chess (Jere, 31/12): 1 contra 1 en 8×8; cada uno arma su ejército en una fase de compra (ver diceFinish)
    const dice = G.layout === 'duo' && opts.dice && Array.isArray(opts.dice.forms) && opts.dice.forms.length === 2 && opts.dice.forms.every(f => validForm(f)) ? opts.dice : null;
    if (dice) opts = { ...opts, c960: null, setup: null, variant: 'ffa', fog: false };
    const c960 = opts.c960 === 'same' || opts.c960 === 'mixed' ? opts.c960 : null;
    let setup;
    if (Array.isArray(opts.setup) && opts.setup.length === 4 && opts.setup.every(valid960)) setup = opts.setup.map(o => o.slice());
    else if (c960 === 'same') { const o = setup960(opts.rand); setup = [o, o, o, o].map(x => x.slice()); }
    else if (c960 === 'mixed') setup = [0, 1, 2, 3].map(() => setup960(opts.rand));
    else setup = [0, 1, 2, 3].map(() => ORDER.slice());
    if (dice) { // blancas = forms[0] tal cual la armó; negras = forms[1] girada media vuelta (así la ve igual desde su lado)
      dice.forms.forEach((f, k) => f.forEach((t, j) => { if (!t) return; const rk = j < 8 ? 0 : 1, fl = j % 8;
        board[k === 0 ? (7 - rk) * 8 + fl : rk * 8 + (7 - fl)] = { p: k === 0 ? 0 : 2, t, m: false }; }));
    }
    for (const p of (dice ? [] : G.players)) {
      if (G.shared) { // Dobles: un ejército por pareja; el segundo rey (del compañero) va en la casilla de la dama
        if (p > 1) continue;
        for (let i = 0; i < 8; i++) {
          const [r, c] = home(p, i, 0), [pr, pc] = home(p, i, 1);
          board[id(r, c)] = i === 3 ? { p: p + 2, t: 'K', m: false } : { p, t: ORDER[i], m: false };
          board[id(pr, pc)] = { p, t: 'P', m: false };
        }
        continue;
      }
      for (let i = 0; i < 8; i++) {
        const [r, c] = home(p, i, 0);
        board[id(r, c)] = { p, t: setup[p][i], m: false };
        const [pr, pc] = home(p, i, 1);
        board[id(pr, pc)] = { p, t: 'P', m: false };
      }
      if (G.sidePawns) for (const [r, c] of G.sidePawns(p)) board[id(r, c)] = { p, t: 'P', m: false };
    }
    const st = { layout: G.layout, players: G.players.slice(), board, turn: 0, alive: [0, 1, 2, 3].map(q => G.players.includes(q)), out: [null, null, null, null],
             ep: [null, null, null, null], last: null, winner: null, log: [], moveNo: 0,
             names: (names || PLAYERS.map(x => x.name)).slice(), stats: blankStats(), elimOrder: [],
             variant: opts.variant === 'teams' ? 'teams' : 'ffa', halfmove: 0, reps: null,
             teams: G.shared ? [0, 1, 0, 1] : opts.variant === 'teams' ? TEAM_OF.slice() : null,
             shared: G.shared ? true : undefined, lastOf: G.shared ? [null, null] : undefined,
             // 2 contra 2 (v8.8, Jere 29/12): "normal" (se juega hasta que caigan los dos de un equipo) o "subita" (muerte
             // súbita: termina con el primer rey). Los pedidos con los nombres viejos se traducen: Bughouse → súbita, Refuerzo → normal.
             teamRule: opts.variant === 'teams' ? (opts.teamRule === 'subita' || opts.teamRule === 'bughouse' ? 'subita' : 'normal') : null,
             over: false, winTeam: null,
             opts: { fog: opts.variant === 'teams' && !!opts.fog,
                     showCheck: opts.rules === 'classic' || (opts.showCheck !== false && !(opts.variant === 'teams' && opts.fog)), allowPass: !!opts.allowPass,
                     passLimit: Number.isInteger(opts.passLimit) && opts.passLimit >= 0 ? opts.passLimit : 3, c960,
                     rules: opts.rules === 'classic' ? 'classic' : 'polychess' },
             setup,
             passesUsed: [0, 0, 0, 0], passStreak: 0, acted: [false, false, false, false] };
    if (st.opts.rules === 'classic') st.opts.allowPass = false; // los pases son una regla de Polychess
    if (dice) { st.opts.dice = true; st.setup = null; st.dmoved = [false, false, false, false];
      if (dice.info) { st.dice = JSON.parse(JSON.stringify(dice.info));
        addLog(st, `Dice Chess: ${nm(st, 0)} gastó ${st.dice.spent[0]} de ${st.dice.pts[0]} puntos y ${nm(st, 2)}, ${st.dice.spent[1]} de ${st.dice.pts[1]}. Juega con blancas quien gastó menos (si gastaron lo mismo, se sortea).`); } }
    if (G.shared && st.names.every((n, q) => n === st.names[q % 2])) st.names = st.names.map((n, q) => `${n} ${q < 2 ? 1 : 2}`); // "Blanco 1", "Negro 1"…
    const ck = opts.clock; // reloj (v8.7): base e incremento en ms; left = lo que le queda a cada uno; moved = ya hizo su primera jugada
    if (ck && ck.base >= 1000) st.clock = { base: Math.round(ck.base), inc: Math.max(0, Math.round(ck.inc || 0)), left: [0, 1, 2, 3].map(() => Math.round(ck.base)), moved: [false, false, false, false] };
    if (st.layout === 'tri' || st.layout === 'circ3') st.turn = st.players[Math.floor((opts.rand || Math.random)() * 3) % 3]; // de 3: empieza uno al azar (Jere)
    st.reps = { [positionKey(st)]: 1 }; // la posición inicial cuenta para la triple repetición (todos los modos)
    if (analyzable(st)) { st.fens = [toFen(st)]; st.ucis = []; st.sans = []; }
    return st;
  }

  const KN = [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
  const KG = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  const ORTH = [[1,0],[-1,0],[0,1],[0,-1]];
  const DIAG = [[1,1],[1,-1],[-1,1],[-1,-1]];

  // ----- Hexágono de 3: pasos por la geometría del tablero -----
  // Un paso ortogonal (di hacia el centro, df a lo ancho) desde (r,c). Devuelve [r, c, cruzó] o null fuera del tablero.
  function triStep(r, c, di, df) {
    const p = Math.floor(r / 4), i = r % 4;
    if (!di) { const f = c + df; return f >= 0 && f < 8 ? [r, f, false] : null; }
    const i2 = i + di;
    if (i2 < 0) return null;
    if (i2 <= 3) return [4 * p + i2, c, false];
    const q = c < 4 ? (p + 1) % 3 : (p + 2) % 3; // al cruzar, entra a la zona del vecino por su fila 3
    return [4 * q + 3, 7 - c, true];
  }
  // Siguiente casilla en la dirección (di, df), con la dirección expresada en la zona de llegada.
  // Una diagonal son dos pasos rectos en cualquier orden; solo en el centro (6 casillas alrededor de un punto) los dos
  // órdenes llevan a casillas distintas, y la diagonal sigue por las dos (ambas del mismo color).
  function triNext(r, c, di, df) {
    const one = (a, b) => { const s1 = triStep(r, c, a, b); return s1 ? [[s1[0], s1[1], s1[2] ? -di : di, s1[2] ? -df : df]] : []; };
    if (!di || !df) return one(di, df);
    const out = [];
    const a1 = triStep(r, c, di, 0);
    if (a1) { const ndi = a1[2] ? -di : di, ndf = a1[2] ? -df : df, a2 = triStep(a1[0], a1[1], 0, ndf); if (a2) out.push([a2[0], a2[1], ndi, ndf]); }
    const b1 = triStep(r, c, 0, df);
    if (b1) { const b2 = triStep(b1[0], b1[1], di, 0); if (b2) out.push([b2[0], b2[1], b2[2] ? -di : di, b2[2] ? -df : df]); }
    return out.length === 2 && out[0][0] === out[1][0] && out[0][1] === out[1][1] ? [out[0]] : out;
  }
  // Casilla central del hexágono: las 6 que tocan el punto del medio (fila 3, columnas 3 y 4 de cada zona).
  function triRing(r, c) { return r % 4 === 3 && (c === 3 || c === 4); }
  // ----- Tablero circular -----
  // Destinos de una pieza: los anillos van de la pared (0) a la isla (7) y las columnas dan la vuelta (c módulo S).
  // Torre: por su columna hasta la pared o la isla, y por su anillo dando la vuelta completa. Alfil: en espiral
  // (un anillo y una columna por paso). Caballo y rey como siempre, dando la vuelta. Peón: hacia la isla.
  function circTargets(board, r, c, pc, attack) {
    const S = G.W, out = [], seen = new Set(), wrap = x => ((x % S) + S) % S;
    const push = (rr, cc, extra) => { const k = rr * S + cc; if (k === r * S + c || seen.has(k)) return; seen.add(k); out.push(Object.assign({ tr: rr, tc: cc }, extra || {})); };
    const ray = (dr, dc) => { let rr = r, cc = c; for (let k = 0; k < S; k++) { rr += dr; cc = wrap(cc + dc); if (rr < 0 || rr > 7 || (rr === r && cc === c)) return; push(rr, cc); if (board[rr * S + cc]) return; } };
    if ('RQ'.includes(pc.t)) for (const [dr, dc] of ORTH) ray(dr, dc);
    if ('BQ'.includes(pc.t)) for (const [dr, dc] of DIAG) ray(dr, dc);
    if (pc.t === 'K') for (const [dr, dc] of KG) { const rr = r + dr; if (rr >= 0 && rr <= 7) push(rr, wrap(c + dc)); }
    if (pc.t === 'N') for (const [dr, dc] of KN) { const rr = r + dr; if (rr >= 0 && rr <= 7) push(rr, wrap(c + dc)); }
    if (pc.t === 'P' && r < 7) {
      for (const s of [1, -1]) push(r + 1, wrap(c + s), { diag: true });
      if (!attack) {
        push(r + 1, c, { fwd: true });
        if (!pc.m && r === 1) push(r + 2, c, { fwd: true, dbl: true, mid: [r + 1, c] });
      }
    }
    return out;
  }
  // Dibujo: vértices de la casilla (r, c) del tablero circular, con el centro en (0,0), y hacia abajo y el grosor de un
  // anillo como unidad. La columna 0 empieza abajo y las columnas siguen en sentido horario.
  function circShape(layout, r, c, n) {
    const g = LAYOUTS[layout], S = g.S, ro = g.R0 + 8 - r, ri = ro - 1, pts = [];
    n = n || 6;
    const at = (rho, k) => { const th = 2 * Math.PI * k / S; return [-rho * Math.sin(th), rho * Math.cos(th)]; };
    for (let j = 0; j <= n; j++) pts.push(at(ro, c + j / n));
    for (let j = n; j >= 0; j--) pts.push(at(ri, c + j / n));
    return pts;
  }
  // Destinos de una pieza en el hexágono. attack = true: casillas que ataca (el peón solo en diagonal hacia adelante).
  // Cada destino: { tr, tc, dbl?, ep? } (sin filtrar por ocupación salvo en las líneas, que se cortan en la primera pieza).
  function triTargets(board, r, c, pc, attack) {
    const out = [], seen = new Set();
    const push = (rr, cc, extra) => { const k = rr * 8 + cc; if (k === r * 8 + c || seen.has(k)) return; seen.add(k); out.push(Object.assign({ tr: rr, tc: cc }, extra || {})); };
    const O4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], D4 = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    if ('RBQ'.includes(pc.t)) {
      const dirs = pc.t === 'R' ? O4 : pc.t === 'B' ? D4 : O4.concat(D4);
      for (const [di, df] of dirs) {
        const straight = !di || !df;
        let front = [[r, c, di, df, triRing(r, c) ? 1 : 0]];
        const visited = new Set();
        while (front.length) {
          const nf = [];
          for (const [cr, cc, a, b, run] of front) for (const [nr, nc, na, nb] of triNext(cr, cc, a, b)) {
            const k = nr * 8 + nc, run2 = triRing(nr, nc) ? (run ? run + 1 : 1) : 0, key = k + ':' + na + ',' + nb + ':' + run2;
            if (visited.has(key)) continue; visited.add(key);
            push(nr, nc);
            if (board[k]) continue;
            nf.push([nr, nc, na, nb, run2]);
            // Línea recta por el centro (Jere, 28/12): al pasar de una casilla central a otra por una cara completa,
            // la línea puede seguir también por la otra cara central, hasta recorrer 3 casillas centrales (media vuelta).
            if (straight && run2 === 2) {
              const ff = nc === 3 ? 1 : -1, viaMiddle = !na && nb === -ff;
              nf.push(viaMiddle ? [nr, nc, 1, 0, run2] : [nr, nc, 0, ff, run2]);
            }
          }
          front = nf;
        }
      }
    }
    if (pc.t === 'K') for (const [di, df] of O4.concat(D4)) for (const [nr, nc] of triNext(r, c, di, df)) push(nr, nc);
    if (pc.t === 'N') { // dos pasos rectos y uno de costado, en cualquier orden
      for (const [di, df] of O4) for (const s of [1, -1]) {
        const ei = df ? s : 0, ef = di ? s : 0; // perpendicular a (di, df)
        const walk = seq => { let cur = [r, c], d = [[di, df], [ei, ef]]; for (const w of seq) { const st = triStep(cur[0], cur[1], d[w][0], d[w][1]); if (!st) return null; if (st[2]) d = d.map(v => [-v[0], -v[1]]); cur = [st[0], st[1]]; } return cur; };
        for (const seq of [[0, 0, 1], [1, 0, 0], [0, 1, 0]]) { const t = walk(seq); if (t) push(t[0], t[1]); }
      }
    }
    if (pc.t === 'P') {
      const fw = Math.floor(r / 4) === pc.p ? 1 : -1; // en su zona avanza hacia el centro; en la del rival, hacia el fondo
      for (const s of [1, -1]) for (const [nr, nc] of triNext(r, c, fw, s)) push(nr, nc, { diag: true });
      if (!attack) {
        const st = triStep(r, c, fw, 0);
        if (st) {
          push(st[0], st[1], { fwd: true });
          if (!pc.m && Math.floor(r / 4) === pc.p && r % 4 === 1) { const s2 = triStep(st[0], st[1], 1, 0); if (s2) push(s2[0], s2[1], { fwd: true, dbl: true, mid: [st[0], st[1]] }); }
        }
      }
    }
    return out;
  }

  // Dibujo: los 4 vértices de la casilla (r,c) del hexágono, con el centro en (0,0), lado del hexágono 8 e y hacia abajo.
  // Cada cuadrilátero de 4×4 se reparte en partes iguales (interpolación bilineal entre sus cuatro esquinas).
  function triShape(r, c) {
    const p = Math.floor(r / 4), i = r % 4, h = 4 * Math.sqrt(3);
    const BL = [-4, h], BR = [4, h], Mb = [0, h], Mll = [-6, h / 2], Mlr = [6, h / 2], O = [0, 0];
    const [A, B, C, D] = c < 4 ? [BL, Mb, O, Mll] : [Mb, BR, Mlr, O];
    const bil = (u, v) => [0, 1].map(k => A[k] * (1 - u) * (1 - v) + B[k] * u * (1 - v) + C[k] * u * v + D[k] * (1 - u) * v);
    const u0 = (c % 4) / 4, u1 = u0 + .25, v0 = i / 4, v1 = v0 + .25;
    const a = p * 2 * Math.PI / 3, cs = Math.cos(a), sn = Math.sin(a); // cada jugador, 120° más en sentido horario
    return [bil(u0, v0), bil(u1, v0), bil(u1, v1), bil(u0, v1)].map(([x, y]) => [x * cs - y * sn, x * sn + y * cs]);
  }

  // ¿El jugador q ataca la casilla (r,c) en este tablero?
  function attackedBy(board, r, c, q) {
    if (G.layout === 'tri' || G.circ) {
      const T = G.circ ? circTargets : triTargets;
      for (let k = 0; k < G.size; k++) { const x = board[k]; if (x && x.p === q && T(board, Math.floor(k / G.W), k % G.W, x, true).some(t => t.tr === r && t.tc === c)) return true; }
      return false;
    }
    for (const [dr, dc] of KN) {
      const rr = r + dr, cc = c + dc;
      if (valid(rr, cc)) { const x = board[id(rr, cc)]; if (x && x.p === q && x.t === 'N') return true; }
    }
    for (const [dr, dc] of KG) {
      const rr = r + dr, cc = c + dc;
      if (valid(rr, cc)) { const x = board[id(rr, cc)]; if (x && x.p === q && x.t === 'K') return true; }
    }
    for (const [dirs, types] of [[ORTH, 'RQ'], [DIAG, 'BQ']]) {
      for (const [dr, dc] of dirs) {
        let rr = r + dr, cc = c + dc;
        while (valid(rr, cc)) {
          const x = board[id(rr, cc)];
          if (x) { if (x.p === q && types.includes(x.t)) return true; break; }
          rr += dr; cc += dc;
        }
      }
    }
    const f = fwdOf(q), pp = perp(q);
    for (const s of [1, -1]) {
      const rr = r - f[0] - s * pp[0], cc = c - f[1] - s * pp[1];
      if (valid(rr, cc)) { const x = board[id(rr, cc)]; if (x && x.p === q && x.t === 'P') return true; }
    }
    return false;
  }
  // ¿Algún rival vivo de "defender" ataca (r,c)? Las piezas grises (eliminadas) no atacan.
  // teams (opcional): en el modo 2 contra 2, el compañero no ataca.
  function isAttacked(board, alive, r, c, defender, teams) {
    for (let q = 0; q < 4; q++) {
      if (q === defender || !alive[q] || (teams && teams[q] === teams[defender])) continue;
      if (attackedBy(board, r, c, q)) return true;
    }
    return false;
  }
  function kingPos(board, p) {
    for (let i = 0; i < G.size; i++) { const x = board[i]; if (x && x.p === p && x.t === 'K') return [Math.floor(i / G.W), i % G.W]; }
    return null;
  }
  function inCheck(state, p) {
    const k = kingPos(state.board, p);
    return !!k && isAttacked(state.board, state.alive, k[0], k[1], p, state.teams);
  }

  // Jugadas sin verificar el jaque propio.
  function pseudoMoves(state, r, c) {
    const board = state.board, pc = board[id(r, c)];
    if (!pc) return [];
    const p = pc.p, out = [];
    const foe = x => x.p !== p && !(state.teams && state.teams[x.p] === state.teams[p]); // al compañero no se lo captura
    const canLand = (rr, cc) => valid(rr, cc) && (!board[id(rr, cc)] || foe(board[id(rr, cc)]));
    const add = (rr, cc, extra) => out.push(Object.assign({ fr: r, fc: c, tr: rr, tc: cc, cap: !!board[id(rr, cc)] }, extra || {}));

    if (G.layout === 'tri' || G.circ) {
      const promo = (rr, cc) => progress(p, rr, cc) >= 7;
      for (const t of (G.circ ? circTargets : triTargets)(board, r, c, pc, false)) {
        const x = board[id(t.tr, t.tc)];
        if (pc.t !== 'P') { if (!x || foe(x)) add(t.tr, t.tc); continue; }
        if (t.fwd) { if (!x && (!t.dbl || !board[id(t.mid[0], t.mid[1])])) add(t.tr, t.tc, { promo: promo(t.tr, t.tc), dbl: !!t.dbl }); continue; }
        if (x) { if (foe(x)) add(t.tr, t.tc, { promo: promo(t.tr, t.tc) }); continue; }
        for (let q = 0; q < 4; q++) { // captura al paso
          const e = state.ep[q];
          if (q === p || !e || e.r !== t.tr || e.c !== t.tc) continue;
          const victim = board[id(e.pr, e.pc)];
          if (victim && victim.p === q && victim.t === 'P') add(t.tr, t.tc, { ep: { r: e.pr, c: e.pc }, cap: true, promo: promo(t.tr, t.tc) });
        }
      }
      return out;
    }
    if (pc.t === 'N' || pc.t === 'K') {
      for (const [dr, dc] of (pc.t === 'N' ? KN : KG)) if (canLand(r + dr, c + dc)) add(r + dr, c + dc);
    }
    if ('RBQ'.includes(pc.t)) {
      const dirs = pc.t === 'R' ? ORTH : pc.t === 'B' ? DIAG : ORTH.concat(DIAG);
      for (const [dr, dc] of dirs) {
        let rr = r + dr, cc = c + dc;
        while (valid(rr, cc)) {
          const x = board[id(rr, cc)];
          if (!x) add(rr, cc);
          else { if (foe(x)) add(rr, cc); break; }
          rr += dr; cc += dc;
        }
      }
    }
    if (pc.t === 'P') {
      const f = fwdOf(p), pp = perp(p);
      const promo = (rr, cc) => progress(p, rr, cc) >= G.H - 1; // fondo de enfrente (PROMO_PROGRESS = 13 en 14 filas)
      const r1 = r + f[0], c1 = c + f[1];
      if (valid(r1, c1) && !board[id(r1, c1)]) {
        add(r1, c1, { promo: promo(r1, c1) });
        const r2 = r1 + f[0], c2 = c1 + f[1];
        if (!pc.m && valid(r2, c2) && !board[id(r2, c2)]) add(r2, c2, { dbl: true, promo: promo(r2, c2) });
      }
      for (const s of [1, -1]) {
        const rr = r1 + s * pp[0], cc = c1 + s * pp[1];
        if (!valid(rr, cc)) continue;
        const x = board[id(rr, cc)];
        if (x && foe(x)) add(rr, cc, { promo: promo(rr, cc) });
        else if (!x) {
          for (let q = 0; q < 4; q++) {
            const e = state.ep[q];
            if (q === p || !e || e.r !== rr || e.c !== cc || (state.teams && state.teams[q] === state.teams[p])) continue;
            const victim = board[id(e.pr, e.pc)];
            if (victim && victim.p === q && victim.t === 'P') {
              add(rr, cc, { ep: { r: e.pr, c: e.pc }, cap: true, promo: promo(rr, cc) });
            }
          }
        }
      }
    }
    return out;
  }

  // Tablero resultante de una jugada (copia superficial; no modifica el original).
  function simulate(board, mv) {
    const b = board.slice();
    if (mv.castle) { // rey y torre salen y entran a la vez (en 960 pueden cruzarse o quedarse)
      const k = b[id(mv.fr, mv.fc)], rook = b[id(mv.castle.fr, mv.castle.fc)];
      const kt = mv.kto || [mv.tr, mv.tc];
      b[id(mv.fr, mv.fc)] = null; b[id(mv.castle.fr, mv.castle.fc)] = null;
      b[id(kt[0], kt[1])] = k; b[id(mv.castle.tr, mv.castle.tc)] = rook;
      return b;
    }
    b[id(mv.tr, mv.tc)] = b[id(mv.fr, mv.fc)];
    b[id(mv.fr, mv.fc)] = null;
    if (mv.ep) b[id(mv.ep.r, mv.ep.c)] = null;
    return b;
  }

  function legalMoves(state, r, c) {
    const pc = state.board[id(r, c)];
    if (!pc || !state.alive[pc.p]) return [];
    const p = pc.p;
    let moves = pseudoMoves(state, r, c);

    // Enroque (regla general de Chess960, que en la posición clásica coincide con la de siempre): rey y torre sin
    // mover; hacia el lado de índice alto el rey termina en el índice 6 y la torre en el 5, hacia el bajo en 2 y 3.
    // Todas las casillas que recorren deben estar libres (salvo ellos dos) y el rey no puede pasar ni llegar a una
    // casilla atacada. Con CASTLE_IN_CHECK se puede enrocar estando en jaque. En la posición clásica se marca la
    // casilla de llegada del rey; en 960 se enroca tocando la propia torre.
    if (pc.t === 'K' && !pc.m && !(state.opts && state.opts.dice) && progress(p, r, c) === 0 && ((CASTLE_IN_CHECK && !classic(state)) || !isAttacked(state.board, state.alive, r, c, p, state.teams))) {
      const ki = rankIdx(p, r, c), is960 = !!(state.opts && state.opts.c960);
      for (let ri = 0; ri < 8; ri++) {
        if (ri === ki) continue;
        const [rr, rc] = home(p, ri, 0), x = state.board[id(rr, rc)];
        if (!x || x.t !== 'R' || x.m || !(x.p === p || (state.shared && state.teams[x.p] === state.teams[p]))) continue;
        // Dobles (Jere, 29/12: "Ambos reyes pueden moverse libremente, pero no atravesarse"): cualquiera de los dos reyes enroca
        // hacia cualquier lado con la regla de siempre (el rey va dos casillas hacia la torre y la torre a la casilla que cruzó).
        // Todo el camino entre rey y torre tiene que estar libre, así que ningún enroque atraviesa al otro rey.
        const sg = Math.sign(ri - ki);
        const kd = state.shared ? ki + 2 * sg : ri > ki ? 6 : 2, rd = state.shared ? ki + sg : ri > ki ? 5 : 3;
        if (kd < 0 || kd > 7) continue;
        const lo = Math.min(ki, ri, kd, rd), hi = Math.max(ki, ri, kd, rd);
        let ok = true;
        for (let j = lo; j <= hi && ok; j++) if (j !== ki && j !== ri && state.board[id(...home(p, j, 0))]) ok = false;
        if (!ok) continue;
        const b2 = state.board.slice(); b2[id(r, c)] = null; b2[id(rr, rc)] = null;
        const path = [];
        if (kd === ki) path.push(ki);
        else for (let j = ki + Math.sign(kd - ki); ; j += Math.sign(kd - ki)) { path.push(j); if (j === kd) break; }
        if (path.some(j => { const [a, b] = home(p, j, 0); return isAttacked(b2, state.alive, a, b, p, state.teams); })) continue;
        const kto = home(p, kd, 0), rto = home(p, rd, 0);
        const target = is960 ? [rr, rc] : kto;
        moves.push({ fr: r, fc: c, tr: target[0], tc: target[1], cap: false, kto,
                     castle: { fr: rr, fc: rc, tr: rto[0], tc: rto[1] } });
      }
    }
    if (!(KING_CAPTURE && !classic(state))) moves = moves.filter(mv => {
      const b = simulate(state.board, mv);
      const k = kingPos(b, p);
      return k && !isAttacked(b, state.alive, k[0], k[1], p, state.teams);
    });
    // Dice Chess (Jere, 31/12): en la primera jugada de cada uno no se puede capturar ni dar jaque al rey (con formaciones
    // ocultas, al despejarse la niebla un rey puede quedar a tiro). Un jaque que ya venía de la formación no cuenta como dado.
    if (state.opts && state.opts.dice && state.dmoved && !state.dmoved[p]) {
      const rivals = state.players.filter(q => q !== p && state.alive[q]).map(q => [q, kingPos(state.board, q)]).filter(([, k]) => k);
      const before = rivals.map(([q, k]) => isAttacked(state.board, state.alive, k[0], k[1], q, state.teams));
      moves = moves.filter(mv => {
        const x = state.board[id(mv.tr, mv.tc)];
        if (x && x.t === 'K' && x.p !== p) return false;
        const b = simulate(state.board, mv);
        return rivals.every(([q, k], i) => before[i] || !isAttacked(b, state.alive, k[0], k[1], q, state.teams));
      });
    }
    return moves;
  }

  function allLegal(state, p) {
    const res = [];
    for (let i = 0; i < G.size; i++) {
      const x = state.board[i];
      if (x && (x.p === p || canMove(state, x, p))) res.push(...legalMoves(state, Math.floor(i / G.W), i % G.W));
    }
    return res;
  }
  const hasLegal = (state, p) => {
    for (let i = 0; i < G.size; i++) {
      const x = state.board[i];
      if (x && (x.p === p || canMove(state, x, p)) && legalMoves(state, Math.floor(i / G.W), i % G.W).length) return true;
    }
    return false;
  };

  // Registro de jugadas. by = jugador que la hizo (-1 = público); sirve para la niebla de guerra.
  // mv = { p, s } cuando la entrada es una jugada (para la lista compacta "1. e4 e5"); el resto son avisos.
  function addLog(state, text, by, mv) {
    state.log.push(text);
    (state.logBy = state.logBy || []).length = state.log.length - 1;
    state.logBy.push(by === undefined ? -1 : by);
    (state.logMv = state.logMv || []).length = state.log.length - 1;
    state.logMv.push(mv || null);
  }

  function eliminate(state, q, reason) {
    if (!state.alive[q]) return;
    state.alive[q] = false;
    state.out[q] = reason;
    state.ep[q] = null;
    (state.elimOrder = state.elimOrder || []).push(q);
    // de a 2 no hay "eliminados": quien se rinde o pierde el rey pierde la partida (el registro ya lo dice)
    if ((state.players || [0, 1, 2, 3]).length > 2) addLog(state, `${nm(state, q)} queda eliminado (${reason}).`);
    else if (reason !== 'abandono') addLog(state, `${nm(state, q)} pierde (${reason}).`);
  }

  // ----- Modo 2 contra 2 -----
  const teamOf = (state, q) => state && state.teams ? state.teams[q] : TEAM_OF[q];
  const partner = (q, state) => [0, 1, 2, 3].find(x => x !== q && teamOf(state, x) === teamOf(state, q));
  // ¿Puede q mover la pieza x? La propia siempre; en Dobles, también las del compañero menos su rey.
  const canMove = (state, x, q) => !!x && state.alive[x.p] && (x.p === q || (!!state.shared && x.t !== 'K' && state.teams[x.p] === state.teams[q]));
  const isOver = state => state.winner !== null || !!state.over;
  // Reglas de equipo (v8.8): quien pierde el rey (o se rinde, o se queda sin tiempo) queda eliminado y sus piezas quedan
  // grises, inmóviles y capturables por el otro equipo, como en todos contra todos. Normal: gana el equipo que deja sin
  // jugadores al otro. Muerte súbita: gana el equipo que hace caer el primer rey.
  function teamOut(state, q, how) {
    if (!state.alive[q]) return;
    eliminate(state, q, how);
    const other = 1 - teamOf(state, q), m = partner(q, state);
    if (state.teamRule === 'subita' || !state.alive[m]) {
      state.over = true; state.winTeam = other;
      const tm = [0, 1, 2, 3].filter(x => teamOf(state, x) === other);
      addLog(state, `Gana el equipo de ${nm(state, tm[0])} y ${nm(state, tm[1])}.`);
    } else if (state.shared) { // Dobles: las piezas compartidas quedan en manos del compañero, que juega todos los turnos del equipo
      for (const x of state.board) if (x && x.p === q && x.t !== 'K') x.p = m;
      if (state.ep[q]) { state.ep[m] = state.ep[q]; state.ep[q] = null; }
      addLog(state, `${nm(state, m)} sigue con las piezas del equipo.`);
    }
  }

  function advanceTurn(state) {
    for (let guard = 0; guard < 12; guard++) {
      if (isOver(state)) return;
      const aliveList = [0, 1, 2, 3].filter(q => state.alive[q]);
      if (!state.teams && aliveList.length <= 1) { state.winner = aliveList.length ? aliveList[0] : null; return; }
      let n = state.turn;
      if (state.shared) { // Dobles: los equipos se alternan y, dentro de cada uno, se alternan los dos (o juega todo el que queda)
        const T = state.teams[n], O = 1 - T, mem = [0, 1, 2, 3].filter(q => state.teams[q] === O && state.alive[q]);
        state.lastOf = state.lastOf || [null, null];
        state.lastOf[T] = n;
        n = mem.length === 1 ? mem[0] : mem.find(q => q !== state.lastOf[O]);
        state.turn = n;
        // al paso: solo en la jugada siguiente del otro equipo, como en el ajedrez de siempre
        for (let q = 0; q < 4; q++) if (state.teams[q] === O) state.ep[q] = null;
      } else {
        do { n = (n + 1) % 4; } while (!state.alive[n]);
        state.turn = n;
      }
      if (EP_WINDOW === 'round') state.ep[n] = null; // vuelve a mover: su peón ya no se puede tomar al paso
      if (hasLegal(state, n)) return;
      if (KING_CAPTURE && !classic(state)) {
        // Sin jugadas posibles: pasa el turno. Si nadie puede mover, la partida termina.
        addLog(state, `${nm(state, n)} no tiene jugadas y pasa.`, -1);
        state.passStreak = (state.passStreak || 0) + 1;
        if (state.passStreak >= Math.min(STALL_PASSES, aliveList.length)) { endStall(state); return; }
        continue;
      }
      if (!state.teams && aliveList.length === 2 && !inCheck(state, n)) { drawGame(state, 'ahogado'); return; }
      if (state.teams && !inCheck(state, n)) { // ahogado en 2 contra 2: pasa el turno (dos pases seguidos = empate)
        addLog(state, `${nm(state, n)} no tiene jugadas y pasa.`, -1);
        state.passStreak = (state.passStreak || 0) + 1;
        if (state.passStreak >= Math.min(STALL_PASSES, aliveList.length)) { endStall(state); return; }
        continue;
      }
      if (state.teams) teamOut(state, n, 'jaque mate');
      else eliminate(state, n, inCheck(state, n) ? 'jaque mate' : 'ahogado');
    }
  }

  // Pases seguidos (de dos jugadores consecutivos) que terminan la partida en empate.
  // En 2 contra 2 es empate para los dos equipos.
  const STALL_PASSES = 2;
  function endStall(state) {
    addLog(state, 'Dos pases seguidos: la partida termina.', -1);
    state.over = true; if (state.teams) state.winTeam = null; addLog(state, 'Empate.', -1);
  }
  const passLeft = (state, p) => {
    const o = state.opts || {};
    if (!o.allowPass) return 0;
    return o.passLimit === 0 ? Infinity : Math.max(0, o.passLimit - ((state.passesUsed || [])[p] || 0));
  };
  // Nunca dos pases seguidos del mismo jugador: después de pasar, en su próximo turno tiene que mover.
  const canPass = (state, p) => !isOver(state) && !classic(state) && state.turn === p && state.alive[p] &&
    passLeft(state, p) > 0 &&
    !(state.justPassed && state.justPassed[p]);
  // Pasar el turno a propósito (si quien creó la partida lo permite).
  function passTurn(prev) {
    const p = prev.turn;
    if (!canPass(prev, p)) return null;
    const state = copyState(prev);
    state.passesUsed = state.passesUsed || [0, 0, 0, 0];
    state.passesUsed[p]++;
    state.drawOffer = null;
    state.justPassed = state.justPassed || [false, false, false, false];
    state.justPassed[p] = true;
    if (state.acted) state.acted[p] = true;
    addLog(state, `${nm(state, p)} pasa el turno.`, -1);
    state.passStreak = (state.passStreak || 0) + 1;
    state.halfmove = (state.halfmove || 0) + 1; // un pase cuenta como turno sin captura ni peón
    const aliveCount = [0, 1, 2, 3].filter(q => state.alive[q]).length;
    if (state.passStreak >= Math.min(STALL_PASSES, aliveCount)) { endStall(state); return state; }
    advanceTurn(state);
    drawRules(state);
    return state;
  }

  // ----- Niebla de guerra (2 contra 2 en línea) -----
  // Un equipo ve sus piezas y las casillas a las que esas piezas pueden moverse o atacar.
  function visibleSquares(state, team) {
    const vis = new Array(G.size).fill(0);
    for (let i = 0; i < G.size; i++) {
      const x = state.board[i];
      if (!x || !state.alive[x.p] || teamOf(state, x.p) !== team) continue;
      const r = Math.floor(i / G.W), c = i % G.W;
      vis[i] = 1;
      for (const m of pseudoMoves(state, r, c)) vis[id(m.tr, m.tc)] = 1;
      if (x.t === 'P') {
        const f = fwdOf(x.p), pp = perp(x.p);
        for (const s of [1, -1]) { const rr = r + f[0] + s * pp[0], cc = c + f[1] + s * pp[1]; if (valid(rr, cc)) vis[id(rr, cc)] = 1; }
      }
    }
    return vis;
  }
  // Lo que puede ver un equipo: tablero tapado, registro y última jugada filtrados, sin estadísticas hasta el final.
  function fogView(state, team) {
    if (!state.opts || !state.opts.fog || isOver(state)) return state;
    const v = copy(state);
    const vis = team === 0 || team === 1 ? visibleSquares(state, team) : new Array(G.size).fill(0);
    v.board = v.board.map((x, i) => vis[i] ? x : null);
    v.vis = vis.join('');
    const by = state.logBy || [];
    const keep = state.log.map((_, i) => by[i] === undefined || by[i] === -1 || teamOf(state, by[i]) === team);
    v.log = state.log.filter((_, i) => keep[i]);
    v.logBy = by.filter((_, i) => keep[i]);
    v.logMv = (state.logMv || []).filter((_, i) => keep[i]);
    if (v.last && !vis[id(v.last.tr, v.last.tc)]) v.last = null;
    else if (v.last && !vis[id(v.last.fr, v.last.fc)]) v.last = { fr: v.last.tr, fc: v.last.tc, tr: v.last.tr, tc: v.last.tc }; // no se dice de dónde vino
    v.ep = v.ep.map(e => e && vis[id(e.pr, e.pc)] ? e : null);
    v.stats = null;
    // Seguridad (v8.9.2): fuera también lo que deja reconstruir lo tapado. reps guarda un resumen de cada posición (con las
    // piezas rivales): probando las jugadas posibles del rival contra esos resúmenes se podían deducir sus jugadas. setup
    // muestra el fondo sorteado de cada ejército en 960, y halfmove avisa si el rival movió un peón o capturó.
    delete v.reps; delete v.setup; delete v.halfmove;
    v.fogTeam = team;
    return v;
  }

  // Aplica una jugada legal y devuelve el estado nuevo (no modifica el anterior).
  function applyMove(prev, mv, promoType) {
    const rec = analyzable(prev) ? { uci: toUci(prev, mv, promoType), san: sanOf(prev, mv, promoType) } : null;
    use(prev);
    const state = copyState(prev);
    const b = state.board, pc = b[id(mv.fr, mv.fc)], p = pc.p;
    const who = state.shared ? state.turn : p; // en Dobles mueve quien tiene el turno, aunque la pieza sea del compañero
    if (state.dmoved) state.dmoved[who] = true; // Dice Chess: ya hizo su primera jugada
    if (state.acted) state.acted[who] = true; // ya jugó alguna vez (regla de los 30 s en línea)
    let captured = mv.castle ? null : b[id(mv.tr, mv.tc)];
    if (mv.castle) {
      const rook = b[id(mv.castle.fr, mv.castle.fc)], kt = mv.kto || [mv.tr, mv.tc];
      b[id(mv.fr, mv.fc)] = null; b[id(mv.castle.fr, mv.castle.fc)] = null;
      b[id(kt[0], kt[1])] = pc; b[id(mv.castle.tr, mv.castle.tc)] = rook; rook.m = true;
    } else {
      if (mv.ep) { captured = b[id(mv.ep.r, mv.ep.c)]; b[id(mv.ep.r, mv.ep.c)] = null; }
      b[id(mv.tr, mv.tc)] = pc;
      b[id(mv.fr, mv.fc)] = null;
    }
    pc.m = true;
    if (mv.promo) b[id(mv.tr, mv.tc)] = { p, t: promoType || 'Q', m: true };

    if (EP_WINDOW === 'next') state.ep = [null, null, null, null];
    state.ep[p] = null;
    if (mv.dbl) state.ep[p] = { r: (mv.fr + mv.tr) / 2, c: (mv.fc + mv.tc) / 2, pr: mv.tr, pc: mv.tc };

    const label = moveLabel(prev, mv, promoType, rec && rec.san);
    let txt = `${nm(state, who)}: ${label}`;
    if (mv.castle) txt += ' (enroque)';
    if (captured && (state.players || [0, 1, 2, 3]).length > 2) txt += `, captura ${NAMES[captured.t]} ${state.alive[captured.p] ? 'de ' + nm(state, captured.p) : 'gris'}`;
    // en la lista compacta: SAN si la hay; si no, pieza, captura y casilla de llegada (la jugada completa queda en el texto)
    const capd = !!(captured && !mv.castle);
    const short = rec && rec.san ? rec.san : mv.castle ? label : (pc.t === 'P' ? (capd ? sqLabel(prev, mv.fr, mv.fc).replace(/\d+$/, '') + 'x' : '') : SAN_LETTER[pc.t] + (capd ? 'x' : '')) + sqLabel(prev, mv.tr, mv.tc) + (mv.promo ? '=' + (promoType || 'Q') : '');
    addLog(state, txt, who, { p: who, s: short, l: label });

    // Estadísticas
    if (!state.stats) state.stats = blankStats();
    const st = state.stats;
    st[who].moves++;
    if (mv.promo) st[who].promos++;
    if (captured) {
      st[who].caps++; st[who].capValue += VALUE[captured.t];
      st[captured.p].lost++; st[captured.p].lostValue += VALUE[captured.t];
      if (captured.t === 'K') st[who].kingsTaken++;
    }

    if (captured && captured.t === 'K' && state.alive[captured.p]) {
      if (state.teams) teamOut(state, captured.p, 'rey capturado');
      else eliminate(state, captured.p, 'rey capturado');
    }

    // Jaques que da quien movió (directos o descubiertos por su propia jugada)
    for (let q = 0; q < 4; q++) {
      if (q === p || !state.alive[q] || (state.teams && state.teams[q] === state.teams[p])) continue;
      const k = kingPos(b, q);
      if (k && attackedBy(b, k[0], k[1], p)) { st[who].checksGiven++; st[q].checksRecv++; }
    }

    const lt = mv.castle && mv.kto ? mv.kto : [mv.tr, mv.tc];
    state.last = { fr: mv.fr, fc: mv.fc, tr: lt[0], tc: lt[1] };
    if (state.drawOffer) { state.drawOffer = null; addLog(state, 'La oferta de tablas se cae con la jugada.', -1); }
    state.undoReq = null; // un pedido de deshacer se cae con la próxima jugada
    state.moveNo++;
    state.passStreak = 0;
    if (state.justPassed) state.justPassed[who] = false;
    // reloj de 50 jugadas: se reinicia con cada movimiento de peón o captura
    state.halfmove = (pc.t === 'P' || captured) ? 0 : (state.halfmove || 0) + 1;
    advanceTurn(state);
    if (!isOver(state)) drawRules(state);
    if (rec) { // registro para el análisis posterior: posición tras cada jugada, jugada en UCI y en notación
      state.fens = (state.fens || []).concat([toFen(state)]);
      state.ucis = (state.ucis || []).concat([rec.uci]);
      state.sans = (state.sans || []).concat([rec.san]);
    }
    return state;
  }

  // ----- Rendirse y tablas de común acuerdo (Jere, 28/12: "Faltan botones para rendirse y ofrecer tablas") -----
  // Rendirse: en todos contra todos, el jugador queda eliminado (sus piezas quedan en gris, como cuando le comen el rey);
  // en 2 contra 2 pierde su duelo. Se puede rendir en cualquier momento, también fuera de su turno.
  function resign(prev, p) {
    if (isOver(prev) || !prev.alive[p]) return null;
    const state = copyState(prev);
    state.drawOffer = null;
    addLog(state, `${nm(state, p)} se rinde.`, -1);
    if (state.teams) teamOut(state, p, 'abandono');
    else eliminate(state, p, 'abandono');
    if (!isOver(state) && (!state.alive[state.turn] || state.turn === p)) advanceTurn(state);
    else if (!state.teams && [0, 1, 2, 3].filter(q => state.alive[q]).length <= 1) advanceTurn(state);
    return state;
  }
  // ----- Reloj (v8.7). El motor no mide el tiempo: quien juega (el dispositivo o el servidor) le pasa los ms usados. Como en
  // lichess, la primera jugada de cada uno no gasta tiempo. Devuelve el estado con el reloj descontado e incrementado.
  function chargeClock(state, p, ms) {
    const ck = state.clock; if (!ck || !(p >= 0)) return state;
    if (ck.moved[p]) ck.left[p] = Math.max(0, ck.left[p] - Math.max(0, ms)) + ck.inc;
    ck.moved[p] = true;
    return state;
  }
  // Sin tiempo: pierde (en todos contra todos queda eliminado; en 2 contra 2 pierde su duelo). De a 2 con reglas clásicas, si el
  // rival no tiene material para dar mate, son tablas (regla de la FIDE).
  function lowMaterial(state, q) {
    const pcs = state.board.filter(x => x && x.p === q && x.t !== 'K');
    return pcs.length === 0 || (pcs.length === 1 && (pcs[0].t === 'N' || pcs[0].t === 'B'));
  }
  function flag(prev, p) {
    if (isOver(prev) || !prev.alive[p] || !prev.clock) return null;
    const state = copyState(prev);
    state.clock.left[p] = 0; state.drawOffer = null; state.undoReq = null;
    addLog(state, `${nm(state, p)} se queda sin tiempo.`, -1);
    const others = (state.players || [0, 1, 2, 3]).filter(q => q !== p && state.alive[q]);
    if (classic(state) && others.length === 1 && lowMaterial(state, others[0])) { drawGame(state, 'sin tiempo y sin material para dar mate'); return state; }
    if (state.teams) teamOut(state, p, 'tiempo');
    else eliminate(state, p, 'tiempo');
    if (!isOver(state) && (!state.alive[state.turn] || state.turn === p)) advanceTurn(state);
    else if (!state.teams && [0, 1, 2, 3].filter(q => state.alive[q]).length <= 1) advanceTurn(state);
    return state;
  }

  // En línea (Jere, 1/1): "Si jugando online alguien no mueve luego de 30 segundos de comenzada la partida, pierde
  // automáticamente". Cuentan desde que le toca por primera vez; pierde como si se quedara sin tiempo (en 2 contra 2 y de a
  // 3 o 4 cae su rey y la partida sigue). Lo hace cumplir el servidor (o quien creó la sala); acá solo el cambio de estado.
  const FIRST_MOVE_MS = 30000;
  function noShow(prev, p) {
    if (isOver(prev) || !prev.alive[p] || !prev.acted || prev.acted[p] || prev.turn !== p) return null;
    const state = copyState(prev);
    state.drawOffer = null; state.undoReq = null;
    if (state.teams) { addLog(state, `${nm(state, p)} no hizo su primera jugada en 30 segundos.`, -1); teamOut(state, p, 'sin jugar en 30 s'); }
    else eliminate(state, p, 'sin jugar en 30 s'); // el registro dice "pierde (sin jugar en 30 s)" o "queda eliminado (…)"
    if (!isOver(state) && (!state.alive[state.turn] || state.turn === p)) advanceTurn(state);
    else if (!state.teams && [0, 1, 2, 3].filter(q => state.alive[q]).length <= 1) advanceTurn(state);
    return state;
  }
  // Tablas de común acuerdo: las ofrece un jugador en juego y tienen que aceptarlas todos los demás que siguen en juego
  // (en 2 contra 2, los otros tres). La oferta se cae con la próxima jugada o si alguien la rechaza.
  const drawNeeded = state => [0, 1, 2, 3].filter(q => state.alive[q] && (!state.drawOffer || q !== state.drawOffer.by));
  function offerDraw(prev, p) {
    if (isOver(prev) || !prev.alive[p] || prev.drawOffer) return null;
    const state = copyState(prev);
    state.drawOffer = { by: p, yes: [] };
    addLog(state, `${nm(state, p)} ofrece tablas.`, -1);
    return state;
  }
  function answerDraw(prev, p, yes) {
    const o = prev.drawOffer;
    if (isOver(prev) || !o || !drawNeeded(prev).includes(p) || o.yes.includes(p)) return null;
    const state = copyState(prev);
    if (!yes) { state.drawOffer = null; addLog(state, `${nm(state, p)} rechaza las tablas.`, -1); return state; }
    state.drawOffer.yes.push(p);
    if (drawNeeded(state).every(q => state.drawOffer.yes.includes(q))) { state.drawOffer = null; drawGame(state, 'acuerdo entre los jugadores'); }
    return state;
  }

  // Pedido de deshacer en línea (Jere, 29/12: "Sí debería haber solicitud de deshacer, que el otro puede aceptar o no y caduca
  // en 10 segundos"). Lo pide un jugador en juego; tienen que aceptarlo todos los demás que siguen en juego. Caduca a los 10 s
  // (now = hora del servidor en ms), con la próxima jugada o si alguien lo rechaza. Qué se deshace lo decide quien guarda las
  // jugadas (el servidor): todo desde la última jugada de quien lo pidió.
  const UNDO_MS = 10000;
  const undoNeeded = state => [0, 1, 2, 3].filter(q => state.alive[q] && (!state.undoReq || q !== state.undoReq.by));
  const undoLive = (state, now) => !!(state.undoReq && now < state.undoReq.exp);
  function requestUndo(prev, p, now) {
    if (isOver(prev) || !prev.alive[p] || undoLive(prev, now)) return null;
    const state = copyState(prev);
    state.undoReq = { by: p, yes: [], exp: now + UNDO_MS };
    addLog(state, `${nm(state, p)} pide deshacer su última jugada.`, -1);
    return state;
  }
  // Devuelve { state, accepted }: accepted = todos dijeron que sí (el que guarda las jugadas tiene que deshacer).
  function answerUndo(prev, p, yes, now) {
    const o = prev.undoReq;
    if (isOver(prev) || !o || !undoNeeded(prev).includes(p) || o.yes.includes(p)) return null;
    const state = copyState(prev);
    if (!undoLive(prev, now)) { state.undoReq = null; return { state, accepted: false }; }
    if (!yes) { state.undoReq = null; addLog(state, `${nm(state, p)} rechaza deshacer.`, -1); return { state, accepted: false }; }
    state.undoReq.yes.push(p);
    const accepted = undoNeeded(state).every(q => state.undoReq.yes.includes(q));
    if (accepted) state.undoReq = null;
    return { state, accepted };
  }

  // Tablas (acuerdo, repetición, 30 jugadas; ahogado y material insuficiente solo de a 2 con reglas clásicas).
  function drawGame(state, reason) {
    state.over = true; state.winner = null; state.drawReason = reason; if (state.teams) state.winTeam = null;
    addLog(state, `Tablas: ${reason}.`, -1);
  }
  // Clave de posición para la triple repetición: piezas, a quién le toca, derechos de enroque y captura al paso posible.
  // Incluye quién sigue en juego y los pases usados (cambian las jugadas posibles). Se guarda como un resumen de 53 bits.
  function positionKey(state) {
    let k = state.turn + '|' + state.alive.map(Number).join('') + '|' + (state.passesUsed || []).join('') + '|';
    for (let i = 0; i < G.size; i++) { const x = state.board[i]; if (x) k += i + x.p + x.t + ((x.t === 'K' || x.t === 'R') && !x.m ? '*' : '') + ','; }
    const ep = state.ep.map(e => e ? `${e.r}.${e.c}` : '').join('/'); // simplificación: toda captura al paso pendiente distingue la posición
    k += '|' + ep;
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57; // cyrb53
    for (let i = 0; i < k.length; i++) { const ch = k.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }
  function insufficient(state) {
    const minor = [], other = state.board.filter(x => x && x.t !== 'K' && !(x.t === 'B' || x.t === 'N'));
    if (other.length) return false;
    state.board.forEach((x, i) => { if (x && (x.t === 'B' || x.t === 'N')) minor.push({ ...x, light: (Math.floor(i / G.W) + i % G.W) % 2 }); });
    if (minor.length <= 1) return true; // rey contra rey, o rey y alfil/caballo contra rey
    // solo alfiles, todos en casillas del mismo color
    return minor.every(m => m.t === 'B') && minor.every(m => m.light === minor[0].light);
  }
  // Tablas en todos los modos: triple repetición y DRAW_MOVES jugadas de cada jugador que sigue en juego sin capturas ni
  // movimientos de peón (Jere: 30, "así no se hace tan largo": 60 turnos entre 2, 90 entre 3, 120 entre 4).
  // En 2 jugadores con reglas clásicas quedan las 50 del ajedrez de siempre (las mismas que usa Stockfish).
  const DRAW_MOVES = 30, DRAW_MOVES_CLASSIC_DUO = 50;
  const drawMoves = state => classic(state) && (state.players || [0, 1, 2, 3]).length === 2 ? DRAW_MOVES_CLASSIC_DUO : DRAW_MOVES;
  // Material insuficiente: solo en 2 jugadores con reglas clásicas.
  function drawRules(state) {
    if (isOver(state)) return;
    if (!state.halfmove) state.reps = {}; // tras una captura o un movimiento de peón ninguna posición anterior puede repetirse
    state.reps = state.reps || {};
    const key = positionKey(state);
    state.reps[key] = (state.reps[key] || 0) + 1;
    const alive = [0, 1, 2, 3].filter(q => state.alive[q]).length;
    if (state.reps[key] >= 3) return drawGame(state, 'triple repetición');
    const nm = drawMoves(state);
    if ((state.halfmove || 0) >= nm * alive) return drawGame(state, `${nm} jugadas de cada uno sin capturas ni movimientos de peón`);
    if (classic(state) && (state.players || [0, 1, 2, 3]).length === 2 && insufficient(state)) return drawGame(state, 'material insuficiente');
  }

  // Puesto final de cada jugador: 1 = ganador, después en orden inverso de eliminación.
  function standings(state) {
    const order = (state.elimOrder || []).slice();
    const place = [null, null, null, null];
    if (state.winner !== null) place[state.winner] = 1;
    const n = (state.players || [0, 1, 2, 3]).length;
    order.forEach((q, i) => { place[q] = n - i; });
    return place;
  }

  // Geometría para la interfaz: dimensiones, casillas válidas, zonas de origen y borde de cada ejército.
  function geo(x) {
    const g = LAYOUTS[layoutOf(x)];
    return { layout: g.layout, circ: !!g.circ, S: g.S, R0: g.R0, base: g.base, W: g.W, H: g.H, size: g.size, valid: g.valid, id: (r, c) => r * g.W + c, homeZone: g.homeZone,
             home: g.home, progress: g.progress, fwd: g.fwd.map(f => f.slice()), players: g.players.slice(),
             // ¿(r,c) es una casilla del fondo del ejército p? (para la franja de turno)
             isBackRank: (p, r, c) => g.homeZone(r, c) === p && g.progress(p, r, c) === 0 };
  }

  // ----- Ajedrez de 2 (8×8): notación FEN/UCI para Stockfish y notación algebraica en español -----
  const FILES = 'abcdefgh';
  const sqName = (r, c) => FILES[c] + (8 - r);
  const sqParse = t => [8 - +t[1], FILES.indexOf(t[0])];
  const analyzable = state => state && state.layout === 'duo' && classic(state);
  // FEN de una partida de 8×8 (blancas = lugar 0 abajo, negras = lugar 2 arriba). En 960 usa letras de columna (Shredder-FEN).
  function toFen(state) {
    if (state.layout !== 'duo') return null;
    use('duo');
    const rows = [];
    for (let r = 0; r < 8; r++) {
      let row = '', empty = 0;
      for (let c = 0; c < 8; c++) {
        const x = state.board[r * 8 + c];
        if (!x) { empty++; continue; }
        if (empty) { row += empty; empty = 0; }
        row += x.p === 0 ? x.t : x.t.toLowerCase();
      }
      rows.push(row + (empty || ''));
    }
    const c960 = !!(state.opts && state.opts.c960);
    let cast = '';
    for (const p of (state.opts && state.opts.dice ? [] : [0, 2])) { // en Dice Chess no hay enroque
      const br = p === 0 ? 7 : 0, k = state.board.findIndex((x, i) => x && x.p === p && x.t === 'K' && Math.floor(i / 8) === br && !x.m);
      if (k < 0) continue;
      const kc = k % 8, rooks = [];
      for (let c = 0; c < 8; c++) { const x = state.board[br * 8 + c]; if (x && x.p === p && x.t === 'R' && !x.m) rooks.push(c); }
      const letters = rooks.sort((a, b) => b - a).map(c => c960 ? FILES[c].toUpperCase() : (c > kc ? 'K' : 'Q'));
      cast += (p === 0 ? letters : letters.map(l => l.toLowerCase())).join('');
    }
    const mover = state.turn === 0 ? 2 : 0, e0 = state.ep[mover];
    const e = e0 && (e0.r === 2 || e0.r === 5) ? e0 : null; // Dice Chess: un peón que salta desde la primera fila deja el paso en la 2.ª, que el FEN no admite
    return `${rows.join('/')} ${state.turn === 0 ? 'w' : 'b'} ${cast || '-'} ${e ? sqName(e.r, e.c) : '-'} ${state.halfmove || 0} ${Math.floor((state.moveNo || 0) / 2) + 1}`;
  }
  // Nombre de una casilla en cualquier tablero: columnas con letras de izquierda a derecha y filas desde abajo, como se ve
  // sin girar. En el hexágono, la casilla se nombra dentro de la zona de cada ejército, con la inicial de su dueño: "B·e2".
  // Coordenadas de una casilla: letra de columna y número de fila, las mismas que se ven en el borde del tablero.
  // Hexágono: cada zona tiene sus columnas a–h vistas desde su dueño y sus 4 filas numeradas seguidas:
  // Blanco 1–4, Azul 5–8, Negro 9–12 (la fila 1 de cada uno es su primera fila: 1, 5 y 9).
  function coordOf(state, r, c) {
    const l = state.layout || 'cross';
    if (l === 'duo' || l === 'dobles') { const n = sqName(r, c); return { file: n[0], rank: n.slice(1) }; }
    if (l === 'tri') return { file: 'abcdefgh'[c], rank: String(r + 1) };
    if (LAYOUTS[l] && LAYOUTS[l].circ) { const S = LAYOUTS[l].S; return { file: 'abcdefgh'[r], rank: String(((4 - c) % S + S) % S + 1) }; } // anillo a (pared) a h (isla); columna 1 = costado izquierdo de Blanco
    return { file: 'abcdefghijklmnop'[c], rank: String(14 - r) };
  }
  function sqLabel(state, r, c) { const o = coordOf(state, r, c); return o.file + o.rank; }
  // Jugada en el registro: notación algebraica en 1 contra 1 con reglas clásicas; en el resto, pieza, origen y destino.
  function moveLabel(prev, mv, promoType, san) {
    if (san) return san;
    const pc = prev.board[id(mv.fr, mv.fc)];
    if (mv.castle) return mv.castle.fc > mv.fc ? 'O-O' : 'O-O-O';
    const cap = !!(prev.board[id(mv.tr, mv.tc)] || mv.ep);
    return SAN_LETTER[pc.t] + sqLabel(prev, mv.fr, mv.fc) + (cap ? 'x' : '-') + sqLabel(prev, mv.tr, mv.tc) + (mv.promo ? '=' + (promoType || 'Q') : '') + (mv.ep ? ' e.p.' : '');
  }
  // Tablero a partir de una FEN (solo para mostrar posiciones en el análisis).
  function fenBoard(fen) {
    const b = new Array(64).fill(null);
    fen.split(' ')[0].split('/').forEach((row, r) => {
      let c = 0;
      for (const ch of row) { if (/\d/.test(ch)) c += +ch; else { b[r * 8 + c] = { p: ch === ch.toUpperCase() ? 0 : 2, t: ch.toUpperCase() }; c++; } }
    });
    return b;
  }
  // FEN que Stockfish admite. Stockfish 19 se cierra con posiciones que no pueden salir del ajedrez normal: peones en la
  // primera u octava fila, más de 8 peones, más piezas que las que dejan 8 peones coronando, o el rey de quien no mueve
  // atacado. En Dice Chess pueden pasar todas: se le manda la posición sin esos peones (los de la fila de fondo y, si sobran,
  // los menos avanzados) y approx dice que la evaluación es aproximada. null = no se le puede mandar (rey a tiro o sin rey).
  function sfFen(fen) {
    use('duo');
    const b = fenBoard(fen), parts = fen.split(' ');
    let approx = false;
    for (const p of [0, 2]) {
      const back = p === 0 ? 7 : 0;
      for (let c = 0; c < 8; c++) { const x = b[back * 8 + c]; if (x && x.p === p && x.t === 'P') { b[back * 8 + c] = null; approx = true; } }
      const cnt = t => b.filter(x => x && x.p === p && x.t === t).length;
      const extra = () => Math.max(0, cnt('Q') - 1) + Math.max(0, cnt('R') - 2) + Math.max(0, cnt('B') - 2) + Math.max(0, cnt('N') - 2);
      while (cnt('P') > 8 || cnt('P') + extra() > 8 || b.filter(x => x && x.p === p).length > 16) {
        let best = -1, bestAdv = 99;
        b.forEach((x, i) => { if (x && x.p === p && x.t === 'P') { const adv = p === 0 ? 7 - Math.floor(i / 8) : Math.floor(i / 8); if (adv < bestAdv) { bestAdv = adv; best = i; } } });
        if (best < 0) return null;
        b[best] = null; approx = true;
      }
      if (!b.some(x => x && x.p === p && x.t === 'K')) return null;
    }
    const mover = parts[1] === 'w' ? 0 : 2, other = mover === 0 ? 2 : 0, k = b.findIndex(x => x && x.p === other && x.t === 'K');
    if (isAttacked(b, [true, false, true, false], Math.floor(k / 8), k % 8, other, null)) return null;
    if (!approx) return { fen, approx: false };
    const rows = [];
    for (let r = 0; r < 8; r++) { let row = '', e = 0; for (let c = 0; c < 8; c++) { const x = b[r * 8 + c]; if (!x) { e++; continue; } if (e) { row += e; e = 0; } row += x.p === 0 ? x.t : x.t.toLowerCase(); } rows.push(row + (e || '')); }
    return { fen: [rows.join('/'), parts[1], parts[2], '-', parts[4], parts[5]].join(' '), approx: true };
  }
  // Jugada en UCI. En 960 el enroque se escribe "rey toma torre" (como pide Stockfish con UCI_Chess960).
  function toUci(state, mv, promoType) {
    const c960 = !!(state.opts && state.opts.c960);
    const to = mv.castle ? (c960 ? [mv.castle.fr, mv.castle.fc] : mv.kto) : [mv.tr, mv.tc];
    return sqName(mv.fr, mv.fc) + sqName(to[0], to[1]) + (mv.promo ? (promoType || 'Q').toLowerCase() : '');
  }
  // Jugada legal que corresponde a un texto UCI, o null.
  function fromUci(state, uci) {
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci || '')) return null;
    use(state);
    const [fr, fc] = sqParse(uci.slice(0, 2)), [tr, tc] = sqParse(uci.slice(2, 4));
    const c960 = !!(state.opts && state.opts.c960);
    for (const mv of legalMoves(state, fr, fc)) {
      const to = mv.castle ? (c960 ? [mv.castle.fr, mv.castle.fc] : mv.kto) : [mv.tr, mv.tc];
      if (to[0] === tr && to[1] === tc) return { mv, promo: mv.promo ? (uci[4] || 'q').toUpperCase() : undefined };
    }
    return null;
  }
  const SAN_LETTER = { K: 'K', Q: 'Q', R: 'R', B: 'B', N: 'N', P: '' };
  // Notación algebraica en inglés (K king, Q queen, R rook, B bishop, N knight), con + y # (Jere, 28/12).
  function sanOf(state, mv, promoType) {
    use(state);
    const pc = state.board[mv.fr * 8 + mv.fc];
    let t;
    if (mv.castle) t = mv.castle.fc > mv.fc ? 'O-O' : 'O-O-O';
    else {
      const cap = !!(state.board[mv.tr * 8 + mv.tc] || mv.ep);
      let dis = '';
      if (pc.t === 'P') dis = cap ? FILES[mv.fc] : '';
      else {
        const others = allLegal(state, pc.p).filter(m => !m.castle && m.tr === mv.tr && m.tc === mv.tc && (m.fr !== mv.fr || m.fc !== mv.fc) && state.board[m.fr * 8 + m.fc].t === pc.t);
        if (others.length) dis = others.some(m => m.fc === mv.fc) ? (others.some(m => m.fr === mv.fr) ? sqName(mv.fr, mv.fc) : String(8 - mv.fr)) : FILES[mv.fc];
      }
      t = SAN_LETTER[pc.t] + dis + (cap ? 'x' : '') + sqName(mv.tr, mv.tc) + (mv.promo ? '=' + SAN_LETTER[promoType || 'Q'] : '');
    }
    const after = applyMoveRaw(state, mv, promoType), q = pc.p === 0 ? 2 : 0;
    if (inCheck(after, q)) t += allLegal(after, q).length ? '+' : '#';
    return t;
  }
  // Tablero después de una jugada, sin registro ni turnos (para la notación).
  function applyMoveRaw(prev, mv, promoType) {
    const st = { ...prev, board: simulate(prev.board, mv) };
    if (mv.promo) st.board[mv.tr * 8 + mv.tc] = { p: prev.board[mv.fr * 8 + mv.fc].p, t: promoType || 'Q', m: true };
    return st;
  }
  // Análisis al estilo de lichess: porcentaje de victoria desde centipeones y clasificación por la caída de ese porcentaje.
  const ANALYSIS = {
    // lichess: winningChances = 2 / (1 + e^(-0.00368208·cp)) − 1, con cp limitado a ±1000; porcentaje = 50 + 50·winningChances.
    winPct(cp) { const x = Math.max(-1000, Math.min(1000, cp)); return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * x)) - 1); },
    // Evaluación {cp, mate} desde el punto de vista de quien mueve → centipeones para blancas.
    whiteCp(score, whiteToMove) {
      let cp = score.mate !== undefined && score.mate !== null ? (score.mate > 0 ? 10000 - score.mate : score.mate < 0 ? -10000 - score.mate : -10000) : score.cp;
      return whiteToMove ? cp : -cp;
    },
    // lichess (modules/tree Advice.scala): caída de winningChances ≥ 0,1 / 0,2 / 0,3 = imprecisión / error / error grave, es decir 5 / 10 / 15 puntos de porcentaje.
    classify(loss) { return loss >= 15 ? 'blunder' : loss >= 10 ? 'mistake' : loss >= 5 ? 'inaccuracy' : null; },
    // lichess (modules/analyse AccuracyPercent.scala): precisión de una jugada según la caída del porcentaje de victoria.
    accuracy(before, after) {
      if (after >= before) return 100;
      const raw = 103.1668100711649 * Math.exp(-0.04354415386753951 * (before - after)) - 3.166924740191411 + 1;
      return Math.max(0, Math.min(100, raw));
    },
    // Recorre las evaluaciones (una por posición, en centipeones para blancas) y devuelve cada jugada clasificada y el resumen por jugador.
    // Simplificación: la precisión de la partida es el promedio simple (lichess mezcla promedio ponderado por volatilidad y promedio armónico).
    review(evals, ucis, bests) {
      const moves = [], sum = { 0: { inaccuracy: 0, mistake: 0, blunder: 0, acc: [] }, 2: { inaccuracy: 0, mistake: 0, blunder: 0, acc: [] } };
      for (let i = 0; i + 1 < evals.length; i++) {
        const p = i % 2 === 0 ? 0 : 2, sign = p === 0 ? 1 : -1;
        const before = ANALYSIS.winPct(sign * evals[i]), after = ANALYSIS.winPct(sign * evals[i + 1]);
        const best = bests[i] && bests[i] === ucis[i];
        const kind = best ? null : ANALYSIS.classify(before - after);
        const acc = ANALYSIS.accuracy(before, after);
        if (kind) sum[p][kind]++;
        sum[p].acc.push(acc);
        moves.push({ p, uci: ucis[i], best: bests[i], loss: before - after, kind, acc });
      }
      for (const p of [0, 2]) { const a = sum[p].acc; sum[p].accuracy = a.length ? a.reduce((x, y) => x + y, 0) / a.length : null; delete sum[p].acc; }
      return { moves, sum };
    },
  };
  // Cada función pública toma la geometría del estado o tablero que recibe como primer argumento.
  const pub = { nm, fogView, visibleSquares, passTurn, canPass, passLeft, standings, isOver, canMove, teamOf, partner,
    legalMoves, allLegal, applyMove, inCheck, kingPos, isAttacked, advanceTurn, toFen, toUci, fromUci, sanOf, sfFen,
    resign, offerDraw, answerDraw, drawNeeded, requestUndo, answerUndo, undoNeeded, undoLive, chargeClock, flag, noShow };
  const wrapped = {};
  for (const [k, f] of Object.entries(pub)) wrapped[k] = function (a, ...rest) { if (a && (Array.isArray(a) || a.board)) use(a); return f(a, ...rest); };
  return { ...wrapped, tri: { step: triStep, next: triNext, shape: triShape }, circ: { shape: circShape, layout: n => ({ ...LAYOUTS['circ' + n], valid: undefined, home: undefined, progress: undefined, rankIdx: undefined, homeZone: undefined }) }, fenBoard, analyzable, sqName, coordOf, sqLabel, ANALYSIS, setup960, valid960, N: 14, PLAYERS, ORDER, NAMES, PROMO_PROGRESS, KING_CAPTURE, VALUE, TEAM_OF, partner, newGame, geo,
           LAYOUTS: Object.keys(LAYOUTS), packBoard, unpackBoard, FIRST_MOVE_MS,
           // v9.1: lo que no cambia durante una partida (en los mensajes por partes se manda solo al principio)
           STATIC: ['layout', 'players', 'names', 'opts', 'setup', 'styles', 'colors', 'teams', 'variant', 'teamRule', 'shared'],
           dice: { COST: DICE_COST, BUY_MS: DICE_BUY_MS, N: DICE_N, ROLL_MS: DICE_ROLL_MS, reveal: diceReveal, autoRoll: diceAutoRoll, shown: diceShown, random: diceRandom, defended: diceDefended, roll: diceRoll, sum: diceSum, cost: formCost, valid: validForm, form: diceForm,
                   buy: diceBuy, setForm: diceSetForm, done: diceDone, snap: diceSnap, finish: diceFinish, auto: diceAuto },
           // compatibilidad: valid, id y homeZone del tablero en cruz
           valid: LAYOUTS.cross.valid, id: (r, c) => r * 14 + c, homeZone: LAYOUTS.cross.homeZone };
})();

export default Engine;
