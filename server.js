// Servidor de juegos en tiempo real – Spanish Languages Club 2026
const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const D = require('./data');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static(path.join(__dirname, 'public')));
app.get('/health', (_req, res) => res.send('ok'));

// ---------- utilidades ----------
const rand = (n) => Math.floor(Math.random() * n);
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, max);
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-zñ0-9 ]/g, '').replace(/\s+/g, ' ').trim();
const AVATARS = ['🦜', '🐆', '🐸', '🦋', '🐢', '🦙', '🐬', '🌺', '☕', '🌽', '🎸', '🥑', '🌞', '🍍', '🐻', '🦊'];
const NUM_F = ['', 'una', 'dos', 'tres', 'cuatro', 'cinco'];
const NUM_M = ['', 'un', 'dos', 'tres', 'cuatro', 'cinco'];

const rooms = new Map(); // code -> room

function newCode() {
  const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let c; do { c = Array.from({ length: 4 }, () => L[rand(L.length)]).join(''); } while (rooms.has(c));
  return c;
}

function makeRoom(code) {
  const room = { code, hostPid: null, players: new Map(), chat: [], game: null, topic: null, timers: [] };
  rooms.set(code, room);
  return room;
}

const HOWTO = {
  bingo: ['🎱 CÓMO SE JUEGA EL BINGO:', '1️⃣ El anfitrión canta una palabra en español (se escucha 🔊 y se ve en pantalla).', '2️⃣ Si el dibujo está en tu cartón, tócalo para marcarlo.', '3️⃣ Con una línea completa (horizontal, vertical o diagonal), presiona «¡BINGO!». 1º = 300, 2º = 200, 3º = 100 puntos.', '🇧🇷 Ouça a palavra, marque o desenho e aperte BINGO quando completar uma linha.'],
  tienda: ['🛒 CÓMO SE JUEGA LA TIENDA:', '1️⃣ Lee tu lista de compras (cada persona tiene una lista diferente).', '2️⃣ Busca los productos y usa + / − para poner la cantidad exacta.', '3️⃣ Los precios están en palabras: súmalos y escribe el total en números.', '4️⃣ Presiona «Pagar». ¡Quien termina primero gana más puntos!', '🇧🇷 Compre exatamente o que está na lista, some os preços e pague.'],
  stop: ['✋ CÓMO SE JUEGA STOP:', '1️⃣ Sale una letra. Escribe una palabra con esa letra en cada categoría.', '2️⃣ Cuando tengas todas, presiona «¡STOP!» y todos dejan de escribir.', '3️⃣ El anfitrión revisa las respuestas: 100 puntos si es única, 50 si alguien más la puso, 0 si está vacía o incorrecta.', '🇧🇷 Uma palavra com a letra para cada categoria. Quem completar tudo aperta STOP!'],
  novela: ['🎭 CÓMO SE JUEGA LA TELENOVELA:', '1️⃣ Mira tu pantalla: cada persona tiene un papel y dos frases secretas.', '2️⃣ Cuando el anfitrión diga «¡Acción!», actúen la escena en voz alta o escríbanla en el chat, usando sus frases.', '3️⃣ Al final todos votan por la mejor actuación. ¡Mucho drama! 😱', '🇧🇷 Cada um recebe um papel. Atuem a cena em espanhol e votem no melhor ator!'],
};
function howTo(room, type) { (HOWTO[type] || []).forEach((t) => pushChat(room, { sys: true, howto: true, text: t })); }

function sysMsg(room, text) { pushChat(room, { sys: true, text }); }
function pushChat(room, msg) {
  msg.id = Date.now() + Math.random(); msg.t = Date.now();
  room.chat.push(msg); if (room.chat.length > 120) room.chat.shift();
  io.to(room.code).emit('chat', msg);
}

function connected(room) { return [...room.players.values()].filter((p) => p.online); }

