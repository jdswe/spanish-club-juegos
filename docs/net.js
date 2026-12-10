/* Conexión en tiempo real con Supabase Realtime (sin servidor propio, sin login).
   Quien crea la sala corre el "motor" del juego en su navegador; los demás le envían
   sus jugadas y reciben el estado. Si el motor se desconecta, otro jugador lo reemplaza
   con la última copia guardada. */
(function (root) {
  // Clave pública (publishable): es segura para usar en el navegador.
  const SUPABASE_URL = 'https://whzqwozmgsrcoqfleprd.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_lTSLC1Mc0wbCqAc7AUZ7ig_YIEqlkhj';
  const HB_MS = 2000;          // latido del motor
  const SNAP_MS = 4000;        // copia de seguridad del estado
  const TAKEOVER_MS = 10000;   // si no hay latido por este tiempo, otro toma el motor

  function createSocket(pid) {
    const sb = root.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { realtime: { params: { eventsPerSecond: 50 } } });
    const handlers = {};
    let ch = null, code = null, engine = null, engineSince = 0, lastHb = 0, lastSnap = null, online = [], lastEng = null;
    let rid = 0; const acks = {};
    let timers = [];

    const dispatch = (ev, ...a) => (handlers[ev] || []).forEach((f) => f(...a));
    const snapKey = () => `slc_snap_${code}`;

    function deliver(ev, p) {
      if (ev === 'views') {
        const mine = p.per[pid]; if (!mine) return;
        const st = { ...p.shared, me: pid, game: p.shared.game ? { ...p.shared.game, ...mine } : null };
        return dispatch('state', st);
      }
      if (ev === 'ack') { const f = acks[p.rid]; delete acks[p.rid]; return f && f(p.res); }
      if (ev === 'snap') return;
      dispatch(ev, p);
    }

    // motor -> jugadores
    function engineSend(to, ev, payload) {
      if (to === '*' || to === pid) deliver(ev, payload);
      if (to !== pid && ch) ch.send({ type: 'broadcast', event: 'h2c', payload: { to, ev, p: payload, eng: pid, since: engineSince } });
    }

    function becomeEngine(snapshot) {
      if (engine) return;
      engineSince = Date.now();
      engine = root.Engine.createEngine(code, engineSend, snapshot);
      engine.presence(online);
      engine.broadcast();
      timers.push(setInterval(() => ch.send({ type: 'broadcast', event: 'h2c', payload: { to: '*', ev: 'hb', p: 0, eng: pid, since: engineSince } }), HB_MS));
      timers.push(setInterval(saveSnap, SNAP_MS));
      dispatch('engine', true);
    }
    function stepDown() {
      if (!engine) return;
      engine.destroy(); engine = null; timers.forEach(clearInterval); timers = [];
      dispatch('engine', false);
    }
    function saveSnap() {
      if (!engine) return;
      const s = engine.serialize();
      try { localStorage.setItem(snapKey(), JSON.stringify({ t: Date.now(), s })); } catch {}
      ch.send({ type: 'broadcast', event: 'h2c', payload: { to: '*', ev: 'snap', p: s, eng: pid, since: engineSince } });
    }

    function onH2C({ payload: m }) {
      if (m.eng !== pid) {
        lastHb = Date.now(); lastEng = m.eng;
        // dos motores a la vez: se queda el más reciente
        if (engine && (m.since > engineSince || (m.since === engineSince && m.eng < pid))) stepDown();
      }
      if (m.ev === 'snap') lastSnap = m.p;
      if (m.to === '*' || m.to === pid) deliver(m.ev, m.p);
    }
    function onC2H({ payload: m }) {
      if (!engine) return;
      const ack = m.rid ? (res) => engineSend(m.from, 'ack', { rid: m.rid, res }) : null;
      engine.handle(m.from, m.ev, m.args, ack);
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
      if (rank >= 0 && silent >= TAKEOVER_MS * (1 + rank)) {
        becomeEngine(snap);
        engine.handle(pid, 'join', [{ name: localStorage.getItem('slc_name'), avatar: localStorage.getItem('slc_avatar') }], () => {});
      }
    }
    function readLocalSnap() {
      try { const x = JSON.parse(localStorage.getItem(snapKey())); return x && Date.now() - x.t < 6 * 3600e3 ? x.s : null; } catch { return null; }
    }

    async function connect(roomCode) {
      if (ch && code === roomCode) return;
      if (ch) { stepDown(); await sb.removeChannel(ch); }
      code = roomCode; lastHb = 0; lastSnap = null;
      ch = sb.channel(`slc-${code}`, { config: { broadcast: { self: false }, presence: { key: pid } } });
      ch.on('broadcast', { event: 'h2c' }, onH2C);
      ch.on('broadcast', { event: 'c2h' }, onC2H);
      ch.on('presence', { event: 'sync' }, () => {
        online = Object.keys(ch.presenceState());
        if (engine) engine.presence(online);
      });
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
      await ch.track({ pid, at: Date.now() });
      if (!watchdog.on) { watchdog.on = setInterval(watchdog, 2000); }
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
        ch.send({ type: 'broadcast', event: 'c2h', payload: m });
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
          return { error: '📡 No se pudo conectar. Revisa tu internet e intenta otra vez.' };
        }
        if (create) becomeEngine(null);
        else if (!engine && !(await waitHeartbeat(3500))) {
          const snap = readLocalSnap();
          if (!snap) return { error: `No encontramos la sala ${roomCode}. Revisa el código o pide que la persona que la creó tenga el juego abierto.` };
          becomeEngine(snap); // quien la creó volvió a abrir la página
        }
        return new Promise((resolve) => {
          const t = setTimeout(() => resolve({ error: 'La sala no respondió. Intenta otra vez.' }), 6000);
          this.emit('join', { name, avatar, pid }, (res) => { clearTimeout(t); resolve(res); });
        });
      },
    };
  }

  root.createSocket = createSocket;
})(window);
