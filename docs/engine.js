/* Motor del juego. Corre en el navegador de quien creó la sala (o de quien lo reemplace)
   y reparte el estado a todos por Supabase Realtime. */
(function (root) {
  const D = root.D || (typeof require !== 'undefined' ? require('./data.js') : null);

  const rand = (n) => Math.floor(Math.random() * n);
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, max);
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-zñ0-9 ]/g, '').replace(/\s+/g, ' ').trim();
  const AVATAR_RE = /^s[0-5]h[0-6]c[0-5]e[0-2]t[0-5]a[0-5]$/;
  const randomAvatar = () => `s${rand(6)}h${rand(7)}c${rand(6)}e${rand(3)}t${rand(6)}a0`;
  const NUM_F = ['', 'una', 'dos', 'tres', 'cuatro', 'cinco'];
  const NUM_M = ['', 'un', 'dos', 'tres', 'cuatro', 'cinco'];
  const LINES = (() => {
    const L = [];
    for (let r = 0; r < 5; r++) L.push([0, 1, 2, 3, 4].map((c) => r * 5 + c));
    for (let c = 0; c < 5; c++) L.push([0, 1, 2, 3, 4].map((r) => r * 5 + c));
    L.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);
    return L;
  })();
  const HOWTO = {
    bingo: ['🎱 CÓMO SE JUEGA EL BINGO:', '1️⃣ El anfitrión canta una palabra en español (se escucha 🔊 y se ve en pantalla).', '2️⃣ Si el dibujo está en tu cartón, tócalo para marcarlo.', '3️⃣ Con una línea completa (horizontal, vertical o diagonal), presiona «¡BINGO!». 1º = 300, 2º = 200, 3º = 100 puntos.', '🇧🇷 Ouça a palavra, marque o desenho e aperte BINGO quando completar uma linha.'],
    tienda: ['🛒 CÓMO SE JUEGA LA TIENDA:', '1️⃣ Lee tu lista de compras (cada persona tiene una lista diferente).', '2️⃣ Busca los productos y usa + / − para poner la cantidad exacta.', '3️⃣ Los precios están en palabras: súmalos y escribe el total en números.', '4️⃣ Presiona «Pagar». ¡Quien termina primero gana más puntos!', '🇧🇷 Compre exatamente o que está na lista, some os preços e pague.'],
    stop: ['✋ CÓMO SE JUEGA STOP:', '1️⃣ Sale una letra. Escribe una palabra con esa letra en cada categoría.', '2️⃣ Cuando tengas todas, presiona «¡STOP!» y todos dejan de escribir.', '3️⃣ El anfitrión revisa las respuestas: 100 puntos si es única, 50 si alguien más la puso, 0 si está vacía o incorrecta.', '🇧🇷 Uma palavra com a letra para cada categoria. Quem completar tudo aperta STOP!'],
    novela: ['🎭 CÓMO SE JUEGA LA TELENOVELA:', '1️⃣ Mira tu pantalla: cada persona tiene un papel y dos frases secretas.', '2️⃣ Cuando el anfitrión diga «¡Acción!», actúen la escena en voz alta o escríbanla en el chat, usando sus frases.', '3️⃣ Al final todos votan por la mejor actuación. ¡Mucho drama! 😱', '🇧🇷 Cada um recebe um papel. Atuem a cena em espanhol e votem no melhor ator!'],
  };

  /**
   * @param {string} code  código de la sala
   * @param {(to:string, ev:string, payload:any)=>void} send  to = pid o '*'
   * @param {object} [snapshot] estado guardado para continuar una sala
   */
  function createEngine(code, send, snapshot, selfPid) {
    const room = snapshot ? JSON.parse(JSON.stringify(snapshot)) : { code, hostPid: null, players: {}, chat: [], game: null, topic: null, lastHowTo: null, podium: null };
    room.code = code;
    const rt = { timers: [], auto: null }; // cosas que no se guardan
    let dirty = false;
    let lastChat = {}, lastReact = {};

    const P = (pid) => room.players[pid];
    const connected = () => Object.values(room.players).filter((p) => p.online);
    const toAll = (ev, x) => send('*', ev, x);
    const toOne = (pid, ev, x) => send(pid, ev, x);

    function pushChat(msg) {
      msg.id = Date.now() + Math.random(); msg.t = Date.now();
      room.chat.push(msg); if (room.chat.length > 120) room.chat.shift();
      toAll('chat', msg);
    }
    const sysMsg = (text) => pushChat({ sys: true, text });
    const howTo = (type) => {
      const r = HOWTO[type]; if (!r) return;
      const clean = (t) => t.replace(/^\S+\s/, ''); // quita el emoji inicial (1️⃣, 🇧🇷…)
      pushChat({ sys: true, card: 'rules', title: clean(r[0]).replace(/:$/, ''), steps: r.slice(1, -1).map(clean), pt: clean(r[r.length - 1]), text: r.join(' ') });
    };
    const addScore = (pid, pts) => { const p = P(pid); if (p) p.score += pts; };

    function ensureHost() {
      const h = P(room.hostPid);
      if (h && h.online) return;
      // quien corre el motor tiene la app abierta: es el mejor reemplazo
      const next = (P(selfPid)?.online && P(selfPid)) || connected()[0];
      if (next && next.pid !== room.hostPid) { room.hostPid = next.pid; sysMsg(`${next.name} ahora es anfitrión/a 🎙️`); }
    }

    // ---------- vista personalizada ----------
    function view(pid) {
      const g = room.game;
      const base = {
        code: room.code, me: pid, hostPid: room.hostPid, topic: room.topic, podium: room.podium || null, gameId: room.game?.id || null,
        players: Object.values(room.players).map(({ pid, name, avatar, score, online }) => ({ pid, name, avatar, score, online: !!online })),
        game: null,
      };
      if (!g) return base;
      if (g.type === 'bingo') {
        const last = g.called[g.called.length - 1];
        base.game = {
          type: 'bingo', phase: g.phase, showWords: g.showWords, auto: !!rt.auto, full: !!g.full, maxWinners: g.maxWinners || 3,
          called: g.called.map((i) => D.BINGO_WORDS[i]), last: last != null ? D.BINGO_WORDS[last] : null,
          card: g.cards[pid] || [],
          marks: g.marks[pid] || [], winners: g.winners.map((w) => P(w)?.name || '?'),
          remaining: D.BINGO_WORDS.length - g.called.length,
        };
      } else if (g.type === 'tienda') {
        const s = g.state[pid];
        base.game = {
          type: 'tienda', phase: g.phase, showDigits: g.showDigits,
          list: s ? s.list.map(({ id, qty }) => listLine(id, qty)) : [],
          budget: s ? s.budget : 0, budgetWords: s ? D.pesos(s.budget) : '',
          done: s ? s.done : false, place: s ? s.place : null,
          finished: g.finished.map((f) => ({ name: P(f.pid)?.name || '?', pts: f.pts })),
        };
      } else if (g.type === 'stop') {
        base.game = {
          type: 'stop', phase: g.phase, letter: g.letter, categories: g.categories,
          stoppedBy: g.stoppedBy ? P(g.stoppedBy)?.name : null, endsAt: g.endsAt,
          mine: g.answers[pid] || {}, round: g.round, lastPoints: g.lastPoints,
          pickLetter: g.opts?.letterMode === 'elegir', used: g.used,
        };
        if (g.phase === 'review' || g.phase === 'scored') {
          base.game.all = Object.entries(g.answers).map(([p, a]) => ({ pid: p, name: P(p)?.name || '?', answers: a }));
          base.game.invalid = g.invalid; base.game.points = g.points;
        }
      } else if (g.type === 'novela') {
        base.game = {
          type: 'novela', phase: g.phase, scene: g.scene, endsAt: g.endsAt,
          cast: g.order.filter((p) => g.cast[p]).map((p) => ({ pid: p, name: P(p)?.name || '?', role: g.cast[p].role, emoji: g.cast[p].emoji })),
          mine: g.cast[pid] || null, myVote: g.votes[pid] || null,
          votesIn: Object.keys(g.votes).length, results: g.phase === 'results' ? g.results : null,
        };
      }
      if (base.game) { base.game.round = g.round || 1; base.game.totalRounds = g.totalRounds || 1; }
      return base;
    }
    function listLine(id, qty) {
      const it = D.SHOP_ITEMS.find((x) => x.id === id);
      const n = (it.g === 'f' ? NUM_F : NUM_M)[qty];
      return { id, qty, emoji: it.emoji, text: `${n} ${qty === 1 ? it.one : it.many}` };
    }
    // Un solo mensaje con la vista de cada jugador (agrupado para no saturar la red)
    // Para muchos jugadores: la parte privada (cartón, lista, papel) solo se manda
    // a quien le cambió, y los cambios solo privados se agrupan cada 2,5 s.
    let lastPer = {}, lastShared = '', privTimer = null;
    const PRIVATE = ['card', 'marks', 'list', 'budget', 'budgetWords', 'done', 'place', 'mine', 'myVote'];
    function broadcast() {
      if (dirty) return; dirty = true;
      setTimeout(() => flushViews(false), 30);
    }
    function flushViews(force) {
      dirty = false;
      let shared = null; const per = {};
      for (const p of Object.values(room.players)) {
        if (!p.online) continue;
        const v = view(p.pid); const mine = {};
        if (v.game) for (const k of PRIVATE) if (k in v.game) { mine[k] = v.game[k]; delete v.game[k]; }
        if (!shared) { delete v.me; shared = v; }
        const j = JSON.stringify(mine);
        if (lastPer[p.pid] !== j) per[p.pid] = mine;
      }
      if (!shared) return;
      const sj = JSON.stringify(shared);
      const sharedChanged = sj !== lastShared;
      if (!sharedChanged && !Object.keys(per).length) return;
      if (!sharedChanged && !force) {
        if (!privTimer) privTimer = setTimeout(() => { privTimer = null; flushViews(true); }, 2500);
        return;
      }
      clearTimeout(privTimer); privTimer = null;
      for (const k in per) lastPer[k] = JSON.stringify(per[k]);
      lastShared = sj;
      toAll('views', sharedChanged ? { shared, per } : { per });
    }

    // ---------- BINGO ----------
    function startBingo(opts) {
      const g = { type: 'bingo', phase: 'playing', called: [], cards: {}, marks: {}, winners: [], showWords: !!opts.showWords,
        maxWinners: Math.max(1, Math.min(3, Number(opts.winners) || 3)), full: opts.mode === 'lleno' };
      room.game = g;
      for (const pid of Object.keys(room.players)) dealBingo(g, pid);
      sysMsg(`🎱 ¡Empieza el BINGO${g.full ? ' (cartón lleno)' : ''}! Escucha la palabra y marca el dibujo correcto.`);
    }
    function dealBingo(g, pid) {
      const pick = shuffle(D.BINGO_WORDS.map((_, i) => i)).slice(0, 24);
      pick.splice(12, 0, -1);
      g.cards[pid] = pick; g.marks[pid] = [12];
    }
    function bingoCall() {
      const g = room.game; if (!g || g.type !== 'bingo' || g.phase !== 'playing') return;
      const left = D.BINGO_WORDS.map((_, i) => i).filter((i) => !g.called.includes(i));
      if (!left.length) { g.phase = 'over'; stopAuto(); sysMsg('Se acabaron las palabras.'); return broadcast(); }
      g.called.push(left[rand(left.length)]);
      toAll('speak', D.BINGO_WORDS[g.called[g.called.length - 1]].es);
      broadcast();
    }
    function stopAuto() { if (rt.auto) { clearInterval(rt.auto); rt.auto = null; } }

    // ---------- TIENDA ----------
    function startTienda(opts) {
      const g = { type: 'tienda', phase: 'playing', state: {}, finished: [], showDigits: !!opts.showDigits };
      room.game = g;
      for (const pid of Object.keys(room.players)) dealTienda(g, pid);
      sysMsg('🛒 ¡Abre LA TIENDA! Lee tu lista, compra exactamente eso y calcula el total.');
    }
    function dealTienda(g, pid) {
      const n = 3 + rand(2);
      const list = shuffle(D.SHOP_ITEMS).slice(0, n).map((it) => ({ id: it.id, qty: 1 + rand(it.price > 5000 ? 2 : 5) }));
      const total = list.reduce((s, l) => s + l.qty * D.SHOP_ITEMS.find((x) => x.id === l.id).price, 0);
      const budget = Math.ceil((total + 2000 + rand(8) * 1000) / 1000) * 1000;
      g.state[pid] = { list, total, budget, done: false, place: null, tries: 0 };
    }

    // ---------- STOP ----------
    function startStop(opts, prev) {
      const used = prev ? prev.used : [];
      const pool = D.STOP_LETTERS.filter((l) => !used.includes(l));
      const letters = pool.length ? pool : D.STOP_LETTERS;
      const chosen = String(opts.letter || '').toUpperCase();
      const letter = /^[A-ZÑ]$/.test(chosen) && !used.includes(chosen) ? chosen : letters[rand(letters.length)];
      const seconds = Math.max(30, Math.min(300, Number(opts.seconds) || 120));
      const g = {
        type: 'stop', phase: 'writing', letter, categories: D.STOP_CATEGORIES,
        answers: {}, invalid: {}, points: {}, stoppedBy: null, endsAt: Date.now() + seconds * 1000,
        used: [...used, letter], lastPoints: null,
      };
      for (const pid of Object.keys(room.players)) g.answers[pid] = {};
      room.game = g;
      armStopTimer();
      
    }
    function armStopTimer() {
      const g = room.game; clearTimers();
      rt.timers.push(setTimeout(() => stopNow(null), Math.max(0, g.endsAt - Date.now())));
    }
    function stopNow(byPid) {
      const g = room.game; if (!g || g.type !== 'stop' || g.phase !== 'writing') return;
      g.phase = 'stopping'; g.stoppedBy = byPid; g.endsAt = Date.now() + 4000;
      clearTimers();
      sysMsg(byPid ? `🛑 ¡${P(byPid)?.name} dijo STOP! 3 segundos…` : '⏰ ¡Se acabó el tiempo!');
      broadcast();
      rt.timers.push(setTimeout(() => { g.phase = 'review'; broadcast(); }, 4000));
    }
    function scoreStop() {
      const g = room.game; g.points = {};
      for (const cat of g.categories) {
        const counts = {};
        const valid = (pid) => {
          const a = norm(g.answers[pid]?.[cat]);
          return a && a.startsWith(norm(g.letter)) && !g.invalid[`${pid}|${cat}`] ? a : null;
        };
        for (const pid of Object.keys(g.answers)) { const a = valid(pid); if (a) counts[a] = (counts[a] || 0) + 1; }
        for (const pid of Object.keys(g.answers)) {
          const a = valid(pid);
          g.points[pid] = g.points[pid] || {}; g.points[pid][cat] = !a ? 0 : counts[a] > 1 ? 50 : 100;
        }
      }
      const totals = {};
      for (const [pid, byCat] of Object.entries(g.points)) { totals[pid] = Object.values(byCat).reduce((a, b) => a + b, 0); addScore(pid, totals[pid]); }
      g.lastPoints = totals; g.phase = 'scored';
      const best = Object.entries(totals).sort((a, b) => b[1] - a[1])[0];
      if (best) sysMsg(`🏆 Ronda ${g.round}: ${P(best[0])?.name} hizo ${best[1]} puntos.`);
    }

    // ---------- TELENOVELA ----------
    function startNovela(opts) {
      const pids = shuffle(connected().map((p) => p.pid));
      const roles = shuffle(D.NOVELA_ROLES);
      const narr = roles.findIndex((r) => r.role.startsWith('El narrador'));
      if (narr > 0) roles.unshift(roles.splice(narr, 1)[0]);
      const g = { type: 'novela', phase: 'casting', scene: D.NOVELA_SCENES[rand(D.NOVELA_SCENES.length)], cast: {}, order: [], votes: {}, results: null, endsAt: null,
        minutes: Math.max(2, Math.min(15, Number(opts.minutes) || 5)) };
      pids.forEach((p, i) => castNovela(g, p, roles[i % roles.length]));
      room.game = g;
      sysMsg(`🎭 ¡Escena de telenovela! «${g.scene.title}». Lean su papel y sus frases secretas.`);
    }
    function castNovela(g, pid, role = D.NOVELA_ROLES[rand(D.NOVELA_ROLES.length)]) {
      g.cast[pid] = { ...role, lines: shuffle(D.NOVELA_LINES).slice(0, 2) };
      if (!g.order.includes(pid)) g.order.push(pid);
    }
    function armNovelaTimer() {
      const g = room.game; clearTimers();
      rt.timers.push(setTimeout(() => { if (g.phase === 'acting') { g.phase = 'voting'; broadcast(); } }, Math.max(0, g.endsAt - Date.now())));
    }
    function scoreNovela() {
      const g = room.game; const tally = {};
      for (const v of Object.values(g.votes)) tally[v] = (tally[v] || 0) + 1;
      const rows = Object.entries(tally).sort((a, b) => b[1] - a[1]);
      const top = rows.length ? rows[0][1] : 0;
      g.results = rows.map(([p, n]) => {
        const pts = n * 50 + (n === top ? 150 : 0); // empate: todos los primeros ganan el premio
        addScore(p, pts);
        return { name: P(p)?.name || '?', role: g.cast[p]?.role, votes: n, pts };
      });
      for (const p of g.order) if (!tally[p]) addScore(p, 30);
      g.phase = 'results';
      const winners = g.results.filter((r) => r.votes === top);
      if (winners.length) { sysMsg(`🏆 ¡Premio a la mejor actuación para ${winners.map((w) => `${w.name} (${w.role})`).join(' y ')}!`); toAll('celebrate', winners[0].name); }
    }

    const TITLES = { bingo: '🎱 Bingo', tienda: '🛒 La Tienda', stop: '✋ Stop', novela: '🎭 Telenovela' };
    function showResults() {
      const g = room.game; if (!g) return;
      if (g.type === 'stop' && g.phase === 'review') scoreStop();
      const base = g.startScores || {};
      const rows = Object.values(room.players)
        .map((p) => ({ name: p.name, avatar: p.avatar, gained: p.score - (base[p.pid] ?? 0), total: p.score }))
        .sort((a, b) => b.gained - a.gained || b.total - a.total);
      room.podium = { title: TITLES[g.type] || 'Juego', rounds: g.round || 1, rows };
      endGame();
      const w = rows[0];
      sysMsg(w && w.gained > 0 ? `🏆 Resultados de ${room.podium.title}: ¡ganó ${w.name} con ${w.gained} puntos!` : `🏆 Resultados de ${room.podium.title}`);
      if (w && w.gained > 0) toAll('celebrate', w.name);
    }

    function clearTimers() { rt.timers.forEach(clearTimeout); rt.timers = []; }
    function endGame() { stopAuto(); clearTimers(); room.game = null; }

    // ---------- acciones ----------
    const isHost = (pid) => room.hostPid === pid;

    function handle(pid, ev, args, ack) {
      args = args || [];
      const me = P(pid);
      if (ev === 'join') return join(pid, args[0] || {}, ack);
      if (!me) return; // aún no se ha unido
      switch (ev) {
        case 'chat': {
          const now = Date.now(); if (now - (lastChat[pid] || 0) < 500) return; lastChat[pid] = now;
          const t = clean(args[0], 300); if (t) pushChat({ pid, name: me.name, avatar: me.avatar, text: t });
          return;
        }
        case 'react':
          if (Date.now() - (lastReact[pid] || 0) < 1500) return; lastReact[pid] = Date.now();
          if (['👏', '😂', '❤️', '🎉', '🔥', '🇨🇴', '🇧🇷', '🇦🇷', '🇲🇽', '🇧🇴', '🇵🇪'].includes(args[0])) toAll('react', { emoji: args[0], name: me.name });
          return;
        case 'host': if (isHost(pid)) hostAction(pid, args[0], args[1] || {}); return;
        case 'bingoMark': return bingoMark(pid, args[0]);
        case 'bingoClaim': return bingoClaim(pid);
        case 'tiendaBuy': return tiendaBuy(pid, args[0], args[1]);
        case 'stopAnswer': {
          const g = room.game; if (g?.type !== 'stop' || g.phase !== 'writing' || !g.categories.includes(args[0])) return;
          g.answers[pid] = g.answers[pid] || {}; g.answers[pid][args[0]] = clean(args[1], 40); return;
        }
        case 'stopAnswers': {
          const g = room.game; if (g?.type !== 'stop' || (g.phase !== 'writing' && g.phase !== 'stopping')) return;
          const a = args[0]; if (!a || typeof a !== 'object') return;
          g.answers[pid] = g.answers[pid] || {};
          for (const c of g.categories) if (a[c] != null) g.answers[pid][c] = clean(a[c], 40);
          return;
        }
        case 'stopPress': {
          const g = room.game; if (g?.type !== 'stop' || g.phase !== 'writing') return;
          const answers = args[0];
          g.answers[pid] = g.answers[pid] || {};
          if (answers && typeof answers === 'object') for (const c of g.categories) if (answers[c] != null) g.answers[pid][c] = clean(answers[c], 40);
          const a = g.answers[pid];
          if (!g.categories.every((c) => norm(a[c]).startsWith(norm(g.letter)))) return toOne(pid, 'toast', `✍️ Para decir STOP necesitas todas las categorías con la letra «${g.letter}».`);
          return stopNow(pid);
        }
        case 'novelaVote': {
          const g = room.game; if (g?.type !== 'novela' || g.phase !== 'voting') return;
          if (args[0] === pid) return toOne(pid, 'toast', '😅 ¡No puedes votar por ti!');
          if (!g.cast[args[0]]) return;
          g.votes[pid] = args[0]; return broadcast();
        }
      }
    }

    function join(pid, data, ack) {
      const name = clean(data.name, 20);
      pid = clean(pid, 40);
      if (!name || !pid) return ack?.({ error: 'Escribe tu nombre.' });
      const avatar = AVATAR_RE.test(data.avatar || '') ? data.avatar : randomAvatar();
      let p = P(pid); const isNew = !p;
      if (!p) { p = { pid, name, avatar, score: 0 }; room.players[pid] = p; }
      p.name = name; p.avatar = avatar; p.online = true;
      delete lastPer[pid];
      if (!room.creatorPid) room.creatorPid = pid;
      // quien creó la sala recupera el rol de anfitrión al volver
      if (!room.hostPid || !P(room.hostPid)?.online || pid === room.creatorPid) room.hostPid = pid;
      const g = room.game;
      if (g && g.startScores && !(pid in g.startScores)) g.startScores[pid] = p.score;
      if (g?.type === 'bingo' && !g.cards[pid]) dealBingo(g, pid);
      if (g?.type === 'tienda' && !g.state[pid]) dealTienda(g, pid);
      if (g?.type === 'stop' && !g.answers[pid]) g.answers[pid] = {};
      if (g?.type === 'novela' && !g.cast[pid] && g.phase === 'casting') castNovela(g, pid);
      ack?.({ ok: true, code: room.code, chat: room.chat.slice(-30) });
      if (isNew && connected().length <= 25) sysMsg(`¡Bienvenido/a, ${name}! 👋`);
      broadcast();
    }

    function hostAction(pid, action, opts) {
      switch (action) {
        case 'start':
        case 'next': {
          // "next" = siguiente ronda del mismo juego, con las mismas opciones
          const prev = action === 'next' ? room.game : null;
          if (action === 'next' && !prev?.opts) return;
          if (prev && prev.type === 'stop' && prev.phase === 'review') scoreStop();
          const o = prev ? prev.opts : { ...opts, rounds: Math.max(1, Math.min(10, Number(opts.rounds) || 1)) };
          const type = prev ? prev.type : opts.type;
          endGame();
          if (type === 'bingo') startBingo(o);
          else if (type === 'tienda') startTienda(o);
          else if (type === 'stop') startStop({ ...o, letter: opts.letter }, prev);
          else if (type === 'novela') startNovela(o);
          if (!room.game) return;
          const g = room.game;
          room.podium = null;
          g.id = Date.now(); g.opts = o; g.type = type;
          g.round = prev ? prev.round + 1 : 1; g.totalRounds = o.rounds;
          g.startScores = prev ? prev.startScores : Object.fromEntries(Object.values(room.players).map((p) => [p.pid, p.score]));
          if (type === 'stop') sysMsg(`✋ ¡STOP! Ronda ${g.round} de ${g.totalRounds}: palabras que empiecen con la letra «${g.letter}».`);
          else if (g.totalRounds > 1) sysMsg(`Ronda ${g.round} de ${g.totalRounds}`);
          if (type !== room.lastHowTo) { howTo(type); room.lastHowTo = type; }
          break;
        }
        case 'results': showResults(); break;
        case 'howto': if (room.game) howTo(room.game.type); break;
        case 'end': room.lastHowTo = null; room.podium = null; endGame(); sysMsg('De vuelta al salón 🏠'); break;
        case 'topic': room.topic = { kind: 'Tema de charla', text: D.TALK_TOPICS[rand(D.TALK_TOPICS.length)] }; pushChat({ sys: true, card: 'topic', title: 'Tema de charla', text: room.topic.text }); break;
        case 'falseFriend': {
          const f = D.FALSE_FRIENDS[rand(D.FALSE_FRIENDS.length)];
          room.topic = { kind: 'Falso amigo', text: `«${f.es}»: ${f.tip}` }; pushChat({ sys: true, card: 'friend', title: `Falso amigo: «${f.es}»`, text: f.tip }); break;
        }
        case 'clearTopic': room.topic = null; break;
        case 'makeHost':
          if (P(opts.pid)?.online) { room.hostPid = opts.pid; sysMsg(`${P(opts.pid).name} ahora es anfitrión/a 🎙️`); }
          break;
        case 'points': {
          const pts = Math.max(-500, Math.min(500, Number(opts.pts) || 0));
          if (P(opts.pid) && pts) { addScore(opts.pid, pts); sysMsg(`${pts > 0 ? '⭐' : '➖'} ${P(opts.pid).name} ${pts > 0 ? '+' : ''}${pts} puntos`); }
          break;
        }
        case 'resetScores': Object.values(room.players).forEach((p) => (p.score = 0)); sysMsg('Puntajes reiniciados.'); break;
        case 'kick':
          if (P(opts.pid) && opts.pid !== pid) { delete room.players[opts.pid]; toOne(opts.pid, 'kicked'); }
          break;
        case 'bingoCall': bingoCall(); return;
        case 'bingoAuto': {
          if (room.game?.type !== 'bingo') return;
          if (rt.auto) stopAuto();
          else { const s = Math.max(5, Math.min(30, Number(opts.seconds) || 10)); rt.auto = setInterval(bingoCall, s * 1000); bingoCall(); }
          break;
        }
        case 'tiendaEnd': if (room.game?.type === 'tienda') { room.game.phase = 'over'; sysMsg('🔒 La tienda cerró.'); } break;
        case 'novelaAction': {
          const g = room.game; if (g?.type !== 'novela' || g.phase !== 'casting') return;
          g.phase = 'acting'; g.endsAt = Date.now() + g.minutes * 60000; armNovelaTimer();
          sysMsg('🎬 ¡Luces, cámara, ACCIÓN!'); break;
        }
        case 'novelaVote': { const g = room.game; if (g?.type !== 'novela' || g.phase !== 'acting') return; clearTimers(); g.phase = 'voting'; sysMsg('🗳️ ¡A votar por la mejor actuación!'); break; }
        case 'novelaResults': if (room.game?.type === 'novela' && room.game.phase === 'voting') scoreNovela(); break;
        case 'stopForce': stopNow(null); return;
        case 'stopInvalid': {
          const g = room.game; if (g?.type !== 'stop' || g.phase !== 'review') return;
          const k = `${opts.pid}|${opts.cat}`; g.invalid[k] = !g.invalid[k]; break;
        }
        case 'stopScore': if (room.game?.type === 'stop' && room.game.phase === 'review') scoreStop(); break;
        default: return;
      }
      broadcast();
    }

    function bingoMark(pid, cell) {
      const g = room.game; if (g?.type !== 'bingo' || g.phase !== 'playing') return;
      const card = g.cards[pid]; const marks = g.marks[pid]; if (!card) return;
      cell = Number(cell); if (!(cell >= 0 && cell < 25) || cell === 12) return;
      if (marks.includes(cell)) return; // tocar dos veces no desmarca
      if (g.called.includes(card[cell])) marks.push(cell);
      else return toOne(pid, 'toast', '🙊 ¡Esa palabra todavía no la han cantado!');
      broadcast();
    }
    function bingoClaim(pid) {
      const g = room.game; if (g?.type !== 'bingo' || g.phase !== 'playing') return;
      const marks = g.marks[pid]; const card = g.cards[pid]; if (!card) return;
      const hit = (c) => c === 12 || (marks.includes(c) && g.called.includes(card[c]));
      const ok = g.full ? card.every((_, c) => hit(c)) : LINES.some((line) => line.every(hit));
      if (!ok) return toOne(pid, 'toast', g.full ? '❌ Para este bingo necesitas el cartón lleno.' : '❌ Todavía no tienes una línea completa.');
      if (g.winners.includes(pid)) return;
      g.winners.push(pid);
      const pts = [300, 200, 100][g.winners.length - 1] || 50;
      addScore(pid, pts);
      sysMsg(`🎉 ¡BINGO de ${P(pid).name}! +${pts} puntos`);
      toAll('celebrate', P(pid).name);
      if (g.winners.length >= (g.maxWinners || 3)) { g.phase = 'over'; stopAuto(); sysMsg('🏁 Bingo terminado.'); }
      broadcast();
    }
    function tiendaBuy(pid, cart, total) {
      const g = room.game; if (g?.type !== 'tienda' || g.phase !== 'playing') return;
      const s = g.state[pid]; if (!s || s.done) return;
      s.tries++;
      const want = Object.fromEntries(s.list.map((l) => [l.id, l.qty]));
      const got = {}; for (const [id, q] of Object.entries(cart || {})) { const n = Math.floor(Number(q)); if (n > 0) got[id] = n; }
      const same = Object.keys(want).length === Object.keys(got).length && Object.entries(want).every(([id, q]) => got[id] === q);
      if (!same) {
        const missing = s.list.filter((l) => got[l.id] !== l.qty).length;
        const extra = Object.keys(got).filter((id) => !want[id]).length;
        return toOne(pid, 'toast', `🧺 Tu canasta no coincide con la lista${missing ? ` (${missing} producto(s) con cantidad incorrecta)` : ''}${extra ? ` (${extra} producto(s) que no están en la lista)` : ''}.`);
      }
      if (Number(total) !== s.total) return toOne(pid, 'toast', `🧮 La canasta está bien, pero el total no es ${Number(total) || 0}. ¡Suma otra vez!`);
      s.done = true; s.place = g.finished.length + 1;
      const pts = Math.max(50, ([300, 220, 160, 120, 100][s.place - 1] || 80) - Math.min(40, (s.tries - 1) * 10));
      g.finished.push({ pid, pts }); addScore(pid, pts);
      sysMsg(`🛍️ ${P(pid).name} pagó ${D.pesos(s.total)} y terminó de ${s.place}º (+${pts}). Vueltas: ${D.pesos(s.budget - s.total)}.`);
      if (connected().every((p) => g.state[p.pid]?.done)) { g.phase = 'over'; sysMsg('✅ ¡Todos terminaron sus compras!'); }
      broadcast();
    }

    // Lista de quién está conectado (viene de Supabase Presence)
    function presence(onlinePids) {
      const set = new Set(onlinePids); let changed = false;
      for (const p of Object.values(room.players)) {
        const on = set.has(p.pid);
        if (!!p.online !== on) { p.online = on; changed = true; }
      }
      if (changed) { ensureHost(); broadcast(); }
    }

    // Al continuar desde una copia guardada, vuelve a armar los temporizadores
    if (snapshot && room.game) {
      const g = room.game;
      if (g.type === 'stop' && g.phase === 'writing') armStopTimer();
      if (g.type === 'stop' && g.phase === 'stopping') g.phase = 'review';
      if (g.type === 'novela' && g.phase === 'acting') armNovelaTimer();
    }

    return {
      handle, presence, broadcast, count: () => connected().length,
      serialize: () => JSON.parse(JSON.stringify(room)),
      destroy: () => { stopAuto(); clearTimers(); },
    };
  }

  const API = { createEngine };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Engine = API;
})(typeof window !== 'undefined' ? window : globalThis);