function ensureHost(room) {
  const h = room.players.get(room.hostPid);
  if (h && h.online) return;
  const next = connected(room)[0];
  if (next && next.pid !== room.hostPid) { room.hostPid = next.pid; sysMsg(room, `${next.name} ahora es anfitrión/a 🎙️`); }
}

function addScore(room, pid, pts) { const p = room.players.get(pid); if (p) p.score += pts; }

// ---------- vista personalizada para cada jugador ----------
function view(room, pid) {
  const g = room.game;
  const base = {
    code: room.code, me: pid, hostPid: room.hostPid, topic: room.topic,
    players: [...room.players.values()].map(({ pid, name, avatar, score, online }) => ({ pid, name, avatar, score, online })),
    game: null,
  };
  if (!g) return base;
  if (g.type === 'bingo') {
    const last = g.called[g.called.length - 1];
    base.game = {
      type: 'bingo', phase: g.phase, showWords: g.showWords,
      called: g.called.map((i) => D.BINGO_WORDS[i]), last: last != null ? D.BINGO_WORDS[last] : null,
      card: (g.cards[pid] || []).map((i) => (i < 0 ? { free: true } : { i, emoji: D.BINGO_WORDS[i].emoji, es: D.BINGO_WORDS[i].es })),
      marks: [...(g.marks[pid] || [])], winners: g.winners.map((w) => room.players.get(w)?.name || '?'),
      remaining: D.BINGO_WORDS.length - g.called.length,
    };
  } else if (g.type === 'tienda') {
    const s = g.state[pid];
    base.game = {
      type: 'tienda', phase: g.phase,
      shop: D.SHOP_ITEMS.map(({ id, emoji, one, price }) => ({ id, emoji, name: one, priceWords: D.pesos(price), price: g.showDigits ? price : null })),
      list: s ? s.list.map(({ id, qty }) => listLine(id, qty)) : [],
      budget: s ? s.budget : 0, budgetWords: s ? D.pesos(s.budget) : '',
      done: s ? s.done : false, place: s ? s.place : null,
      finished: g.finished.map((f) => ({ name: room.players.get(f.pid)?.name || '?', pts: f.pts })),
    };
  } else if (g.type === 'stop') {
    base.game = {
      type: 'stop', phase: g.phase, letter: g.letter, categories: g.categories,
      stoppedBy: g.stoppedBy ? room.players.get(g.stoppedBy)?.name : null, endsAt: g.endsAt,
      mine: g.answers[pid] || {},
      round: g.round, lastPoints: g.lastPoints,
    };
    if (g.phase === 'review' || g.phase === 'scored') {
      base.game.all = Object.entries(g.answers).map(([p, a]) => ({ pid: p, name: room.players.get(p)?.name || '?', answers: a }));
      base.game.invalid = g.invalid;
      base.game.points = g.points;
    }
  }
  else if (g.type === 'novela') {
    base.game = {
      type: 'novela', phase: g.phase, scene: g.scene, endsAt: g.endsAt,
      cast: g.order.map((p) => ({ pid: p, name: room.players.get(p)?.name || '?', role: g.cast[p].role, emoji: g.cast[p].emoji })),
      mine: g.cast[pid] || null, myVote: g.votes[pid] || null,
      votesIn: Object.keys(g.votes).length, results: g.phase === 'results' ? g.results : null,
    };
  }
  return base;
}

function listLine(id, qty) {
  const it = D.SHOP_ITEMS.find((x) => x.id === id);
  const n = (it.g === 'f' ? NUM_F : NUM_M)[qty];
  return { id, qty, emoji: it.emoji, text: `${n} ${qty === 1 ? it.one : it.many}` };
}

function broadcast(room) {
  for (const p of room.players.values()) if (p.online) io.to(p.sid).emit('state', view(room, p.pid));
}

