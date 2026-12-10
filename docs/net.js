/* Conexión en tiempo real con Supabase Realtime (sin servidor propio, sin login).
   Quien crea la sala corre el "motor" del juego en su navegador; los demás le envían
   sus jugadas y reciben el estado. Si el motor se desconecta, otro jugador lo reemplaza
   con la última copia guardada.

   Pensado para muchas personas a la vez (100–500):
   - Las jugadas van a un "buzón" que solo escucha el motor (no le llegan a todos).
   - El motor junta todo lo que tiene que mandar y lo envía en un solo paquete,
     con un ritmo que depende de cuántas personas hay (cuota de mensajes de Supabase).
   - No usamos Presence: cada jugador avisa "sigo aquí" cada 20 s por el buzón. */
(function (root) {
  // Clave pública (publishable): es segura para usar en el navegador.
  const SUPABASE_URL = 'https://nsxdzjisgiegxemtvbcz.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_1uW0J8UE5vAVXJM1MZAFJQ_jLoyFJH3';
  // Mensajes por segundo que nos permitimos gastar. Supabase cuenta 1 por cada persona
  // que recibe un paquete. Plan gratis: 100/s y máximo 200 dispositivos conectados.
  // (Si algún día usan el plan Pro, se puede subir a ~1500.)
  const BUDGET = 60;
  const HB_MS = 3000;          // latido del motor si no ha mandado nada
  const SNAP_MS = 30000;       // copia de seguridad del estado para todos
  const TAKEOVER_MS = 12000;   // si no hay latido por este tiempo, otro toma el motor
  const PING_MS = 20000;       // "sigo aquí" de cada jugador
  const GONE_MS = 50000;       // sin noticias por este tiempo = desconectado
  const MAX_PACKET = 180000;   // bytes por paquete (Supabase gratis acepta hasta 256 KB)

  function createSocket(pid) {
    const sb = root.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { realtime: { params: { eventsPerSecond: 50 } } });
    const handlers = {};
    let ch = null, inbox = null, outCh = null, code = null;
    let engine = null, engineSince = 0, lastHb = 0, lastSnap = null, lastEng = null;
    let online = [];             // quiénes están conectados (según el motor)
    let rid = 0; const acks = {};
    let timers = [];
    let shared = null, mine = {}; // última vista recibida
    // solo para el motor:
    let outbox = [], flushTimer = null, lastFlush = 0, lastSnapJson = '';
    const seen = {};

    const dispatch = (ev, ...a) => (handlers[ev] || []).forEach((f) => f(...a));
    const snapKey = () => `slc_snap_${code}`;

    // el cartón llega como números; aquí se arma con los dibujos
    function expand(m) {
      if (Array.isArray(m.card) && m.card.length && typeof m.card[0] !== 'object') {
        m.card = m.card.map((i) => (i < 0 ? { free: true } : { i, emoji: root.D.BINGO_WORDS[i].emoji, es: root.D.BINGO_WORDS[i].es }));
      }
      return m;
    }
    function deliver(ev, p) {
      if (ev === 'views') {
        if (p.shared) {
          if (shared?.gameId !== p.shared.gameId) mine = {};
          shared = p.shared;
          online = shared.players.filter((x) => x.online).map((x) => x.pid);
        }
        if (p.per && p.per[pid]) mine = expand({ ...p.per[pid] });
        if (!shared) return;
        if (!p.shared && !(p.per && p.per[pid])) return;
        return dispatch('state', { ...shared, me: pid, game: shared.game ? { ...shared.game, ...mine } : null });
      }
      if (ev === 'ack') { const f = acks[p.rid]; delete acks[p.rid]; return f && f(p.res); }
      if (ev === 'snap') return;
      dispatch(ev, p);
    }

    // ---------- motor -> jugadores (en paquetes) ----------
    function interval() {
      const n = (engine ? engine.count() : 1) + 1;
      return Math.max(120, Math.min(4000, (n / BUDGET) * 1000));
    }
    function engineSend(to, ev, payload) {
      if (to === '*' || to === pid) deliver(ev, payload);
      if (to === pid || !ch) return;
      if (ev === 'views') {
        const prev = outbox.find((x) => x.ev === 'views');
        if (prev) {
          if (payload.shared) prev.p.shared = payload.shared;
          prev.p.per = { ...prev.p.per, ...payload.per };
          return scheduleFlush();
        }
        payload = { shared: payload.shared, per: { ...payload.per } };
      }
      outbox.push({ to, ev, p: payload });
      scheduleFlush();
    }
    function scheduleFlush() {
      if (flushTimer) return;
      flushTimer = setTimeout(flush, Math.max(0, interval() - (Date.now() - lastFlush)));
    }
    function sendPacket(b) {
      ch.send({ type: 'broadcast', event: 'h2c', payload: { eng: pid, since: engineSince, b } });
    }
    function flush() {
      flushTimer = null;
      if (!ch || !engine) { outbox = []; return; }
      let items = outbox; outbox = [];
      // muchas reacciones a la vez: se muestran algunas
      let reacts = 0; items = items.filter((x) => x.ev !== 'react' || ++reacts <= 8);
      // la vista se parte si es muy grande (p. ej. el inicio del bingo con 500 cartones)
      const out = [];
      for (const it of items) {
        if (it.ev === 'views' && JSON.stringify(it.p).length > MAX_PACKET) {
          let part = { shared: it.p.shared, per: {} }, size = JSON.stringify(part).length;
          for (const [k, v] of Object.entries(it.p.per)) {
            const s = JSON.stringify(v).length + k.length + 6;
            if (size + s > MAX_PACKET && Object.keys(part.per).length) { out.push({ to: '*', ev: 'views', p: part }); part = { per: {} }; size = 10; }
            part.per[k] = v; size += s;
          }
          out.push({ to: '*', ev: 'views', p: part });
        } else out.push(it);
      }
      let packet = [], size = 0;
      for (const it of out) {
        const s = JSON.stringify(it).length;
        if (s > 250000) continue; // demasiado grande para Supabase
        if (size + s > MAX_PACKET && packet.length) { sendPacket(packet); packet = []; size = 0; }
        packet.push(it); size += s;
      }
      if (packet.length) sendPacket(packet);
      lastFlush = Date.now();
    }

    // ---------- jugadores -> motor (buzón) ----------
    function toEngine(m) {
      if (!outCh) return;
      outCh.httpSend('c2h', m).catch(() => {});
    }
    function onC2H({ payload: m }) {
      if (!engine || !m || !m.from) return;
      const isNew = !seen[m.from];
      if (m.ev === 'bye') { delete seen[m.from]; return updatePresence(); }
      seen[m.from] = Date.now();
      if (isNew) updatePresence();
      if (m.ev === 'ping') return;
      const ack = m.rid ? (res) => engineSend(m.from, 'ack', { rid: m.rid, res }) : null;
      engine.handle(m.from, m.ev, m.args, ack);
    }
    function updatePresence() {
      if (!engine) return;
      const now = Date.now();
      const list = Object.keys(seen).filter((p) => now - seen[p] < GONE_MS);
      list.push(pid);
      engine.presence(list);
    }

    function becomeEngine(snapshot) {
      if (engine) return;
      engineSince = Date.now();
      // quienes estaban conectados siguen así hasta que pase el tiempo de espera
      if (snapshot) for (const p of Object.values(snapshot.players || {})) if (p.online) seen[p.pid] = Date.now();
      engine = root.Engine.createEngine(code, engineSend, snapshot, pid);
      inbox = sb.channel(`slc-${code}-in`, { config: { broadcast: { self: false } } });
      inbox.on('broadcast', { event: 'c2h' }, onC2H);
      inbox.subscribe();
      updatePresence();
      engine.broadcast();
      timers.push(setInterval(() => { if (Date.now() - lastFlush > HB_MS - 200 && !flushTimer) { sendPacket([]); lastFlush = Date.now(); } }, HB_MS));
      timers.push(setInterval(saveSnap, SNAP_MS));
      timers.push(setInterval(saveLocal, HB_MS));
      setTimeout(saveLocal, 0);
      timers.push(setInterval(updatePresence, 10000));
      dispatch('engine', true);
    }
    function stepDown() {
      if (!engine) return;
      engine.destroy(); engine = null; timers.forEach(clearInterval); timers = [];
      clearTimeout(flushTimer); flushTimer = null; outbox = [];
      if (inbox) { sb.removeChannel(inbox); inbox = null; }
      dispatch('engine', false);
    }
    // copia local de la sala (para que quien la creó pueda volver a entrar tras recargar)
    function saveLocal() {
      if (!engine) return null;
      const s = engine.serialize();
      try { localStorage.setItem(snapKey(), JSON.stringify({ t: Date.now(), s })); } catch {}
      return s;
    }
    function saveSnap() {
      const s = saveLocal(); if (!s) return;
      const json = JSON.stringify(s);
      if (json === lastSnapJson) return;
      lastSnapJson = json;
      engineSend('*', 'snap', s);
    }

    function onH2C({ payload: m }) {
      if (!m || m.eng === pid) return;
      lastHb = Date.now(); lastEng = m.eng;
      // dos motores a la vez: se queda el más reciente
      if (engine && (m.since > engineSince || (m.since === engineSince && m.eng < pid))) stepDown();
      for (const it of m.b || []) {
        if (it.ev === 'snap') { lastSnap = it.p; continue; }
        if (it.to === '*' || it.to === pid) deliver(it.ev, it.p);
      }
    }

    function watchdog() {
      if (engine || !code) return;
      const silent = Date.now() - lastHb;
      if (silent < TAKEOVER_MS) return;
      const snap = lastSnap || readLocalSnap();
      if (!snap) return;
      // Candidatos: jugadores conectados de la sala, sin el motor que se cayó.
      // El primero en la lista toma el control; si no responde, el siguiente, etc.
      const cands = online.filter((p) => p !== lastEng && snap.players && snap.players[p]).sort();
      const rank = cands.indexOf(pid);
      if (rank >= 0 && silent >= TAKEOVER_MS * (1 + Math.min(rank, 20))) {
        becomeEngine(snap);
        delete seen[lastEng]; // el motor anterior ya no está
        updatePresence();
        engine.handle(pid, 'join', [{ name: localStorage.getItem('slc_name'), avatar: localStorage.getItem('slc_avatar') }], () => {});
      }
    }
    function readLocalSnap() {
      try { const x = JSON.parse(localStorage.getItem(snapKey())); return x && Date.now() - x.t < 6 * 3600e3 ? x.s : null; } catch { return null; }
    }

    async function connect(roomCode) {
      if (ch && code === roomCode) return;
      if (ch) { stepDown(); await sb.removeChannel(ch); }
      code = roomCode; lastHb = 0; lastSnap = null; shared = null; mine = {};
      ch = sb.channel(`slc-${code}`, { config: { broadcast: { self: false } } });
      ch.on('broadcast', { event: 'h2c' }, onH2C);
      outCh = sb.channel(`slc-${code}-in`); // solo para enviar (por HTTP), no se suscribe
      try {
        // Supabase reintenta solo si la conexión falla; esperamos hasta 15 s a que quede lista
        await new Promise((resolve, reject) => {
          const t = setTimeout(() => reject(new Error('timeout')), 15000);
          ch.subscribe((status) => { if (status === 'SUBSCRIBED') { clearTimeout(t); resolve(); } });
        });
      } catch (e) {
        const old = ch; ch = null; code = null;
        try { await sb.removeChannel(old); } catch {}
        throw e;
      }
      if (!watchdog.on) {
        watchdog.on = setInterval(watchdog, 2000);
        setInterval(() => { if (code && !engine) toEngine({ from: pid, ev: 'ping' }); }, PING_MS);
        addEventListener('pagehide', () => { if (engine) saveLocal(); else if (code) toEngine({ from: pid, ev: 'bye' }); });
      }
    }

    const waitHeartbeat = (ms) => new Promise((res) => {
      const start = Date.now();
      const i = setInterval(() => { if (lastHb) { clearInterval(i); res(true); } else if (Date.now() - start > ms) { clearInterval(i); res(false); } }, 100);
    });

    // API parecida a socket.io para que la interfaz no cambie mucho
    return {
      on(ev, f) { (handlers[ev] = handlers[ev] || []).push(f); },
      get isEngine() { return !!engine; },
      emit(ev, ...args) {
        const ack = typeof args[args.length - 1] === 'function' ? args.pop() : null;
        if (engine) return engine.handle(pid, ev, args, ack);
        if (!ch) return;
        const m = { from: pid, ev, args };
        if (ack) { m.rid = `${pid}-${++rid}`; acks[m.rid] = ack; }
        toEngine(m);
      },
      /** Crea o entra a una sala. Devuelve { ok, code, chat } o { error } */
      async join({ name, avatar, code: roomCode, create }) {
        try {
          if (create) {
            const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
            roomCode = Array.from({ length: 4 }, () => L[Math.floor(Math.random() * L.length)]).join('');
          }
          let tries = 0;
          for (;;) {
            try { await connect(roomCode); break; } catch (e) { if (++tries >= 3) throw e; await new Promise((r) => setTimeout(r, 1500)); }
          }
        } catch (e) {
          return { error: 'No se pudo conectar. Revisa tu internet e intenta otra vez. Si siguen sin poder entrar, puede que la sala esté llena (máximo 200 dispositivos): juega en pareja con alguien desde su celular.' };
        }
        if (create) becomeEngine(null);
        else if (!engine && !(await waitHeartbeat(4500))) {
          const snap = readLocalSnap();
          if (!snap) return { error: `No encontramos la sala ${roomCode}. Revisa el código o pide que la persona que la creó tenga el juego abierto.` };
          becomeEngine(snap); // quien la creó volvió a abrir la página
        }
        // con mucha gente la respuesta puede tardar unos segundos (van en paquetes)
        const tryJoin = () => new Promise((resolve) => {
          const t = setTimeout(() => resolve(null), 9000);
          this.emit('join', { name, avatar, pid }, (res) => { clearTimeout(t); resolve(res); });
        });
        return (await tryJoin()) || (await tryJoin()) || { error: 'La sala no respondió. Intenta otra vez.' };
      },
    };
  }

  root.createSocket = createSocket;
})(window);
