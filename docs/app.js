/* Cliente – Spanish Languages Club 2026 */
const $ = (s, el = document) => el.querySelector(s);

// ---------- helpers DOM seguros (todo texto va por textContent) ----------
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  return el;
}
const fmt = (n) => '$' + Number(n).toLocaleString('es-CO');
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3200); }

// ---------- identidad persistente ----------
let pid = localStorage.getItem('slc_pid');
if (!pid) { pid = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2)); localStorage.setItem('slc_pid', pid); }
const AVATARS = ['🦜', '🐆', '🐸', '🦋', '🐢', '🦙', '🐬', '🌺', '☕', '🌽', '🎸', '🥑', '🌞', '🍍', '🐻', '🦊'];
let avatar = localStorage.getItem('slc_avatar') || AVATARS[Math.floor(Math.random() * AVATARS.length)];
localStorage.setItem('slc_avatar', avatar);
let S = null; // estado de la sala
const socket = createSocket(pid);
let muted = localStorage.getItem('slc_muted') === '1';

// ---------- ambiente ----------
(function decorate() {
  const colors = ['#FCD116', '#003893', '#CE1126', '#009c3b', '#ffdf00', '#002776', '#ff5fa2', '#fff'];
  const flags = $('#flags');
  for (let i = 0; i < 34; i++) {
    const x = (i / 33) * 100;
    const y = 2 + 14 * Math.sin((x / 100) * Math.PI);
    flags.append(h('div', { class: 'flag', style: `left:${x}%;top:${y}px;background:${colors[i % colors.length]};animation-delay:${-i * .3}s` }));
  }
  const items = ['☕', '🫓', '🌺', '⚽', '🎶', '🦜', '🥭', '🎉', '💛', '💚', '🇨🇴', '🇧🇷', '🌴', '🥁'];
  const fl = $('#floaters');
  for (let i = 0; i < 16; i++) fl.append(h('span', { style: `left:${Math.random() * 100}%;animation-duration:${14 + Math.random() * 16}s;animation-delay:${-Math.random() * 30}s` }, items[i % items.length]));
})();

// ---------- confeti ----------
const cv = $('#confetti'); const cx = cv.getContext('2d'); let parts = [];
function confetti(n = 160) {
  cv.width = innerWidth; cv.height = innerHeight;
  const col = ['#FCD116', '#003893', '#CE1126', '#009c3b', '#ffdf00', '#ff5fa2'];
  for (let i = 0; i < n; i++) parts.push({ x: innerWidth / 2 + (Math.random() - .5) * 200, y: innerHeight / 3, vx: (Math.random() - .5) * 16, vy: -Math.random() * 14 - 4, r: 4 + Math.random() * 6, c: col[i % col.length], a: Math.random() * 6, life: 0 });
  if (parts.length === n) requestAnimationFrame(tick);
}
function tick() {
  cx.clearRect(0, 0, cv.width, cv.height);
  parts.forEach((p) => { p.x += p.vx; p.y += p.vy; p.vy += .35; p.vx *= .99; p.a += .2; p.life++; cx.save(); cx.translate(p.x, p.y); cx.rotate(p.a); cx.fillStyle = p.c; cx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 1.6); cx.restore(); });
  parts = parts.filter((p) => p.y < cv.height + 40 && p.life < 400);
  if (parts.length) requestAnimationFrame(tick); else cx.clearRect(0, 0, cv.width, cv.height);
}