// ---------- BINGO ----------
function startBingo(room, opts) {
  const ids = D.BINGO_WORDS.map((_, i) => i);
  const g = { type: 'bingo', phase: 'playing', called: [], cards: {}, marks: {}, winners: [], showWords: !!opts.showWords, auto: null };
  for (const pid of room.players.keys()) dealBingo(g, pid, ids);
  room.game = g;
  sysMsg(room, '🎱 ¡Empieza el BINGO! Escucha la palabra y marca el dibujo correcto.');
}
function dealBingo(g, pid, ids = D.BINGO_WORDS.map((_, i) => i)) {
  const pick = shuffle(ids).slice(0, 24);
  pick.splice(12, 0, -1); // casilla libre en el centro
  g.cards[pid] = pick; g.marks[pid] = new Set([12]);
}
function bingoCall(room) {
  const g = room.game; if (!g || g.type !== 'bingo' || g.phase !== 'playing') return;
  const left = D.BINGO_WORDS.map((_, i) => i).filter((i) => !g.called.includes(i));
  if (!left.length) { g.phase = 'over'; stopAuto(room); sysMsg(room, 'Se acabaron las palabras.'); return broadcast(room); }
  g.called.push(left[rand(left.length)]);
  io.to(room.code).emit('speak', D.BINGO_WORDS[g.called[g.called.length - 1]].es);
  broadcast(room);
}
function stopAuto(room) { const g = room.game; if (g && g.auto) { clearInterval(g.auto); g.auto = null; } }
const LINES = (() => {
  const L = [];
  for (let r = 0; r < 5; r++) L.push([0, 1, 2, 3, 4].map((c) => r * 5 + c));
  for (let c = 0; c < 5; c++) L.push([0, 1, 2, 3, 4].map((r) => r * 5 + c));
  L.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);
  return L;
})();

// ---------- LA TIENDA ----------
function startTienda(room, opts) {
  const g = { type: 'tienda', phase: 'playing', state: {}, finished: [], showDigits: !!opts.showDigits };
  for (const pid of room.players.keys()) dealTienda(g, pid);
  room.game = g;
  sysMsg(room, '🛒 ¡Abre LA TIENDA! Lee tu lista, compra exactamente eso y calcula el total.');
}
function dealTienda(g, pid) {
  const n = 3 + rand(2);
  const list = shuffle(D.SHOP_ITEMS).slice(0, n).map((it) => ({ id: it.id, qty: 1 + rand(it.price > 5000 ? 2 : 5) }));
  const total = list.reduce((s, l) => s + l.qty * D.SHOP_ITEMS.find((x) => x.id === l.id).price, 0);
  const budget = Math.ceil((total + 2000 + rand(8) * 1000) / 1000) * 1000;
  g.state[pid] = { list, total, budget, done: false, place: null, tries: 0 };
}

