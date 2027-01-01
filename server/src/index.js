// Servidor de salas de Polychess: un Worker de Cloudflare que deriva cada sala a un Durable Object.
// El Durable Object es la autoridad de la partida: valida cada jugada con el mismo motor que el navegador
// (server/src/engine.js, copiado de index.html) y le manda a cada dispositivo solo lo que puede ver.
// Usa la API de hibernación de WebSockets: mientras nadie mueve, la sala no consume cómputo.
const SERVER_VERSION = '9.4'; // se informa en /health para saber qué versión está desplegada
import { DurableObject } from 'cloudflare:workers';
import E from './engine.js';

const STYLE_KEYS = ['clasico', 'contorno', 'fichas', 'letras', 'geometrico', 'insignias', 'pixel'];
const MAX_MSG = 4096;          // bytes por mensaje entrante
const MAX_CHAT = 150;          // mensajes guardados por sala
const ROOM_TTL_MS = 7 * 24 * 3600 * 1000; // una sala sin actividad se borra a los 7 días
const CODE_RE = /^[A-Z0-9]{4,8}$/;
const COLOR_KEYS = ['blanco', 'negro', 'azul', 'rojo', 'verde', 'amarillo', 'violeta', 'naranja'];
// ----- Límites contra abusos (seguridad, v8.9.2). El plan gratuito de Cloudflare tiene un tope diario de pedidos compartido con
// los otros proyectos de la cuenta: quien mande mensajes o abra conexiones en masa no debe poder agotarlo. -----
const MAX_SOCKETS_PER_ROOM = 12;  // 4 jugadores, sus reconexiones y algunos mirando
const BUCKET = 60, REFILL_PER_S = 4; // por conexión: hasta 60 mensajes seguidos y después 4 por segundo (de sobra para jugar, aun con premoves)
const IP_WINDOW_MS = 60000, IP_MAX = 60; // primer filtro, en la memoria de cada instancia del Worker (env.IP_MAX lo cambia para pruebas)
// Tirada 2 (v8.9.3): límites por dirección IP en todo Cloudflare, con un Durable Object "Gate" por dirección (sin almacenamiento)
const GATE = { perMin: 20, perDay: 150, createsPerDay: 10 }; // env.GATE_PER_MIN, GATE_PER_DAY, GATE_CREATES cambian los topes (pruebas)
// Por sala y por día: escrituras al almacenamiento y mensajes recibidos. Una partida larga de 4 son unas 500 escrituras y 1.500 mensajes.
const ROOM_WRITES_PER_DAY = 1500, ROOM_MSGS_PER_DAY = 20000; // env.ROOM_WRITES y env.ROOM_MSGS los cambian (pruebas)
const CONN_MAX_MSGS = 4000;       // mensajes por conexión en toda su vida (después se corta; el cliente se reconecta solo)
const MIN_TOKEN = 16;             // largo mínimo de la credencial del dispositivo
const ipSeen = new Map();
function ipAllowed(ip, max = IP_MAX) {
  const now = Date.now(); let e = ipSeen.get(ip);
  if (!e || now - e.t > IP_WINDOW_MS) { e = { t: now, n: 0 }; ipSeen.set(ip, e); }
  e.n++;
  if (ipSeen.size > 5000) for (const [k, v] of ipSeen) { if (now - v.t > IP_WINDOW_MS || ipSeen.size > 5000) ipSeen.delete(k); if (ipSeen.size <= 4000) break; }
  return e.n <= max;
}

const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/' || url.pathname === '/health') return json({ ok: true, service: 'polychess', version: SERVER_VERSION });
    const m = url.pathname.match(/^\/ws\/([A-Za-z0-9]+)$/);
    if (m) {
      if (request.headers.get('Upgrade') !== 'websocket') return json({ error: 'Se esperaba un WebSocket.' }, 426);
      const code = m[1].toUpperCase();
      if (!CODE_RE.test(code)) return json({ error: 'Código de sala inválido.' }, 400);
      const ip = request.headers.get('CF-Connecting-IP') || 'local';
      if (!ipAllowed(ip, +env.IP_MAX || IP_MAX)) return json({ error: 'Demasiadas conexiones. Probá en un minuto.' }, 429);
      if (!(await gateAsk(env, ip, 'conn'))) return json({ error: 'Demasiadas conexiones desde tu red. Probá más tarde.' }, 429);
      const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
      const h = new Headers(request.headers); h.set('X-Polychess-IP', ip); // la sala la usa para limitar salas nuevas por dirección
      return stub.fetch(new Request(request, { headers: h }));
    }
    return json({ error: 'No encontrado.' }, 404);
  },
};