// ---------- voz ----------
function speak(text) {
  if (muted || !('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  const voices = speechSynthesis.getVoices();
  u.voice = voices.find((v) => v.lang === 'es-CO') || voices.find((v) => v.lang.startsWith('es-4') || v.lang === 'es-MX' || v.lang === 'es-US') || voices.find((v) => v.lang.startsWith('es')) || null;
  u.lang = u.voice?.lang || 'es-CO'; u.rate = .85;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}

// ---------- LOBBY ----------
const avWrap = $('#avatars');
AVATARS.forEach((a) => avWrap.append(h('button', { type: 'button', class: a === avatar ? 'on' : '', onclick: (e) => { avatar = a; localStorage.setItem('slc_avatar', a); [...avWrap.children].forEach((b) => b.classList.remove('on')); e.currentTarget.classList.add('on'); } }, a)));
$('#nameInput').value = localStorage.getItem('slc_name') || '';
const urlCode = new URLSearchParams(location.search).get('sala');
$('#codeInput').value = (urlCode || localStorage.getItem('slc_code') || '').toUpperCase();

function join(create) {
  const name = $('#nameInput').value.trim();
  const code = $('#codeInput').value.trim().toUpperCase();
  if (!name) return ($('#joinErr').textContent = '✍️ Escribe tu nombre primero.');
  if (!create && !code) return ($('#joinErr').textContent = 'Escribe el código o crea una sala nueva.');
  localStorage.setItem('slc_name', name);
  const btns = [$('#joinBtn'), $('#createBtn')]; btns.forEach((b) => (b.disabled = true));
  $('#joinErr').textContent = ''; $('#joinErr').classList.add('muted'); $('#joinErr').textContent = create ? '🎉 Creando la sala…' : '🔎 Buscando la sala…';
  socket.join({ name, avatar, code, create }).then((res) => {
    btns.forEach((b) => (b.disabled = false)); $('#joinErr').classList.remove('muted');
    if (res.error) { $('#joinErr').textContent = res.error; return; }
    $('#joinErr').textContent = '';
    localStorage.setItem('slc_code', res.code);
    history.replaceState(null, '', `?sala=${res.code}`);
    $('#lobby').classList.add('hidden'); $('#roomView').classList.remove('hidden'); $('#roomBadge').classList.remove('hidden');
    $('#roomCode').textContent = res.code;
    $('#msgs').innerHTML = ''; res.chat.forEach(addMsg);
  });
}
$('#joinBtn').onclick = () => join(false);
$('#createBtn').onclick = () => join(true);
$('#nameInput').addEventListener('keydown', (e) => e.key === 'Enter' && join(false));
$('#codeInput').addEventListener('keydown', (e) => e.key === 'Enter' && join(false));
$('#leaveBtn').onclick = () => {
  if (!confirm('¿Salir de la sala y volver al menú principal?')) return;
  localStorage.removeItem('slc_code');
  location.href = location.pathname; // sin ?sala= → menú principal
};
$('#copyLink').onclick = async () => {
  const link = `${location.origin}${location.pathname}?sala=${S?.code || ''}`;
  try { await navigator.clipboard.writeText(link); toast('🔗 ¡Enlace copiado! Compártelo con tus amigos.'); } catch { prompt('Copia este enlace:', link); }
};
const setMuteIcon = () => ($('#muteBtn').textContent = muted ? '🔇' : '🔊');
setMuteIcon();
$('#muteBtn').onclick = () => { muted = !muted; localStorage.setItem('slc_muted', muted ? '1' : '0'); setMuteIcon(); if (!muted) speak('¡Hola!'); };

// volver a entrar solo si recargas la página
if (urlCode && localStorage.getItem('slc_name') && urlCode.toUpperCase() === localStorage.getItem('slc_code')) join(false);
socket.on('kicked', () => { alert('El anfitrión te sacó de la sala.'); localStorage.removeItem('slc_code'); location.href = location.pathname; });

// ---------- CHAT ----------
const QUICK = ['¡Hola a todos! 👋', '¡Qué chévere! 😎', '¡Bacano!', '¿Cómo se dice…?', '¡Buena esa! 👏', 'No entendí, ¿puedes repetir?', '¡Felicitaciones! 🎉', '¡Muchas gracias!', '¡Qué pena contigo!', 'Saudades… ¡digo, nostalgia! 🇧🇷'];
QUICK.forEach((q) => $('#quick').append(h('button', { type: 'button', onclick: () => socket.emit('chat', q) }, q)));
['👏', '😂', '❤️', '🎉', '🔥', '🇨🇴', '🇧🇷'].forEach((e) => $('#reacts').append(h('button', { type: 'button', title: 'Reaccionar', onclick: () => socket.emit('react', e) }, e)));
$('#chatForm').onsubmit = (e) => { e.preventDefault(); const v = $('#chatInput').value.trim(); if (v) socket.emit('chat', v); $('#chatInput').value = ''; };
function addMsg(m) {
  const box = $('#msgs');
  const stick = box.scrollTop + box.clientHeight > box.scrollHeight - 40;
  box.append(m.sys ? h('div', { class: 'msg sys' + (m.howto ? ' howto' : '') }, m.text)
    : h('div', { class: 'msg' + (m.pid === pid ? ' mine' : '') }, h('div', { class: 'who' }, `${m.avatar} ${m.name}`), m.text));
  while (box.children.length > 150) box.firstChild.remove();
  if (stick) box.scrollTop = box.scrollHeight;
}
socket.on('chat', addMsg);
socket.on('react', ({ emoji }) => { const s = h('span', { style: `left:${10 + Math.random() * 80}%` }, emoji); $('#floatReacts').append(s); setTimeout(() => s.remove(), 2500); });
socket.on('toast', toast);
socket.on('speak', speak);
socket.on('celebrate', () => confetti());

// ---------- ESTADO ----------
let lastKey = '';
// ---------- MODO PRESENTADOR (para compartir pantalla en Teams) ----------
let presenter = localStorage.getItem('slc_presenter') === '1';
function setPresenter(on, quiet) {
  presenter = on; localStorage.setItem('slc_presenter', on ? '1' : '0');
  document.body.classList.toggle('presenter', on);
  $('#presentBtn').textContent = on ? '📺 Salir de presentar' : '📺 Modo presentador';
  if (on && !quiet) toast('📺 Modo presentador: tu cartón, lista y papel secreto quedan ocultos. ¡Ya puedes compartir pantalla!');
  if (S) { lastKey = ''; render(); }
}
$('#presentBtn').onclick = () => setPresenter(!presenter);
setPresenter(presenter, true);
const joinUrl = () => `${location.origin}${location.pathname}`.replace(/^https?:\/\//, '').replace(/\/$/, '');
function joinStrip() {
  return h('div', { class: 'join-strip' },
    h('span', {}, '📱 Entra desde tu celular:'), h('b', { class: 'url' }, joinUrl()),
    h('span', {}, 'Código de sala:'), h('b', { class: 'code' }, S.code));
}
socket.on('state', (st) => { S = st; render(); });
const isHost = () => S && S.hostPid === pid;

function render() {
  renderPlayers(); renderHostBar(); renderTopic();
  const g = S.game;
  const key = (presenter ? 'P' : '') + (!g ? (S.podium ? 'podium' + S.podium.title + JSON.stringify(S.podium.rows) : 'hall') : g.type === 'stop' ? `stop${g.round}${g.phase}` : g.type === 'tienda' ? `tienda${g.phase}${g.done}` : g.type === 'novela' ? `novela${g.phase}` : 'x');
  // en Stop (escribiendo) y Tienda no redibujamos los campos para no perder lo que se escribe
  if (g && !presenter && (g.type === 'stop' && g.phase === 'writing' || g.type === 'tienda' && g.phase === 'playing' && !g.done) && key === lastKey) { updateLive(); return; }
  lastKey = key;
  const root = $('#game'); root.innerHTML = '';
  if (presenter && g) root.append(joinStrip());
  if (!g && S.podium) root.append(renderPodium(S.podium));
  else if (!g) root.append(renderHall());
  else if (g.type === 'bingo') root.append(renderBingo(g));
  else if (g.type === 'tienda') root.append(renderTienda(g));
  else if (g.type === 'stop') root.append(renderStop(g));
  else if (g.type === 'novela') root.append(renderNovela(g));
}

function renderPlayers() {
  const ol = $('#players'); ol.innerHTML = '';
  [...S.players].sort((a, b) => b.score - a.score).forEach((p, i) => {
    const medal = ['🥇', '🥈', '🥉'][i] || '';
    const tools = isHost() && p.pid !== pid ? h('span', { class: 'tools' },
      h('button', { title: '+50 puntos (por hablar bien español)', onclick: () => socket.emit('host', 'points', { pid: p.pid, pts: 50 }) }, '⭐'),
      p.online ? h('button', { title: 'Hacer anfitrión/a', onclick: () => socket.emit('host', 'makeHost', { pid: p.pid }) }, '🎙️') : null,
      h('button', { title: 'Sacar de la sala', onclick: () => confirm(`¿Sacar a ${p.name}?`) && socket.emit('host', 'kick', { pid: p.pid }) }, '✖')) : null;
    ol.append(h('li', { class: (p.pid === pid ? 'me ' : '') + (p.online ? '' : 'off') },
      h('span', { class: 'av' }, p.avatar), h('span', { class: 'nm' }, `${medal} ${p.name}`, p.pid === S.hostPid ? h('span', { class: 'crown', title: 'Anfitrión/a' }, ' 🎙️') : null),
      tools, h('span', { class: 'sc' }, p.score)));
  });
}

function renderTopic() {
  const t = $('#topic');
  if (!S.topic) return t.classList.add('hidden');
  t.classList.remove('hidden'); t.innerHTML = '';
  t.append(h('span', {}, S.topic));
  if (isHost()) t.append(h('button', { title: 'Quitar', onclick: () => socket.emit('host', 'clearTopic') }, '✖'));
}

function renderHostBar() {
  const bar = $('#hostBar');
  if (!isHost()) return bar.classList.add('hidden');
  bar.classList.remove('hidden'); bar.innerHTML = '';
  const g = S.game;
  const b = (txt, cls, fn, title) => h('button', { class: `btn small ${cls}`, onclick: fn, title }, txt);
  bar.append(h('span', { class: 'lbl' }, '🎙️ Anfitrión:'));
  if (!g) {
    if (S.podium) bar.append(b('🏠 Volver al salón', 'white', () => socket.emit('host', 'end')));
    bar.append(
      b('🎱 Bingo', 'blue', () => socket.emit('host', 'start', { type: 'bingo', showWords: $('#optWords')?.checked })),
      b('🛒 La Tienda', 'green', () => socket.emit('host', 'start', { type: 'tienda', showDigits: $('#optDigits')?.checked })),
      b('✋ Stop', 'red', () => socket.emit('host', 'start', { type: 'stop', seconds: 120 })),
      b('🎭 Telenovela', 'white', () => socket.emit('host', 'start', { type: 'novela', minutes: 5 })),
      h('label', { title: 'Mostrar la palabra escrita debajo del dibujo (más fácil)' }, h('input', { type: 'checkbox', id: 'optWords' }), 'Bingo fácil'),
      h('label', { title: 'Mostrar el precio también en números (más fácil)' }, h('input', { type: 'checkbox', id: 'optDigits' }), 'Tienda fácil'));
  } else {
    if (g.type === 'bingo' && g.phase === 'playing') bar.append(b('📣 Cantar palabra', 'yellow', () => socket.emit('host', 'bingoCall')), b(g.auto ? '⏸️ Pausar automático' : '▶️ Automático (10 s)', 'white', () => socket.emit('host', 'bingoAuto', { seconds: 10 })));
    if (g.type === 'tienda' && g.phase === 'playing') bar.append(b('🔒 Cerrar la tienda', 'white', () => socket.emit('host', 'tiendaEnd')));
    if (g.type === 'tienda' && g.phase === 'over') bar.append(b('🔁 Otra ronda', 'green', () => socket.emit('host', 'start', { type: 'tienda' })));
    if (g.type === 'bingo' && g.phase === 'over') bar.append(b('🔁 Otro bingo', 'blue', () => socket.emit('host', 'start', { type: 'bingo', showWords: g.showWords })));
    if (g.type === 'stop' && g.phase === 'writing') bar.append(b('⏰ ¡Tiempo!', 'white', () => socket.emit('host', 'stopForce')));
    if (g.type === 'stop' && g.phase === 'review') bar.append(b('🧮 Calcular puntos', 'yellow', () => socket.emit('host', 'stopScore')));
    if (g.type === 'stop' && g.phase === 'scored') bar.append(b('🔁 Siguiente letra', 'red', () => socket.emit('host', 'start', { type: 'stop', seconds: 120 })));
    if (g.type === 'novela' && g.phase === 'casting') bar.append(b('🎬 ¡Acción!', 'yellow', () => socket.emit('host', 'novelaAction')));
    if (g.type === 'novela' && g.phase === 'acting') bar.append(b('🗳️ Terminar y votar', 'yellow', () => socket.emit('host', 'novelaVote')));
    if (g.type === 'novela' && g.phase === 'voting') bar.append(b('🏆 Ver ganador', 'yellow', () => socket.emit('host', 'novelaResults')));
    if (g.type === 'novela' && g.phase === 'results') bar.append(b('🔁 Otra escena', 'white', () => socket.emit('host', 'start', { type: 'novela', minutes: 5 })));
    bar.append(b('🏆 Terminar y mostrar resultados', 'yellow', () => socket.emit('host', 'results')));
    bar.append(b('❓ Reglas al chat', 'white', () => socket.emit('host', 'howto')));
    bar.append(b('🏠 Volver al salón', 'white', () => socket.emit('host', 'end')));
  }
  bar.append(b('💬 Tema de charla', 'white', () => socket.emit('host', 'topic')), b('🇧🇷↔🇨🇴 Falso amigo', 'white', () => socket.emit('host', 'falseFriend')));
}

// ---------- SALÓN ----------
function renderHall() {
  const n = S.players.filter((p) => p.online).length;
  return h('div', { class: 'card hall' },
    presenter ? h('div', { class: 'big-join' }, h('div', {}, '📱 Abre en tu celular o computador:'), h('div', { class: 'url' }, joinUrl()),
      h('div', {}, 'y escribe el código'), h('div', { class: 'code' }, S.code), h('div', { class: 'muted' }, '🇧🇷 Abra o link no celular e digite o código da sala.')) : null,
    h('div', { class: 'big-emoji' }, '🇨🇴 🎉 🇧🇷'),
    h('h2', {}, '¡Fiesta de despedida! Gracias por este año 💛💚'),
    h('p', { class: 'sub' }, `Hay ${n} persona${n === 1 ? '' : 's'} conectada${n === 1 ? '' : 's'}. ${isHost() ? 'Elige un juego arriba 👆' : 'Esperando a que el/la anfitrión/a elija un juego… mientras tanto, ¡charlen! 💬'}`),
    h('div', { class: 'pick' },
      h('div', { class: 'opt o-bingo' }, h('span', {}, '🎱'), h('b', {}, 'Bingo'), 'Escucha la palabra y marca el dibujo.'),
      h('div', { class: 'opt o-tienda' }, h('span', {}, '🛒'), h('b', {}, 'La Tienda'), 'Compra tu lista con pesos colombianos.'),
      h('div', { class: 'opt o-stop' }, h('span', {}, '✋'), h('b', {}, 'Stop'), 'Una letra, muchas categorías. ¡Rápido!')),
    h('div', { class: 'pick', style: 'grid-template-columns:1fr' },
      h('div', { class: 'opt', style: 'background:linear-gradient(135deg,#ff5fa2,#8e2de2)' }, h('span', {}, '🎭'), h('b', {}, 'Escena de telenovela'), 'Recibe un papel dramático, actúa con tus frases secretas y gana el premio a la mejor actuación.')),
    h('div', { class: 'rules' },
      h('b', {}, '📱 ¿Cómo funciona?'),
      h('ol', { style: 'margin:6px 0 0;padding-left:20px' },
        h('li', {}, 'Cada persona juega en su propio celular o computador, con su propia pantalla: su cartón, su lista o su papel.'),
        h('li', {}, 'Todos entran a la misma sala con el código (arriba) o con el enlace del botón 🔗 Invitar.'),
        h('li', {}, 'El/la anfitrión/a 🎙️ elige el juego. Cuando empieza, las instrucciones aparecen aquí y en el chat 💬.'),
        h('li', {}, 'Los puntos se suman en vivo en la tabla 🏆. ¡Usen el chat para hablar en español!')),
      h('i', { class: 'muted' }, '🇧🇷 Cada um joga na sua própria tela. Entrem na mesma sala, o anfitrião escolhe o jogo e as instruções aparecem no chat.'))); 
}

// ---------- RESULTADOS (podio) ----------
function renderPodium(pd) {
  const top = pd.rows.filter((x) => x.gained > 0).slice(0, 3); const r = top; const order = [r[1], r[0], r[2]];
  const podium = h('div', { class: 'podium' }, order.map((x, i) => x ? h('div', { class: `step s${[2, 1, 3][i]}` },
    h('div', { class: 'pav' }, x.avatar), h('div', { class: 'pname' }, x.name), h('div', { class: 'ppts' }, `+${x.gained}`),
    h('div', { class: 'block' }, ['🥈', '🥇', '🥉'][i])) : h('div', { class: 'step empty' })));
  const rest = pd.rows.filter((x) => !top.includes(x));
  return h('div', { class: 'card results' },
    h('h2', {}, `🏆 Resultados · ${pd.title}`),
    h('p', { class: 'sub' }, `${pd.rounds ? `${pd.rounds} ronda${pd.rounds > 1 ? 's' : ''} · ` : ''}Puntos ganados en este juego. ¡Felicitaciones a todos! 👏`, h('br'), h('i', {}, '🇧🇷 Parabéns a todos!')),
    podium,
    !top.length ? h('p', { class: 'sub' }, 'Nadie sumó puntos esta vez… ¡a la próxima! 💪') : null,
    rest.length ? h('ol', { class: 'rest', start: top.length + 1 }, rest.map((x) => h('li', {}, `${x.avatar} ${x.name}`, h('span', {}, `+${x.gained}`)))) : null,
    h('p', { class: 'muted', style: 'text-align:center' }, 'La tabla 🏆 de la derecha muestra el puntaje total de la fiesta.'));
}

// ---------- BINGO ----------
function renderBingo(g) {
  if (presenter) {
    return h('div', { class: 'card' },
      h('h2', {}, '🎱 Bingo de palabras'),
      h('p', { class: 'sub' }, 'Escuchen la palabra y márquenla en su cartón (en su celular). ¡Línea completa = BINGO!', h('br'), h('i', {}, '🇧🇷 Ouçam a palavra e marquem no cartão do celular.')),
      h('div', { class: 'caller stage-caller' }, h('div', { class: 'lbl' }, 'Palabra cantada'),
        h('div', { class: 'now' }, g.last ? g.last.es : '…'),
        g.last ? h('button', { class: 'ghost', onclick: () => speak(g.last.es) }, '🔊 Repetir') : h('div', { class: 'lbl' }, 'Presiona «Cantar palabra» para empezar')),
      g.winners.length ? h('p', { class: 'winners' }, '🏆 ¡BINGO! ', g.winners.join(' · ')) : null,
      h('p', { class: 'muted', style: 'margin:12px 0 0' }, `Cantadas: ${g.called.length} · Quedan: ${g.remaining}`),
      h('div', { class: 'called big' }, [...g.called].reverse().map((w) => h('span', {}, w.es))),
      g.phase === 'over' ? h('p', { class: 'sub' }, '🏁 ¡Juego terminado!') : null);
  }
  const card = h('div', { class: 'bcard' });
  g.card.forEach((c, i) => {
    if (c.free) return card.append(h('div', { class: 'cell free' }, '⭐', h('small', {}, 'LIBRE')));
    card.append(h('div', { class: 'cell' + (g.marks.includes(i) ? ' on' : ''), onclick: (e) => {
      if (g.called.some((w) => w.es === c.es)) e.currentTarget.classList.add('on'); // se pinta al instante
      socket.emit('bingoMark', i);
    }, title: g.showWords ? c.es : '' }, c.emoji, g.showWords ? h('small', {}, c.es) : null));
  });
  const called = h('div', { class: 'called' }, [...g.called].reverse().map((w) => h('span', {}, `${w.emoji} ${w.es}`)));
  return h('div', { class: 'card' },
    h('h2', {}, '🎱 Bingo de palabras'),
    h('p', { class: 'sub' }, 'Escucha (o lee) la palabra en español y marca el dibujo en tu cartón. Línea horizontal, vertical o diagonal = ¡BINGO!', h('br'), h('i', {}, '🇧🇷 Ouça a palavra em espanhol e marque o desenho.')),
    h('div', { class: 'bingo-wrap' },
      h('div', {}, h('div', { class: 'bhead' }, ...'BINGO'.split('').map((l) => h('span', {}, l))), card,
        g.phase === 'playing' ? h('button', { class: 'btn yellow big', style: 'width:100%;margin-top:14px', onclick: () => socket.emit('bingoClaim') }, '¡BINGO! 🎉') : h('p', { class: 'sub', style: 'margin-top:14px' }, '🏁 ¡Juego terminado!')),
      h('div', {},
        h('div', { class: 'caller' }, h('div', { class: 'lbl' }, 'Palabra cantada'), h('div', { class: 'now' }, g.last ? g.last.es : '…'),
          g.last ? h('button', { class: 'ghost small', onclick: () => speak(g.last.es) }, '🔊 Repetir') : h('div', { class: 'lbl' }, 'Esperando al anfitrión…')),
        g.winners.length ? h('p', {}, h('b', {}, '🏆 Ganadores: '), g.winners.join(', ')) : null,
        h('p', { class: 'muted', style: 'margin:10px 0 0' }, `Cantadas: ${g.called.length} · Quedan: ${g.remaining}`),
        called)));
}

// ---------- LA TIENDA ----------
let cart = {}; let totalInput = ''; let cartGame = '';
function renderTienda(g) {
  if (presenter) {
    const shelf = h('div', { class: 'shelf' }, D.SHOP_ITEMS.map((it) => h('div', { class: 'item' },
      h('div', { class: 'em' }, it.emoji), h('div', { class: 'nm' }, it.one), h('div', { class: 'pr' }, D.pesos(it.price), g.showDigits ? h('div', {}, fmt(it.price)) : null))));
    return h('div', { class: 'card' }, h('div', { class: 'awning' }),
      h('h2', {}, '🛒 La Tienda de Doña Nataly y Don José'),
      h('p', { class: 'sub' }, 'Cada uno tiene su propia lista en el celular. ¡Compren exactamente eso, sumen y paguen!', h('br'), h('i', {}, '🇧🇷 Cada um tem sua lista no celular. Comprem, somem e paguem!')),
      h('div', { class: 'say finishers-big' }, finishersNode(g)),
      g.phase === 'over' ? h('p', {}, h('b', {}, '🔒 La tienda cerró. ¡Gracias por su compra!')) : null,
      h('div', { class: 'say' }, h('b', {}, '🗣️ Practiquen en voz alta: '), '«Buenas, vecino. ¿Me regala…?» · «¿Cuánto vale…?» · «¿Me da la cuenta, por favor?»'),
      h('h3', {}, '🏪 Productos y precios'), shelf);
  }
  const gameId = g.list.map((l) => l.id + l.qty).join();
  if (gameId !== cartGame) { cart = {}; totalInput = ''; cartGame = gameId; }
  const shelf = h('div', { class: 'shelf' });
  D.SHOP_ITEMS.map(({ id, emoji, one, price }) => ({ id, emoji, name: one, priceWords: D.pesos(price), price: g.showDigits ? price : null })).forEach((it) => {
    const q = cart[it.id] || 0;
    shelf.append(h('div', { class: 'item' + (q ? ' in' : ''), 'data-id': it.id },
      h('div', { class: 'em' }, it.emoji), h('div', { class: 'nm' }, it.name),
      h('div', { class: 'pr' }, it.priceWords, it.price ? h('div', {}, fmt(it.price)) : null),
      g.done || g.phase !== 'playing' ? null : h('div', { class: 'qty' },
        h('button', { onclick: () => setQty(it.id, -1) }, '−'), h('b', { class: 'q' }, q), h('button', { onclick: () => setQty(it.id, 1) }, '+'))));
  });
  const side = h('div', {},
    h('div', { class: 'list' }, h('h3', {}, '📝 Mi lista de compras'),
      h('ul', {}, g.list.map((l) => h('li', {}, `${l.emoji} ${l.text}`))),
      h('div', { class: 'budget' }, h('b', {}, 'Presupuesto: '), g.budgetWords)),
    g.done ? h('div', { class: 'say' }, h('b', {}, `✅ ¡Compra lista! Terminaste de ${g.place}º.`), h('br'), 'Ahora ayuda a tus compañeros en el chat 😉')
      : g.phase === 'playing' ? h('div', { class: 'pay' },
        h('label', {}, '🧮 ¿Cuánto es el total? (en números)', h('input', { id: 'totalIn', inputmode: 'numeric', placeholder: 'Ej: 12500', value: totalInput, oninput: (e) => (totalInput = e.target.value) })),
        h('button', { class: 'btn green', style: 'width:100%;margin-top:8px', onclick: () => socket.emit('tiendaBuy', cart, Number(String(totalInput).replace(/\D/g, ''))) }, '💳 Pagar')) : null,
    h('div', { class: 'say' }, h('b', {}, '🗣️ Practica en voz alta:'), h('br'), '«Buenas, vecino. ¿Me regala…?»', h('br'), '«¿Cuánto vale…?» · «¿Me da la cuenta, por favor?»', h('br'), h('i', { class: 'muted' }, '🇧🇷 "¿Me regala…?" = forma colombiana educada de pedir algo.')),
    h('div', { class: 'say', id: 'finishers' }, finishersNode(g)));
  return h('div', { class: 'card' }, h('div', { class: 'awning' }),
    h('h2', {}, '🛒 La Tienda de Doña Nataly y Don José'),
    h('p', { class: 'sub' }, 'Lee tu lista, compra exactamente esas cantidades y escribe el total. Los precios están escritos en palabras. ¡El más rápido gana más puntos!', h('br'), h('i', {}, '🇧🇷 Os preços estão escritos por extenso. Some tudo e pague!')),
    g.phase === 'over' ? h('p', {}, h('b', {}, '🔒 La tienda cerró. ¡Gracias por su compra!')) : null,
    h('div', { class: 'shop-wrap' }, shelf, side));
}
function finishersNode(g) {
  return g.finished.length ? [h('b', {}, '🏁 Ya pagaron: '), g.finished.map((f, i) => `${i + 1}. ${f.name} (+${f.pts})`).join(' · ')] : [h('span', { class: 'muted' }, 'Nadie ha pagado todavía…')];
}
function setQty(id, d) {
  cart[id] = Math.max(0, Math.min(9, (cart[id] || 0) + d));
  const el = document.querySelector(`.item[data-id="${id}"]`);
  if (el) { $('.q', el).textContent = cart[id]; el.classList.toggle('in', cart[id] > 0); }
}

// ---------- STOP ----------
let stopDebounce = {};
function renderStop(g) {
  const head = h('div', { class: 'stop-head' }, h('div', { class: 'letter' }, g.letter),
    h('div', {}, h('h2', {}, `✋ Stop – Ronda ${g.round}`),
      h('div', { class: 'sub' }, `Escribe una palabra que empiece con «${g.letter}» en cada categoría.`, h('br'), h('i', {}, '🇧🇷 Uma palavra em espanhol com essa letra para cada categoria.')),
      g.phase === 'writing' || g.phase === 'stopping' ? h('div', { class: 'timer', 'data-ends': g.endsAt }, '') : null));
  const card = h('div', { class: 'card' }, head);
  if (g.phase === 'writing' && presenter) {
    card.append(h('div', { class: 'cat-chips' }, g.categories.map((c) => h('span', {}, c))),
      h('p', { class: 'sub', style: 'text-align:center;margin-top:16px' }, '✍️ Escriban en su celular… ¡quien termine primero grita STOP! 🛑'));
  } else if (g.phase === 'writing') {
    const grid = h('div', { class: 'cats' });
    g.categories.forEach((c) => {
      const inp = h('input', { 'data-cat': c, value: g.mine[c] || '', maxlength: 40, autocomplete: 'off', placeholder: `${g.letter}…` });
      const check = () => { const ok = normC(inp.value).startsWith(normC(g.letter)); inp.classList.toggle('ok', ok); inp.classList.toggle('bad', !!inp.value && !ok); };
      inp.addEventListener('input', () => { check(); clearTimeout(stopDebounce[c]); stopDebounce[c] = setTimeout(() => socket.emit('stopAnswer', c, inp.value), 250); });
      check();
      grid.append(h('label', {}, c, inp));
    });
    card.append(grid, h('button', { class: 'btn red big stopbtn', style: 'width:100%', onclick: () => {
      const answers = {}; document.querySelectorAll('.cats input').forEach((i) => (answers[i.dataset.cat] = i.value));
      socket.emit('stopPress', answers);
    } }, '🛑 ¡STOP!'));
  } else if (g.phase === 'stopping') {
    card.append(h('h2', { style: 'text-align:center;font-size:48px' }, `🛑 ¡STOP${g.stoppedBy ? ` de ${g.stoppedBy}` : ''}!`), h('p', { class: 'sub', style: 'text-align:center' }, 'Lápices abajo… ✏️'));
  } else {
    card.append(h('p', {}, g.phase === 'review'
      ? (isHost() ? '👀 Revisen juntos las respuestas. Anfitrión/a: toca ✖ para anular una respuesta incorrecta y luego «Calcular puntos».' : '👀 Revisen las respuestas juntos. ¿Todas son correctas? ¡Díganlo en el chat!')
      : '✅ Puntos: 100 = respuesta única · 50 = repetida · 0 = vacía o incorrecta.'));
    const table = h('table', {}, h('tr', {}, h('th', {}, 'Jugador'), g.categories.map((c) => h('th', {}, c)), g.phase === 'scored' ? h('th', {}, 'Total') : null));
    g.all.forEach((row) => {
      table.append(h('tr', {}, h('td', {}, h('b', {}, row.name)), g.categories.map((c) => {
        const k = `${row.pid}|${c}`; const inv = g.invalid[k]; const pts = g.points?.[row.pid]?.[c];
        const cls = 'ans' + (inv ? ' x' : '') + (g.phase === 'scored' ? ` p${pts}` : '');
        return h('td', {}, row.answers[c] ? h('span', { class: cls }, row.answers[c], g.phase === 'scored' ? ` (${pts})` : '',
          isHost() && g.phase === 'review' ? h('button', { title: inv ? 'Aceptar' : 'Anular', onclick: () => socket.emit('host', 'stopInvalid', { pid: row.pid, cat: c }) }, inv ? '↩️' : '✖') : null) : h('span', { class: 'muted' }, '—'));
      }), g.phase === 'scored' ? h('td', {}, h('b', {}, g.lastPoints?.[row.pid] ?? 0)) : null));
    });
    card.append(h('div', { class: 'review' }, table));
  }
  return card;
}
const normC = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// ---------- TELENOVELA ----------
function renderNovela(g) {
  const sc = g.scene;
  const card = h('div', { class: 'card', style: 'background:linear-gradient(160deg,#fff 60%,#ffe3f1)' },
    h('h2', {}, `🎭 Telenovela: «${sc.title}»`),
    h('p', { class: 'sub' }, `📍 Lugar: ${sc.place}`, h('br'), `📜 ${sc.plot}`));
  const castList = h('div', { class: 'shelf' }, g.cast.map((c) => h('div', { class: 'item' + (c.pid === pid ? ' in' : '') }, h('div', { class: 'em' }, c.emoji), h('div', { class: 'nm' }, c.name), h('div', { class: 'pr', style: 'color:#8e2de2' }, c.role))));
  if (g.phase === 'casting' || g.phase === 'acting') {
    if (g.mine && !presenter) card.append(h('div', { class: 'list', style: 'background:#fff0f7;border-color:#ff5fa2;margin-bottom:14px' },
      h('h3', {}, `${g.mine.emoji} Tu papel: ${g.mine.role}`), h('p', { style: 'margin:4px 0' }, g.mine.desc),
      h('b', {}, '🤫 Tus frases secretas (¡úsalas en la escena!):'), h('ul', {}, g.mine.lines.map((l) => h('li', {}, `«${l}»`)))));
    card.append(h('p', {}, g.phase === 'casting'
      ? '🎬 Lean su papel. Cuando el/la anfitrión/a diga «¡Acción!», actúen la escena en voz alta o escríbanla en el chat. ¡Mucho drama! 😱'
      : h('span', {}, h('b', {}, '🎬 ¡En escena! '), 'Actúen y usen sus frases secretas. ', h('span', { class: 'timer', 'data-ends': g.endsAt }, ''))),
    h('p', { class: 'muted' }, h('i', {}, '🇧🇷 Leiam seu papel e atuem a cena em espanhol. Exagerem no drama!')));
    card.append(h('h3', {}, '🎞️ Reparto'), castList);
  } else if (g.phase === 'voting') {
    card.append(h('h3', {}, '🗳️ ¿Quién merece el premio a la mejor actuación?'),
      h('p', { class: 'muted' }, `Votos recibidos: ${g.votesIn} / ${g.cast.length}`),
      presenter ? h('p', { class: 'sub' }, '🗳️ Voten en su celular por la mejor actuación.') : h('div', { class: 'shelf' }, g.cast.filter((c) => c.pid !== pid).map((c) => h('div', { class: 'item' + (g.myVote === c.pid ? ' in' : '') },
        h('div', { class: 'em' }, c.emoji), h('div', { class: 'nm' }, c.name), h('div', { class: 'pr', style: 'color:#8e2de2' }, c.role),
        h('button', { class: 'btn small ' + (g.myVote === c.pid ? 'green' : 'yellow'), onclick: () => socket.emit('novelaVote', c.pid) }, g.myVote === c.pid ? '✅ Mi voto' : 'Votar')))));
  } else {
    card.append(h('h3', {}, '🏆 Premios de la noche'),
      g.results.length ? h('ol', { style: 'font-size:20px' }, g.results.map((r) => h('li', {}, `${r.votes === g.results[0].votes ? '🏆 ' : ''}${r.name} – ${r.role}: ${r.votes} voto(s), +${r.pts}`))) : h('p', {}, 'Nadie votó 😅'),
      h('p', { class: 'muted' }, 'Todos los actores reciben +30 por participar. ¡Bravo! 👏'));
  }
  return card;
}

// ---------- actualizaciones sin redibujar ----------
function updateLive() {
  const g = S.game;
  if (g?.type === 'tienda') { const f = $('#finishers'); if (f) { f.innerHTML = ''; f.append(...finishersNode(g)); } }
}
setInterval(() => {
  document.querySelectorAll('[data-ends]').forEach((el) => {
    const s = Math.max(0, Math.round((Number(el.dataset.ends) - Date.now()) / 1000));
    el.textContent = `⏱️ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  });
}, 250);