// ---------- STOP ----------
function startStop(room, opts) {
  const prev = room.game && room.game.type === 'stop' ? room.game : null;
  const used = prev ? prev.used : [];
  const letters = D.STOP_LETTERS.filter((l) => !used.includes(l));
  const letter = (letters.length ? letters : D.STOP_LETTERS)[rand((letters.length ? letters : D.STOP_LETTERS).length)];
  const seconds = Math.max(30, Math.min(300, Number(opts.seconds) || 120));
  const g = {
    type: 'stop', phase: 'writing', letter, categories: opts.categories?.length ? opts.categories : D.STOP_CATEGORIES,
    answers: {}, invalid: {}, points: {}, stoppedBy: null, endsAt: Date.now() + seconds * 1000,
    used: [...used, letter], round: (prev ? prev.round : 0) + 1, lastPoints: null,
  };
  for (const pid of room.players.keys()) g.answers[pid] = {};
  room.game = g;
  clearTimers(room);
  room.timers.push(setTimeout(() => stopNow(room, null), seconds * 1000));
  sysMsg(room, `✋ ¡STOP! Ronda ${g.round}: palabras que empiecen con la letra «${letter}».`);
}
function stopNow(room, byPid) {
  const g = room.game; if (!g || g.type !== 'stop' || g.phase !== 'writing') return;
  g.phase = 'stopping'; g.stoppedBy = byPid; g.endsAt = Date.now() + 3000;
  clearTimers(room);
  sysMsg(room, byPid ? `🛑 ¡${room.players.get(byPid)?.name} dijo STOP! 3 segundos…` : '⏰ ¡Se acabó el tiempo!');
  broadcast(room);
  room.timers.push(setTimeout(() => { g.phase = 'review'; broadcast(room); }, byPid ? 3000 : 500));
}
function scoreStop(room) {
  const g = room.game;
  g.points = {};
  for (const cat of g.categories) {
    const counts = {};
    const valid = (pid) => {
      const a = norm(g.answers[pid]?.[cat]);
      return a && a.startsWith(norm(g.letter)) && !g.invalid[`${pid}|${cat}`] ? a : null;
    };
    for (const pid of Object.keys(g.answers)) { const a = valid(pid); if (a) counts[a] = (counts[a] || 0) + 1; }
    for (const pid of Object.keys(g.answers)) {
      const a = valid(pid);
      const pts = !a ? 0 : counts[a] > 1 ? 50 : 100;
      g.points[pid] = g.points[pid] || {}; g.points[pid][cat] = pts;
    }
  }
  const totals = {};
  for (const [pid, byCat] of Object.entries(g.points)) {
    totals[pid] = Object.values(byCat).reduce((a, b) => a + b, 0);
    addScore(room, pid, totals[pid]);
  }
  g.lastPoints = totals;
  g.phase = 'scored';
  const best = Object.entries(totals).sort((a, b) => b[1] - a[1])[0];
  if (best) sysMsg(room, `🏆 Ronda ${g.round}: ${room.players.get(best[0])?.name} hizo ${best[1]} puntos.`);
}
// ---------- TELENOVELA ----------
function startNovela(room, opts) {
  const pids = shuffle(connected(room).map((p) => p.pid));
  const roles = shuffle(D.NOVELA_ROLES);
  const narr = roles.findIndex((r) => r.role.startsWith('El narrador'));
  if (narr > 0) roles.unshift(roles.splice(narr, 1)[0]); // siempre hay narrador/a
  const g = { type: 'novela', phase: 'casting', scene: D.NOVELA_SCENES[rand(D.NOVELA_SCENES.length)], cast: {}, order: pids, votes: {}, results: null, endsAt: null,
    minutes: Math.max(2, Math.min(15, Number(opts.minutes) || 5)) };
  pids.forEach((p, i) => castNovela(g, p, roles[i % roles.length]));
  room.game = g;
  sysMsg(room, `🎭 ¡Escena de telenovela! «${g.scene.title}». Lean su papel y sus frases secretas.`);
}
function castNovela(g, pid, role = D.NOVELA_ROLES[rand(D.NOVELA_ROLES.length)]) {
  g.cast[pid] = { ...role, lines: shuffle(D.NOVELA_LINES).slice(0, 2) };
  if (!g.order.includes(pid)) g.order.push(pid);
}
function scoreNovela(room) {
  const g = room.game; const tally = {};
  for (const v of Object.values(g.votes)) tally[v] = (tally[v] || 0) + 1;
  const rows = Object.entries(tally).sort((a, b) => b[1] - a[1]);
  g.results = rows.map(([p, n], i) => {
    const pts = n * 50 + (i === 0 ? 150 : 0);
    addScore(room, p, pts);
    return { name: room.players.get(p)?.name || '?', role: g.cast[p]?.role, votes: n, pts };
  });
  for (const p of g.order) if (!tally[p]) addScore(room, p, 30); // ¡todos actuaron!
  g.phase = 'results';
  if (g.results[0]) { sysMsg(room, `🏆 Premio India Catalina 🏆 para ${g.results[0].name} (${g.results[0].role})!`); io.to(room.code).emit('celebrate', g.results[0].name); }
}

function clearTimers(room) { room.timers.forEach(clearTimeout); room.timers = []; }

function endGame(room) { stopAuto(room); clearTimers(room); room.game = null; }