// Texto de otros: sin caracteres de control ni de formato (como los que dan vuelta el texto o los invisibles, que dejan imitar
// otro nombre), espacios juntos y largo máximo (tirada 2, v8.9.3).
const HIST = ['log', 'logBy', 'logMv', 'fens', 'sans', 'ucis']; // listas del estado que solo crecen (se mandan por partes, v9.1)
const clean = (s, n) => String(s == null ? '' : s).replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, n);
async function gateAsk(env, ip, kind) {
  try {
    const g = env.GATE.get(env.GATE.idFromName(ip));
    const lim = { perMin: +env.GATE_PER_MIN || GATE.perMin, perDay: +env.GATE_PER_DAY || GATE.perDay, createsPerDay: +env.GATE_CREATES || GATE.createsPerDay };
    const r = await g.fetch('https://gate/' + kind, { method: 'POST', body: JSON.stringify(lim) });
    return r.status === 200;
  } catch (e) { return true; } // si el contador falla, no se corta el juego (los demás límites siguen)
}
// Contador por dirección IP. El de cada minuto vive en memoria. Los del día se guardan en el almacenamiento (cada sala nueva
// y cada 10 conexiones: pocas escrituras), para que esperar a que Cloudflare lo saque de memoria no los ponga en cero.
export class Gate extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.c = { min: 0, minT: 0, day: 0, dayT: 0, cr: 0 };
    ctx.blockConcurrencyWhile(async () => { const v = await ctx.storage.get('c'); if (v) Object.assign(this.c, v, { min: 0, minT: 0 }); });
  }
  async fetch(request) {
    const kind = new URL(request.url).pathname.slice(1), lim = await request.json().catch(() => GATE), c = this.c, now = Date.now();
    if (now - c.minT > 60000) { c.minT = now; c.min = 0; }
    if (now - c.dayT > 86400000) { c.dayT = now; c.day = 0; c.cr = 0; }
    const keep = () => this.ctx.storage.put('c', { day: c.day, dayT: c.dayT, cr: c.cr });
    if (kind === 'create') { if (c.cr >= lim.createsPerDay) return new Response('no', { status: 429 }); c.cr++; await keep(); return new Response('ok'); }
    if (c.min >= lim.perMin || c.day >= lim.perDay) return new Response('no', { status: 429 });
    c.min++; c.day++;
    if (c.day % 10 === 0) await keep();
    return new Response('ok');
  }
}

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.room = null;
    ctx.blockConcurrencyWhile(async () => { this.room = (await ctx.storage.get('room')) || null; });
    // Responde "ping" con "pong" sin despertar a la sala (no consume cómputo).
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch(request) {
    if (this.ctx.getWebSockets().length >= MAX_SOCKETS_PER_ROOM) return json({ error: 'La sala tiene demasiadas conexiones.' }, 429);
    const code = new URL(request.url).pathname.split('/').pop().toUpperCase();
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ code, token: null, name: null, b: BUCKET, bt: Date.now(), n: 0, ip: request.headers.get('X-Polychess-IP') || 'local' });
    return new Response(null, { status: 101, webSocket: client });
  }

  // ----- utilidades -----
  seatList() { const l = this.room && this.room.opts.layout; return l === 'duo' || l === 'circ2' ? [0, 2] : l === 'tri' || l === 'circ3' ? [0, 1, 2] : [0, 1, 2, 3]; } // lugares que juegan
  sockets() { return this.ctx.getWebSockets(); }
  att(ws) { return ws.deserializeAttachment() || {}; }
  send(ws, msg) { try { ws.send(JSON.stringify(msg)); } catch (e) {} }
  // Cupos diarios de la sala (tirada 2, v8.9.3). kind 'm' = un mensaje, 'w' = una escritura. Devuelve false si ya no hay cupo.
  budget(kind) {
    const r = this.room, day = new Date().toISOString().slice(0, 10);
    if (!r.quota || r.quota.day !== day) { r.quota = { day, m: 0, w: 0 }; r.quotaWarned = false; }
    const max = kind === 'm' ? (+this.env.ROOM_MSGS || ROOM_MSGS_PER_DAY) : (+this.env.ROOM_WRITES || ROOM_WRITES_PER_DAY); // env: para las pruebas
    if (r.quota[kind] >= max) return false;
    r.quota[kind]++; return true;
  }
  async save() {
    this.room.touched = Date.now();
    if (!this.budget('w')) { // sin cupo de escrituras: se avisa una vez y lo nuevo queda solo en memoria
      if (!this.room.quotaWarned) { this.room.quotaWarned = true; for (const w of this.sockets()) this.send(w, { type: 'error', msg: 'Esta sala llegó a su límite de hoy: lo que pase ahora puede perderse si el servidor se reinicia.' }); }
      return;
    }
    await this.ctx.storage.put('room', this.room);
  }
  seatsOf(token) { return [0, 1, 2, 3].filter(q => this.room.seats[q] && this.room.seats[q].token === token); }
  teamOf(token) { // equipo para el chat: solo con la partida empezada y en 2 contra 2
    const r = this.room;
    if (!r.started || !r.state || !r.state.teams || r.state.shared) return null; // en Dobles no hay chat de equipo
    const s = this.seatsOf(token);
    return s.length ? r.state.teams[s[0]] : null;
  }
  fogTeam(token) { const s = this.seatsOf(token); return s.length ? (this.room.state ? E.teamOf(this.room.state, s[0]) : E.TEAM_OF[s[0]]) : -1; }
  visibleChat(token) {
    const t = this.teamOf(token);
    return this.room.chat.filter(m => m.scope === 'all' || (m.scope === 'team' && t !== null && t === m.team));
  }
  connectedTokens() {
    const set = new Set();
    for (const ws of this.sockets()) { const a = this.att(ws); if (a.token) set.add(a.token); }
    return set;
  }
  snapshot(token) {
    const r = this.room, o = r.opts;
    const conn = this.connectedTokens();
    // cada dispositivo ve solo su propio token: los ajenos se reemplazan, para que nadie pueda hacerse pasar por otro
    const seats = r.seats.map((s, q) => s && { token: s.token === token ? token : 'otro' + q, name: s.name, style: s.style, connected: conn.has(s.token) });
    const base = { code: r.code, seats, colors: r.colors, chat: this.visibleChat(token), admin: token === r.admin,
      variant: o.variant, teamRule: o.teamRule, showCheck: o.showCheck, allowPass: o.allowPass, passLimit: o.passLimit,
      fog: o.fog, c960: o.c960, layout: o.layout || 'cross', rules: o.rules || 'polychess', clock: o.clock || null, dice: !!o.dice };
    // Dice Chess: durante la compra cada dispositivo recibe solo sus dados y su formación
    if (r.buy) return { type: 'buy', buy: E.dice.snap(r.buy, this.seatsOf(token), Date.now()), ...base };
    // undoLeft: ms que le quedan al pedido de deshacer, medidos con el reloj del servidor (cada dispositivo los cuenta con el suyo)
    const undoLeft = r.started && r.state && r.state.undoReq ? Math.max(0, r.state.undoReq.exp - Date.now()) : 0;
    // clockAge: ms desde que empezó el turno actual (reloj del servidor); cada dispositivo descuenta desde ahí con el suyo
    const clockAge = r.started && r.state ? Math.max(0, Date.now() - (r.turnStart || Date.now())) : 0; // también para la regla de los 30 s
    return r.started ? { type: 'state', state: E.fogView(r.state, this.fogTeam(token)), undoLeft, clockAge, epoch: r.epoch || 0, ...base } : { type: 'lobby', ...base };
  }
  broadcast() {
    for (const ws of this.sockets()) { const a = this.att(ws); if (a.token) this.sendSnap(ws, a); }
  }
  // Manda el estado a un dispositivo. Optimización de la v9.1: el registro de jugadas (y lo del análisis) solo crece, así que a
  // quien ya tiene la parte anterior se le manda solo lo nuevo ("tail": desde dónde sigue cada lista). Sin niebla y solo a los
  // dispositivos que lo piden (los de la v9.1 en adelante); si algo no coincide, el dispositivo pide el estado entero ("resync").
  sendSnap(ws, a) {
    a = a || this.att(ws);
    let snap = this.snapshot(a.token);
    if (snap.type === 'state' && a.tail) {
      const st = snap.state, cur = {};
      for (const k of HIST) if (Array.isArray(st[k])) cur[k] = st[k].length;
      const prev = a.sent;
      if (prev && prev.e === this.room.epoch && !st.vis && HIST.every(k => (cur[k] || 0) >= (prev.l[k] || 0))) {
        const part = { ...st };
        for (const k of HIST) if (Array.isArray(st[k])) part[k] = st[k].slice(prev.l[k] || 0);
        for (const k of E.STATIC) delete part[k]; // no cambia en la partida: el dispositivo ya lo tiene
        delete part.reps; // la usa solo el servidor (tablas por repetición)
        part.bs = E.packBoard(st.board); delete part.board; // tablero en texto
        if (!st.over) delete part.stats; // las estadísticas se muestran al final: van en el mensaje del final
        snap = { ...snap, state: part, tail: prev.l };
      }
      ws.serializeAttachment({ ...a, sent: st.vis ? null : { e: this.room.epoch, l: cur } });
    }
    this.send(ws, snap);
  }
  newState(dice) {
    const r = this.room, o = r.opts;
    const st = E.newGame(r.names.slice(), { variant: o.variant, teamRule: o.teamRule, showCheck: o.showCheck,
      allowPass: o.allowPass, passLimit: o.passLimit, fog: o.variant === 'teams' && o.fog, c960: o.c960, layout: o.layout, rules: o.rules, clock: o.clock, dice });
    st.colors = r.colors.slice();
    st.styles = r.seats.map(s => (s && STYLE_KEYS.includes(s.style)) ? s.style : 'clasico');
    return st;
  }

  // ----- mensajes -----
  async webSocketMessage(ws, data) {
    // límite por conexión (cubeta de fichas guardada con la conexión, así sobrevive a la hibernación): al pasarse, se corta
    const a = this.att(ws), now0 = Date.now();
    a.b = Math.min(BUCKET, (a.b === undefined ? BUCKET : a.b) + (now0 - (a.bt || now0)) / 1000 * REFILL_PER_S); a.bt = now0;
    if (a.b < 1) { this.send(ws, { type: 'error', msg: 'Demasiados mensajes seguidos: se cortó la conexión.' }); try { ws.close(4008, 'demasiados mensajes'); } catch (e) {} return; }
    a.b -= 1; a.n = (a.n || 0) + 1;
    if (a.n > (+this.env.CONN_MAX || CONN_MAX_MSGS)) { this.send(ws, { type: 'error', msg: 'Esta conexión llegó a su límite de mensajes: se reconecta sola.' }); try { ws.close(4008, 'límite de la conexión'); } catch (e) {} return; }
    ws.serializeAttachment(a);
    if (this.room && !this.budget('m')) { // tope diario de mensajes de la sala
      this.send(ws, { type: 'error', msg: 'Esta sala llegó a su límite de hoy. Mañana vuelve a andar; mientras tanto se puede abrir otra.' }); try { ws.close(4009, 'límite diario de la sala'); } catch (e) {} return;
    }
    if (typeof data !== 'string' || data.length > MAX_MSG) return;
    let msg; try { msg = JSON.parse(data); } catch (e) { return; }
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return;

    if (msg.type === 'create' || msg.type === 'hello') {
      const token = clean(msg.token, 64), name = clean(msg.name, 20) || 'Jugador';
      if (token.length < MIN_TOKEN) { this.send(ws, { type: 'error', msg: 'Credencial inválida: recargá la página.' }); return; }
      if (msg.type === 'create') {
        if (this.room) { this.send(ws, { type: 'exists' }); return; }
        if (!(await gateAsk(this.env, a.ip || 'local', 'create'))) { this.send(ws, { type: 'error', msg: 'Se crearon demasiadas salas desde tu red hoy. Probá mañana o unite a una sala con su código.' }); return; }
        const o = msg.opts || {};
        const colors = Array.isArray(msg.colors) && msg.colors.length === 4 && msg.colors.every(x => COLOR_KEYS.includes(x)) ? msg.colors.slice() : ['blanco', 'azul', 'negro', 'rojo'];
        const names = Array.isArray(msg.names) && msg.names.length === 4 ? msg.names.map(x => clean(x, 20) || 'Jugador') : ['Blanco', 'Azul', 'Negro', 'Rojo'];
        const variant = o.variant === 'teams' ? 'teams' : 'ffa';
        this.room = { code: a.code, admin: token, colors, names, seats: [null, null, null, null], started: false, state: null, chat: [],
          opts: { variant, teamRule: o.teamRule === 'subita' || o.teamRule === 'bughouse' ? 'subita' : 'normal', showCheck: o.showCheck !== false,
                  allowPass: !!o.allowPass, passLimit: Number.isInteger(o.passLimit) && o.passLimit >= 1 && o.passLimit <= 10 ? o.passLimit : 3,
                  fog: variant === 'teams' && !!o.fog, c960: o.c960 === 'same' || o.c960 === 'mixed' ? o.c960 : null,
                  layout: ['duo', 'tri', 'circ2', 'circ3', 'circ4', 'dobles'].includes(o.layout) ? o.layout : variant === 'teams' && o.layout === 'codo' ? 'codo' : 'cross',
                  rules: o.rules === 'classic' ? 'classic' : 'polychess',
                  // reloj: de 15 s a 3 h, incremento de 0 a 60 s; sin reloj = null
                  clock: o.clock && +o.clock.base >= 15000 && +o.clock.base <= 3 * 3600 * 1000 ? { base: Math.round(+o.clock.base), inc: Math.min(60000, Math.max(0, Math.round(+o.clock.inc || 0))) } : null } };
        if (['duo', 'tri', 'circ2', 'circ3', 'circ4'].includes(this.room.opts.layout)) { this.room.opts.variant = 'ffa'; this.room.opts.fog = false; }
        this.room.opts.dice = this.room.opts.layout === 'duo' && !!o.dice; // Dice Chess (Jere, 31/12): solo 1 contra 1
        if (this.room.opts.dice) this.room.opts.c960 = null;
        if (this.room.opts.layout === 'dobles') Object.assign(this.room.opts, { variant: 'teams', fog: false, c960: null, rules: 'polychess' }); // Dobles: solo Polychess
        if (/^circ/.test(this.room.opts.layout)) this.room.opts.rules = 'polychess'; // formatos raros: siempre Polychess (Jere)
        await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
      } else if (!this.room) { this.send(ws, { type: 'nosuch' }); return; }
      // un mismo dispositivo (token) con una sola conexión: la anterior se cierra
      for (const other of this.sockets()) {
        if (other !== ws && this.att(other).token === token) { other.serializeAttachment({ ...this.att(other), token: null }); try { other.close(4000, 'reemplazada'); } catch (e) {} }
      }
      ws.serializeAttachment({ ...a, token, name, tail: msg.tail === true, sent: null });
      let renamed = msg.type === 'create';
      this.room.seats.forEach(s => { if (s && s.token === token && s.name !== name) { s.name = name; renamed = true; } });
      if (this.room.started && !this.room.seats.some(s => s && s.token === token)) this.send(ws, { type: 'full' });
      if (renamed) await this.save(); // solo se escribe si algo cambió (el almacenamiento también tiene tope diario)
      this.broadcast();
      return;
    }

    const token = a.token, r = this.room;
    if (!token || !r) return;
    if (msg.type === 'resync') { ws.serializeAttachment({ ...a, sent: null, tail: a.tail && msg.always !== true }); this.sendSnap(ws); return; } // v9.1: estado entero
    const seat = Number.isInteger(msg.seat) && msg.seat >= 0 && msg.seat < 4 ? msg.seat : -1;
    const err = text => this.send(ws, { type: 'error', msg: text });
    let changed = false;

    if (msg.type === 'claim' && !r.started && seat >= 0 && this.seatList().includes(seat) && !r.seats[seat]) {
      r.seats[seat] = { token, name: a.name, style: 'clasico' }; changed = true;
    } else if (msg.type === 'release' && !r.started && seat >= 0 && r.seats[seat] && r.seats[seat].token === token) {
      r.seats[seat] = null; changed = true;
    } else if (msg.type === 'style' && !r.started && seat >= 0 && r.seats[seat] && r.seats[seat].token === token && STYLE_KEYS.includes(msg.style)) {
      r.seats[seat].style = msg.style; changed = true;
    } else if (msg.type === 'chat') {
      const text = clean(msg.text, 200), scope = msg.scope === 'team' ? 'team' : 'all';
      if (!text) return;
      if (scope === 'team' && this.teamOf(token) === null) { err('El chat de equipo llega con el modo 2 contra 2.'); return; }
      const s = this.seatsOf(token);
      if (r.started && !s.length) { err('Con la partida empezada, el chat es solo para quienes juegan.'); return; }
      r.chat.push({ name: a.name, q: s.length ? s[0] : -1, text, scope, team: scope === 'team' ? this.teamOf(token) : null });
      if (r.chat.length > MAX_CHAT) r.chat.splice(0, r.chat.length - MAX_CHAT);
      changed = true;
    } else if (msg.type === 'mark') { // Dobles: una marca de clic derecho va solo al compañero; no se guarda ni se reenvía a nadie más
      const st = r.state, mine = this.seatsOf(token);
      if (!r.started || !st || !st.shared || !mine.length || !['a', 'c'].includes(msg.kind) || !['g', 'r', 'b', 'y'].includes(msg.col) ||
          !/^\d{1,2}(>\d{1,2})?$/.test(String(msg.key))) return;
      const q = mine[0], mate = E.partner(q, st), mt = r.seats[mate] && r.seats[mate].token;
      if (!mt || mt === token) return;
      for (const w of this.sockets()) if (this.att(w).token === mt) this.send(w, { type: 'mark', kind: msg.kind, key: String(msg.key), col: msg.col, from: q });
      return;
    } else if (msg.type === 'start' && !r.started && token === r.admin) {
      if (this.seatList().some(q => !r.seats[q])) { err('Faltan jugadores.'); return; }
      r.started = true;
      if (r.opts.dice) { r.buy = E.dice.buy(this.seatList(), null, Date.now()); r.state = null; changed = true; }
      else { r.state = this.newState(); r.init = r.state; r.acts = []; r.turnStart = Date.now(); changed = true; }
      r.epoch = (r.epoch || 0) + 1;
    } else if (msg.type === 'again' && r.started && token === r.admin && r.state && E.isOver(r.state)) {
      if (r.opts.dice) { r.buy = E.dice.buy(this.seatList(), null, Date.now()); r.state = null; changed = true; }
      else { r.state = this.newState(); r.init = r.state; r.acts = []; r.turnStart = Date.now(); changed = true; }
      r.epoch = (r.epoch || 0) + 1;
    } else if ((msg.type === 'buyForm' || msg.type === 'buyOk' || msg.type === 'buyEnd' || msg.type === 'buyRoll') && r.buy) {
      // Dice Chess: cada uno tira sus dados (v9.1: a mano, uno por vez), manda su formación mientras la arma (sin guardar en el
      // almacenamiento: dura 40 s) y el "listo"
      const b = r.buy, mine = this.seatsOf(token), q = b.seats.find(x => mine.includes(x) && !b.ok[x]);
      E.dice.autoRoll(b, Date.now());
      if (msg.type === 'buyRoll') { // se guarda: si el servidor se duerme durante la compra, los dados ya tirados no se pierden (hasta 6 escrituras)
        if (q !== undefined && E.dice.reveal(b, q, msg.all === true)) { await this.save(); for (const w of this.sockets()) if (this.att(w).token === token) this.sendSnap(w); }
        return;
      }
      if (q !== undefined && Array.isArray(msg.form)) E.dice.setForm(b, q, msg.form, msg.type === 'buyOk');
      if (E.dice.done(b, Date.now() + (msg.type === 'buyEnd' ? 1500 : 0))) { this.finishBuy(); changed = true; } // hasta 1,5 s antes, por la demora de la red
      else if (msg.type === 'buyOk') { await this.save(); this.broadcast(); return; } // se guarda (por si el servidor se duerme) y el rival ve que ya está listo
      else return;
    } else if (r.started && r.state && !E.isOver(r.state)) {
      const st = r.state, now = Date.now(), turn0 = st.turn;
      const used = now - (r.turnStart || now), ck = st.clock, outOfTime = ck && ck.moved[st.turn] && used >= ck.left[st.turn];
      const owns = q => r.seats[q] && r.seats[q].token === token;
      // Regla de los 30 s (Jere, 1/1): quien no hizo su primera jugada 30 s después de que le tocó, pierde (con o sin reloj)
      const idle = st.acted && !st.acted[st.turn] && used >= E.FIRST_MOVE_MS;
      if (idle && ['move', 'pass', 'flag', 'idle'].includes(msg.type)) {
        const q0 = st.turn; r.state = E.noShow(st, q0) || st; changed = r.state !== st; if (changed) this.record({ t: 'noshow', q: q0 });
      } else if (msg.type === 'idle') { return; // todavía no se cumplieron los 30 s
      } else if (outOfTime && (msg.type === 'move' || msg.type === 'pass' || msg.type === 'flag')) { // se le acabó el tiempo antes de jugar
        r.state = E.flag(st, st.turn); changed = true; this.record({ t: 'flag', q: st.turn });
      } else if (msg.type === 'flag') { return; // todavía tiene tiempo (el aviso llegó antes de hora): no pasa nada
      } else if (msg.type === 'move' && msg.mv) {
        if (!owns(st.turn)) { err('No es tu turno.'); return; }
        const { fr, fc, tr, tc } = msg.mv;
        // la pieza tiene que ser de quien tiene el turno (o compartida, en Dobles)
        const W = E.geo(st).W, pc = Number.isInteger(fr) && Number.isInteger(fc) ? st.board[fr * W + fc] : null;
        const mv = E.canMove(st, pc, st.turn) && E.legalMoves(st, fr, fc).find(m => m.tr === tr && m.tc === tc);
        if (!mv) { err('Jugada no válida.'); this.sendSnap(ws); return; }
        const promo = ['Q', 'R', 'B', 'N'].includes(msg.promo) ? msg.promo : 'Q';
        r.state = E.chargeClock(E.applyMove(st, mv, mv.promo ? promo : null), st.turn, used); changed = true;
        this.record({ t: 'move', q: st.turn, mv: { fr, fc, tr, tc }, promo: mv.promo ? promo : null });
      } else if (msg.type === 'resign' || msg.type === 'drawOffer' || msg.type === 'drawAnswer') { // rendirse y tablas de común acuerdo
        const mine = [0, 1, 2, 3].filter(x => owns(x) && st.alive[x]);
        const q = msg.type === 'drawAnswer' ? mine.find(x => st.drawOffer && E.drawNeeded(st).includes(x) && !st.drawOffer.yes.includes(x)) : mine[0];
        if (q === undefined) return;
        const next = msg.type === 'resign' ? E.resign(st, q) : msg.type === 'drawOffer' ? E.offerDraw(st, q) : E.answerDraw(st, q, !!msg.yes);
        if (next) { r.state = next; changed = true; this.record({ t: msg.type, q, yes: !!msg.yes }); }
      } else if (msg.type === 'pass' && owns(st.turn) && E.canPass(st, st.turn)) {
        const next = E.passTurn(st); if (next) { r.state = E.chargeClock(next, st.turn, used); changed = true; this.record({ t: 'pass', q: st.turn }); }
      } else if (msg.type === 'undoAsk') { // pedir deshacer: tiene que haber hecho alguna jugada en esta partida
        const now = Date.now(), mine = [0, 1, 2, 3].filter(x => owns(x) && st.alive[x]);
        const q = mine.map(x => [x, this.lastMoveOf(x)]).filter(([, i]) => i >= 0).sort((a, b) => b[1] - a[1]).map(([x]) => x)[0];
        if (q === undefined) { err('Todavía no hiciste ninguna jugada que se pueda deshacer.'); return; }
        const next = E.requestUndo(st, q, now); if (next) { r.state = next; changed = true; }
      } else if (msg.type === 'undoAnswer' && st.undoReq) {
        const now = Date.now(), mine = [0, 1, 2, 3].filter(x => owns(x) && st.alive[x]);
        const q = mine.find(x => E.undoNeeded(st).includes(x) && !st.undoReq.yes.includes(x));
        if (q === undefined) return;
        const res = E.answerUndo(st, q, !!msg.yes, now);
        if (res) {
          r.state = res.state; changed = true;
          if (res.accepted) { const by = st.undoReq.by, i = this.lastMoveOf(by); if (i >= 0) this.rewind(i, by); }
        }
      }
    }
    if (changed && r.started && r.state && (r.lastTurn !== r.state.turn || ['move', 'pass', 'flag', 'idle'].includes(msg.type))) r.turnStart = Date.now(); // el reloj del que sigue arranca ahora
    if (r.started && r.state) r.lastTurn = r.state.turn;
    if (changed) { await this.save(); this.broadcast(); }
  }

  async webSocketClose(ws, code) { try { ws.close(code === 1005 ? 1000 : code, 'cerrada'); } catch (e) {} await this.onGone(ws); }
  async webSocketError(ws) { await this.onGone(ws); }
  async onGone(ws) {
    const a = this.att(ws), r = this.room;
    if (!r || !a.token) return;
    ws.serializeAttachment({ ...a, token: null });
    const still = this.connectedTokens().has(a.token);
    if (!still && !r.started) {
      r.seats = r.seats.map(s => (s && s.token === a.token) ? null : s);
      await this.save();
    }
    this.broadcast();
  }

  // Fin de la compra de Dice Chess: juega con blancas quien gastó menos (si es el otro lugar, se intercambian los lugares).
  finishBuy() {
    const r = this.room, b = r.buy, fin = E.dice.finish(b), [s0, s1] = b.seats;
    if (fin.white !== s0) { const t = r.seats[s0]; r.seats[s0] = r.seats[s1]; r.seats[s1] = t; }
    r.buy = null; r.state = this.newState(fin); r.init = r.state; r.acts = []; r.turnStart = Date.now(); r.epoch = (r.epoch || 0) + 1;
  }
  // Registro de acciones de la partida desde r.init: permite deshacer volviendo a jugarlas (no hace falta guardar estados viejos).
  record(act) { const r = this.room; if (r.acts) { r.acts.push(act); if (r.acts.length > 3000) r.acts = null; } }
  lastMoveOf(q) { const a = this.room.acts; if (!a) return -1; for (let i = a.length - 1; i >= 0; i--) if (a[i].t === 'move' && a[i].q === q) return i; return -1; }
  // Vuelve a la posición anterior a la acción número n (la última jugada de quien pidió deshacer).
  rewind(n, by) {
    const r = this.room; let st = r.init;
    for (const a of r.acts.slice(0, n)) {
      let next = null;
      if (a.t === 'move') { const mv = E.legalMoves(st, a.mv.fr, a.mv.fc).find(m => m.tr === a.mv.tr && m.tc === a.mv.tc); next = mv && E.applyMove(st, mv, a.promo); }
      else if (a.t === 'pass') next = E.passTurn(st);
      else if (a.t === 'resign') next = E.resign(st, a.q);
      else if (a.t === 'drawOffer') next = E.offerDraw(st, a.q);
      else if (a.t === 'drawAnswer') next = E.answerDraw(st, a.q, a.yes);
      else if (a.t === 'flag') next = E.flag(st, a.q);
      else if (a.t === 'noshow') next = E.noShow(st, a.q);
      if (!next) return; // no debería pasar: si algo no se puede volver a jugar, no se deshace nada
      st = next;
    }
    st = JSON.parse(JSON.stringify(st));
    if (st.clock && r.state.clock) st.clock = JSON.parse(JSON.stringify(r.state.clock)); // el tiempo gastado no se devuelve
    st.log.push(`Se deshace la última jugada de ${E.nm(st, by)}.`); (st.logBy = st.logBy || []).length = st.log.length - 1; st.logBy.push(-1);
    r.state = st; r.acts = r.acts.slice(0, n); r.epoch = (r.epoch || 0) + 1; // las listas del registro cambian: se manda todo de nuevo
  }

  // Limpieza: borra la sala si pasaron 7 días sin actividad.
  async alarm() {
    const r = this.room;
    if (r && r.touched && Date.now() - r.touched < ROOM_TTL_MS) {
      await this.ctx.storage.setAlarm(r.touched + ROOM_TTL_MS);
      return;
    }
    for (const ws of this.sockets()) { try { ws.close(4001, 'sala vencida'); } catch (e) {} }
    this.room = null;
    await this.ctx.storage.deleteAll();
  }
}
