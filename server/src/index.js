// Servidor de salas de Polychess: un Worker de Cloudflare que deriva cada sala a un Durable Object.
// El Durable Object es la autoridad de la partida: valida cada jugada con el mismo motor que el navegador
// (server/src/engine.js, copiado de index.html) y le manda a cada dispositivo solo lo que puede ver.
// Usa la API de hibernación de WebSockets: mientras nadie mueve, la sala no consume cómputo.
const SERVER_VERSION = '8.2'; // se informa en /health para saber qué versión está desplegada
import { DurableObject } from 'cloudflare:workers';
import E from './engine.js';

const STYLE_KEYS = ['clasico', 'contorno', 'fichas', 'letras', 'geometrico', 'insignias', 'pixel'];
const MAX_MSG = 4096;          // bytes por mensaje entrante
const MAX_CHAT = 150;          // mensajes guardados por sala
const ROOM_TTL_MS = 7 * 24 * 3600 * 1000; // una sala sin actividad se borra a los 7 días
const CODE_RE = /^[A-Z0-9]{4,8}$/;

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
      const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
      return stub.fetch(request);
    }
    return json({ error: 'No encontrado.' }, 404);
  },
};

const clean = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.room = null;
    ctx.blockConcurrencyWhile(async () => { this.room = (await ctx.storage.get('room')) || null; });
    // Responde "ping" con "pong" sin despertar a la sala (no consume cómputo).
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch(request) {
    const code = new URL(request.url).pathname.split('/').pop().toUpperCase();
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ code, token: null, name: null });
    return new Response(null, { status: 101, webSocket: client });
  }

  // ----- utilidades -----
  seatList() { const l = this.room && this.room.opts.layout; return l === 'duo' || l === 'circ2' ? [0, 2] : l === 'tri' || l === 'circ3' ? [0, 1, 2] : [0, 1, 2, 3]; } // lugares que juegan
  sockets() { return this.ctx.getWebSockets(); }
  att(ws) { return ws.deserializeAttachment() || {}; }
  send(ws, msg) { try { ws.send(JSON.stringify(msg)); } catch (e) {} }
  async save() {
    this.room.touched = Date.now();
    await this.ctx.storage.put('room', this.room);
  }
  seatsOf(token) { return [0, 1, 2, 3].filter(q => this.room.seats[q] && this.room.seats[q].token === token); }
  teamOf(token) { // equipo para el chat: solo con la partida empezada y en 2 contra 2
    const r = this.room;
    if (!r.started || !r.state || !r.state.teams) return null;
    const s = this.seatsOf(token);
    return s.length ? r.state.teams[s[0]] : null;
  }
  fogTeam(token) { const s = this.seatsOf(token); return s.length ? E.TEAM_OF[s[0]] : -1; }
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
      fog: o.fog, c960: o.c960, layout: o.layout || 'cross', rules: o.rules || 'polychess' };
    return r.started ? { type: 'state', state: E.fogView(r.state, this.fogTeam(token)), ...base } : { type: 'lobby', ...base };
  }
  broadcast() {
    for (const ws of this.sockets()) { const a = this.att(ws); if (a.token) this.send(ws, this.snapshot(a.token)); }
  }
  newState() {
    const r = this.room, o = r.opts;
    const st = E.newGame(r.names.slice(), { variant: o.variant, teamRule: o.teamRule, showCheck: o.showCheck,
      allowPass: o.allowPass, passLimit: o.passLimit, fog: o.variant === 'teams' && o.fog, c960: o.c960, layout: o.layout, rules: o.rules });
    st.colors = r.colors.slice();
    st.styles = r.seats.map(s => (s && STYLE_KEYS.includes(s.style)) ? s.style : 'clasico');
    return st;
  }

  // ----- mensajes -----
  async webSocketMessage(ws, data) {
    if (typeof data !== 'string' || data.length > MAX_MSG) return;
    let msg; try { msg = JSON.parse(data); } catch (e) { return; }
    if (!msg || typeof msg !== 'object') return;
    const a = this.att(ws);

    if (msg.type === 'create' || msg.type === 'hello') {
      const token = clean(msg.token, 64), name = clean(msg.name, 20) || 'Jugador';
      if (!token) return;
      if (msg.type === 'create') {
        if (this.room) { this.send(ws, { type: 'exists' }); return; }
        const o = msg.opts || {};
        const colors = Array.isArray(msg.colors) && msg.colors.length === 4 ? msg.colors.map(x => clean(x, 20)) : ['blanco', 'azul', 'negro', 'rojo'];
        const names = Array.isArray(msg.names) && msg.names.length === 4 ? msg.names.map(x => clean(x, 20) || 'Jugador') : ['Blanco', 'Azul', 'Negro', 'Rojo'];
        const variant = o.variant === 'teams' ? 'teams' : 'ffa';
        this.room = { code: a.code, admin: token, colors, names, seats: [null, null, null, null], started: false, state: null, chat: [],
          opts: { variant, teamRule: o.teamRule === 'bughouse' ? 'bughouse' : 'refuerzo', showCheck: o.showCheck !== false,
                  allowPass: !!o.allowPass, passLimit: Number.isInteger(o.passLimit) && o.passLimit >= 1 && o.passLimit <= 10 ? o.passLimit : 3,
                  fog: variant === 'teams' && !!o.fog, c960: o.c960 === 'same' || o.c960 === 'mixed' ? o.c960 : null,
                  layout: ['duo', 'tri', 'circ2', 'circ3', 'circ4'].includes(o.layout) ? o.layout : variant === 'teams' && o.layout === 'codo' ? 'codo' : 'cross',
                  rules: o.rules === 'classic' ? 'classic' : 'polychess' } };
        if (['duo', 'tri', 'circ2', 'circ3', 'circ4'].includes(this.room.opts.layout)) { this.room.opts.variant = 'ffa'; this.room.opts.fog = false; }
        if (/^circ/.test(this.room.opts.layout)) this.room.opts.rules = 'polychess'; // formatos raros: siempre Polychess (Jere)
        await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
      } else if (!this.room) { this.send(ws, { type: 'nosuch' }); return; }
      // un mismo dispositivo (token) con una sola conexión: la anterior se cierra
      for (const other of this.sockets()) {
        if (other !== ws && this.att(other).token === token) { other.serializeAttachment({ ...this.att(other), token: null }); try { other.close(4000, 'reemplazada'); } catch (e) {} }
      }
      ws.serializeAttachment({ ...a, token, name });
      this.room.seats.forEach(s => { if (s && s.token === token) s.name = name; });
      if (this.room.started && !this.room.seats.some(s => s && s.token === token)) this.send(ws, { type: 'full' });
      await this.save();
      this.broadcast();
      return;
    }

    const token = a.token, r = this.room;
    if (!token || !r) return;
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
      r.chat.push({ name: a.name, q: s.length ? s[0] : -1, text, scope, team: scope === 'team' ? this.teamOf(token) : null });
      if (r.chat.length > MAX_CHAT) r.chat.splice(0, r.chat.length - MAX_CHAT);
      changed = true;
    } else if (msg.type === 'start' && !r.started && token === r.admin) {
      if (this.seatList().some(q => !r.seats[q])) { err('Faltan jugadores.'); return; }
      r.started = true; r.state = this.newState(); changed = true;
    } else if (msg.type === 'again' && r.started && token === r.admin && E.isOver(r.state)) {
      r.state = this.newState(); changed = true;
    } else if (r.started && r.state && !E.isOver(r.state)) {
      const st = r.state, awaiting = st.awaitQueen !== null && st.awaitQueen !== undefined;
      const owns = q => r.seats[q] && r.seats[q].token === token;
      if (msg.type === 'move' && !awaiting && msg.mv) {
        if (!owns(st.turn)) { err('No es tu turno.'); return; }
        const { fr, fc, tr, tc } = msg.mv;
        const mv = E.legalMoves(st, fr, fc).find(m => m.tr === tr && m.tc === tc);
        if (!mv) { err('Jugada no válida.'); this.send(ws, this.snapshot(token)); return; }
        const promo = ['Q', 'R', 'B', 'N'].includes(msg.promo) ? msg.promo : 'Q';
        r.state = E.applyMove(st, mv, mv.promo ? promo : null); changed = true;
      } else if (msg.type === 'resign' || msg.type === 'drawOffer' || msg.type === 'drawAnswer') { // rendirse y tablas de común acuerdo
        const mine = [0, 1, 2, 3].filter(x => owns(x) && st.alive[x]);
        const q = msg.type === 'drawAnswer' ? mine.find(x => st.drawOffer && E.drawNeeded(st).includes(x) && !st.drawOffer.yes.includes(x)) : mine[0];
        if (q === undefined) return;
        const next = msg.type === 'resign' ? E.resign(st, q) : msg.type === 'drawOffer' ? E.offerDraw(st, q) : E.answerDraw(st, q, !!msg.yes);
        if (next) { r.state = next; changed = true; }
      } else if (msg.type === 'pass' && !awaiting && owns(st.turn) && E.canPass(st, st.turn)) {
        const next = E.passTurn(st); if (next) { r.state = next; changed = true; }
      } else if (msg.type === 'queen' && awaiting && owns(st.awaitQueen)) {
        const next = E.placeQueen(st, +msg.r, +msg.c); if (next) { r.state = next; changed = true; }
      }
    }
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