// ---------- sockets ----------
io.on('connection', (socket) => {
  let room = null; let pid = null;
  const me = () => room && room.players.get(pid);
  const isHost = () => room && room.hostPid === pid;
  let lastChat = 0;

  socket.on('join', (data, ack) => {
    const name = clean(data?.name, 20);
    pid = clean(data?.pid, 40);
    if (!name || !pid) return ack?.({ error: 'Escribe tu nombre.' });
    let code = clean(data?.code, 4).toUpperCase();
    if (data?.create) code = newCode();
    if (!code) return ack?.({ error: 'Escribe el código de la sala.' });
    room = rooms.get(code) || (data?.create ? makeRoom(code) : null);
    if (!room) return ack?.({ error: `No existe la sala ${code}.` });
    const avatar = AVATARS.includes(data?.avatar) ? data.avatar : AVATARS[rand(AVATARS.length)];
    let p = room.players.get(pid);
    const isNew = !p;
    if (!p) { p = { pid, name, avatar, score: 0 }; room.players.set(pid, p); }
    p.name = name; p.avatar = avatar; p.online = true; p.sid = socket.id;
    socket.join(code);
    if (!room.hostPid || !room.players.get(room.hostPid)?.online) { room.hostPid = pid; }
    // jugadores que llegan en mitad de un juego reciben su cartón / lista
    const g = room.game;
    if (g?.type === 'bingo' && !g.cards[pid]) dealBingo(g, pid);
    if (g?.type === 'tienda' && !g.state[pid]) dealTienda(g, pid);
    if (g?.type === 'stop' && !g.answers[pid]) g.answers[pid] = {};
    if (g?.type === 'novela' && !g.cast[pid]) castNovela(g, pid);
    ack?.({ ok: true, code, chat: room.chat });
    if (isNew) sysMsg(room, `${avatar} ¡Bienvenido/a, ${name}!`);
    broadcast(room);
  });

  socket.on('chat', (text) => {
    const p = me(); if (!p) return;
    const now = Date.now(); if (now - lastChat < 500) return; lastChat = now;
    const t = clean(text, 300); if (!t) return;
    pushChat(room, { pid, name: p.name, avatar: p.avatar, text: t });
  });

  socket.on('react', (emoji) => {
    const p = me(); if (!p) return;
    if (!['👏', '😂', '❤️', '🎉', '🔥', '🇨🇴'].includes(emoji)) return;
    io.to(room.code).emit('react', { emoji, name: p.name });
  });

  // ----- acciones del anfitrión -----
  socket.on('host', (action, opts = {}) => {
    if (!isHost()) return;
    switch (action) {
      case 'start':
        endGame(room);
        if (opts.type === 'bingo') startBingo(room, opts);
        else if (opts.type === 'tienda') startTienda(room, opts);
        else if (opts.type === 'stop') startStop(room, opts);
        else if (opts.type === 'novela') startNovela(room, opts);
        if (room.game && room.game.type !== room.lastHowTo) { howTo(room, room.game.type); room.lastHowTo = room.game.type; }
        break;
      case 'howto': if (room.game) howTo(room, room.game.type); break;
      case 'end': room.lastHowTo = null; endGame(room); sysMsg(room, 'De vuelta al salón 🏠'); break;
      case 'topic':
        room.topic = D.TALK_TOPICS[rand(D.TALK_TOPICS.length)];
        sysMsg(room, `💬 Tema de charla: ${room.topic}`); break;
      case 'falseFriend': {
        const f = D.FALSE_FRIENDS[rand(D.FALSE_FRIENDS.length)];
        room.topic = `🇧🇷↔🇨🇴 Falso amigo: «${f.es}» — ${f.tip}`;
        sysMsg(room, room.topic); break;
      }
      case 'clearTopic': room.topic = null; break;
      case 'makeHost':
        if (room.players.get(opts.pid)?.online) { room.hostPid = opts.pid; sysMsg(room, `${room.players.get(opts.pid).name} ahora es anfitrión/a 🎙️`); }
        break;
      case 'points': {
        const pts = Math.max(-500, Math.min(500, Number(opts.pts) || 0));
        if (room.players.has(opts.pid) && pts) { addScore(room, opts.pid, pts); sysMsg(room, `${pts > 0 ? '⭐' : '➖'} ${room.players.get(opts.pid).name} ${pts > 0 ? '+' : ''}${pts} puntos`); }
        break;
      }
      case 'resetScores': for (const p of room.players.values()) p.score = 0; sysMsg(room, 'Puntajes reiniciados.'); break;
      case 'kick': {
        const p = room.players.get(opts.pid);
        if (p && opts.pid !== pid) { room.players.delete(opts.pid); if (p.sid) io.to(p.sid).emit('kicked'); }
        break;
      }
      // bingo
      case 'bingoCall': bingoCall(room); return;
      case 'bingoAuto': {
        const g = room.game; if (g?.type !== 'bingo') return;
        if (g.auto) stopAuto(room);
        else { const s = Math.max(5, Math.min(30, Number(opts.seconds) || 10)); g.auto = setInterval(() => bingoCall(room), s * 1000); bingoCall(room); }
        io.to(room.code).emit('bingoAuto', !!g.auto);
        return;
      }
      // tienda
      case 'tiendaEnd': if (room.game?.type === 'tienda') { room.game.phase = 'over'; sysMsg(room, '🔒 La tienda cerró.'); } break;
      // telenovela
      case 'novelaAction': {
        const g = room.game; if (g?.type !== 'novela' || g.phase !== 'casting') return;
        g.phase = 'acting'; g.endsAt = Date.now() + g.minutes * 60000;
        clearTimers(room); room.timers.push(setTimeout(() => { if (g.phase === 'acting') { g.phase = 'voting'; broadcast(room); } }, g.minutes * 60000));
        sysMsg(room, '🎬 ¡Luces, cámara, ACCIÓN!'); break;
      }
      case 'novelaVote': { const g = room.game; if (g?.type !== 'novela' || g.phase !== 'acting') return; clearTimers(room); g.phase = 'voting'; sysMsg(room, '🗳️ ¡A votar por la mejor actuación!'); break; }
      case 'novelaResults': if (room.game?.type === 'novela' && room.game.phase === 'voting') scoreNovela(room); break;
      // stop
      case 'stopForce': stopNow(room, null); return;
      case 'stopInvalid': {
        const g = room.game; if (g?.type !== 'stop' || g.phase !== 'review') return;
        const k = `${opts.pid}|${opts.cat}`; g.invalid[k] = !g.invalid[k]; break;
      }
      case 'stopScore': if (room.game?.type === 'stop' && room.game.phase === 'review') scoreStop(room); break;
      default: return;
    }
    broadcast(room);
  });

  // ----- acciones de jugadores -----
  socket.on('bingoMark', (cell) => {
    const g = room?.game; if (g?.type !== 'bingo' || g.phase !== 'playing') return;
    const card = g.cards[pid]; const marks = g.marks[pid]; if (!card) return;
    cell = Number(cell); if (!(cell >= 0 && cell < 25) || cell === 12) return;
    if (marks.has(cell)) marks.delete(cell);
    else if (g.called.includes(card[cell])) marks.add(cell);
    else return socket.emit('toast', '🙊 ¡Esa palabra todavía no la han cantado!');
    socket.emit('state', view(room, pid));
  });
  socket.on('bingoClaim', () => {
    const g = room?.game; if (g?.type !== 'bingo' || g.phase !== 'playing') return;
    const marks = g.marks[pid]; const card = g.cards[pid]; if (!card) return;
    const ok = LINES.some((line) => line.every((c) => c === 12 || (marks.has(c) && g.called.includes(card[c]))));
    if (!ok) { socket.emit('toast', '❌ Todavía no tienes una línea completa.'); return; }
    if (g.winners.includes(pid)) return;
    g.winners.push(pid);
    const pts = [300, 200, 100][g.winners.length - 1] || 50;
    addScore(room, pid, pts);
    sysMsg(room, `🎉 ¡BINGO de ${me().name}! +${pts} puntos`);
    io.to(room.code).emit('celebrate', me().name);
    if (g.winners.length >= 3) { g.phase = 'over'; stopAuto(room); }
    broadcast(room);
  });

  socket.on('tiendaBuy', (cart, total) => {
    const g = room?.game; if (g?.type !== 'tienda' || g.phase !== 'playing') return;
    const s = g.state[pid]; if (!s || s.done) return;
    s.tries++;
    const want = Object.fromEntries(s.list.map((l) => [l.id, l.qty]));
    const got = {}; for (const [id, q] of Object.entries(cart || {})) { const n = Math.floor(Number(q)); if (n > 0) got[id] = n; }
    const sameCart = Object.keys(want).length === Object.keys(got).length && Object.entries(want).every(([id, q]) => got[id] === q);
    if (!sameCart) {
      const missing = s.list.filter((l) => got[l.id] !== l.qty).length;
      const extra = Object.keys(got).filter((id) => !want[id]).length;
      return socket.emit('toast', `🧺 Tu canasta no coincide con la lista${missing ? ` (${missing} producto(s) con cantidad incorrecta)` : ''}${extra ? ` (${extra} producto(s) que no están en la lista)` : ''}.`);
    }
    if (Number(total) !== s.total) return socket.emit('toast', `🧮 La canasta está bien, pero el total no es ${Number(total) || 0}. ¡Suma otra vez!`);
    s.done = true; s.place = g.finished.length + 1;
    const pts = Math.max(50, [300, 220, 160, 120, 100][s.place - 1] || 80) - Math.min(40, (s.tries - 1) * 10);
    g.finished.push({ pid, pts }); addScore(room, pid, pts);
    sysMsg(room, `🛍️ ${me().name} pagó ${D.pesos(s.total)} y terminó de ${s.place}º (+${pts}). Vueltas: ${D.pesos(s.budget - s.total)}.`);
    if (connected(room).every((p) => g.state[p.pid]?.done)) { g.phase = 'over'; sysMsg(room, '✅ ¡Todos terminaron sus compras!'); }
    broadcast(room);
  });

  socket.on('stopAnswer', (cat, text) => {
    const g = room?.game; if (g?.type !== 'stop' || g.phase !== 'writing') return;
    if (!g.categories.includes(cat)) return;
    g.answers[pid] = g.answers[pid] || {}; g.answers[pid][cat] = clean(text, 40);
  });
  socket.on('stopPress', (answers) => {
    const g = room?.game; if (g?.type !== 'stop' || g.phase !== 'writing') return;
    if (answers && typeof answers === 'object') for (const c of g.categories) if (answers[c] != null) g.answers[pid][c] = clean(answers[c], 40);
    const a = g.answers[pid] || {};
    const allOk = g.categories.every((c) => norm(a[c]).startsWith(norm(g.letter)));
    if (!allOk) return socket.emit('toast', `✍️ Para decir STOP necesitas todas las categorías con la letra «${g.letter}».`);
    stopNow(room, pid);
  });

  socket.on('novelaVote', (target) => {
    const g = room?.game; if (g?.type !== 'novela' || g.phase !== 'voting') return;
    if (target === pid) return socket.emit('toast', '😅 ¡No puedes votar por ti!');
    if (!g.cast[target]) return;
    g.votes[pid] = target; broadcast(room);
  });

  socket.on('disconnect', () => {
    const p = me(); if (!p || p.sid !== socket.id) return;
    p.online = false;
    ensureHost(room);
    broadcast(room);
    if (!connected(room).length) {
      const r = room;
      setTimeout(() => { if (!connected(r).length) { endGame(r); rooms.delete(r.code); } }, 30 * 60 * 1000);
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`🎉 Juegos del Spanish Club en http://localhost:${PORT}`));
