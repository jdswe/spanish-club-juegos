/* Cliente: Spanish Languages Club · Fiesta de despedida 2026 */
const $ = (s, el = document) => el.querySelector(s);

// ---------- helpers DOM seguros (todo texto va por textContent) ----------
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  return el;
}
// avatar SVG: el código se valida con una expresión regular antes de dibujar
function av(code, size = 40) { const s = h('span', { class: 'av' }); s.innerHTML = Avatar.svg(Avatar.RE.test(code || '') ? code : 's1h0c0e0t0a0', size); return s; }
const fmt = (n) => '$' + Number(n).toLocaleString('es-CO');
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3200); }

// ---------- ventana propia (en vez de confirm/alert del navegador) ----------
function ask({ title, text = '', ok = 'Aceptar', cancel = 'Cancelar', tone = 'sun', extra = null }) {
  return new Promise((resolve) => {
    const m = $('#modal'); const acts = $('#modalActions');
    $('#modalTitle').textContent = title; $('#modalText').textContent = text;
    const ex = $('#modalExtra'); ex.innerHTML = ''; if (extra) ex.append(extra);
    acts.innerHTML = '';
    const close = (v) => { m.classList.add('hidden'); document.removeEventListener('keydown', onKey); resolve(v); };
    const onKey = (e) => { if (e.key === 'Escape') close(false); };
    if (cancel) acts.append(h('button', { class: 'btn', onclick: () => close(false) }, cancel));
    const okBtn = h('button', { class: `btn ${tone}`, onclick: () => close(true) }, ok);
    acts.append(okBtn);
    m.onclick = (e) => { if (e.target === m) close(false); };
    document.addEventListener('keydown', onKey);
    m.classList.remove('hidden'); okBtn.focus();
  });
}

// ---------- identidad persistente ----------
let pid = localStorage.getItem('slc_pid');
if (!pid) { pid = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2)); localStorage.setItem('slc_pid', pid); }
let avatar = localStorage.getItem('slc_avatar');
if (!Avatar.RE.test(avatar || '')) avatar = Avatar.random();
localStorage.setItem('slc_avatar', avatar);
let S = null; // estado de la sala
const socket = createSocket(pid);
let muted = localStorage.getItem('slc_muted') === '1';

// ---------- fondo: cosas típicas de cada país ----------
(function floaters() {
  // Colombia, Brasil, Argentina, México, Bolivia, Perú
  const items = ['🫓', '☕', '🌺', '⚽', '🥥', '🦜', '🧉', '🥩', '🌮', '🌶️', '🌵', '🦙', '🏔️', '🌽', '🥔', '🎸', '🥁', '💃'];
  const box = $('#floaters');
  items.forEach((e, i) => box.append(h('span', { style: `left:${(i * 5.6 + Math.random() * 3) % 100}%;animation-duration:${26 + Math.random() * 18}s;animation-delay:${-Math.random() * 40}s;font-size:${22 + Math.random() * 16}px` }, e)));
})();

$('#hostN').innerHTML = Avatar.svg('s1h1c1e1t0a4', 52);
$('#hostJ').innerHTML = Avatar.svg('s2h0c0e0t0a1', 52);

// ---------- confeti ----------
const cv = $('#confetti'); const cx = cv.getContext('2d'); let parts = [];
function confetti(n = 160) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  cv.width = innerWidth; cv.height = innerHeight;
  const col = ['#FFC93C', '#E63946', '#0FA36B', '#3A86FF', '#FF5D8F', '#7D4FD1'];
  const start = !parts.length;
  for (let i = 0; i < n; i++) parts.push({ x: innerWidth / 2 + (Math.random() - .5) * 200, y: innerHeight / 3, vx: (Math.random() - .5) * 16, vy: -Math.random() * 14 - 4, r: 5 + Math.random() * 6, c: col[i % col.length], a: Math.random() * 6, life: 0 });
  if (start) requestAnimationFrame(tick);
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

// ---------- 3D (Three.js) ----------
let ball3d = null; let lastBallWord = '';
function with3D(fn) { if (window.FX) fn(window.FX); else window.addEventListener('fx-ready', () => fn(window.FX), { once: true }); }
with3D((FX) => FX.lobby($('#hero3d')));
window.addEventListener('load', () => setTimeout(() => { if (!window.FX) $('#hero3d').classList.add('hidden'); }, 1500));

// ---------- CREADOR DE AVATAR ----------
const avState = Avatar.parse(avatar);
function drawAvatarMaker() {
  $('#avPreview').innerHTML = Avatar.svg(avatar, 150);
  const box = $('#avOptions'); box.innerHTML = '';
  for (const [k, opt] of Object.entries(Avatar.OPTIONS)) {
    if (k === 'c' && avState.h === 6) continue; // sin pelo: no hay color
    const step = (d) => { avState[k] = (avState[k] + d + opt.n) % opt.n; avatar = Avatar.encode(avState); localStorage.setItem('slc_avatar', avatar); drawAvatarMaker(); };
    const sw = k === 's' ? Avatar.SKIN[avState.s] : k === 'c' ? Avatar.HAIRC[avState.c] : k === 't' ? Avatar.SHIRT[avState.t].fill : null;
    box.append(h('div', { class: 'av-row' },
      h('button', { type: 'button', 'aria-label': `${opt.label}: anterior`, onclick: () => step(-1) }, '‹'),
      h('span', {}, sw ? h('i', { class: 'sw', style: `background:${sw}` }) : null, opt.names ? opt.names[avState[k]] : opt.label),
      h('button', { type: 'button', 'aria-label': `${opt.label}: siguiente`, onclick: () => step(1) }, '›')));
  }
}
$('#avRandom').onclick = () => { avatar = Avatar.random(); Object.assign(avState, Avatar.parse(avatar)); localStorage.setItem('slc_avatar', avatar); drawAvatarMaker(); };
drawAvatarMaker();

// ---------- ENTRADA ----------
$('#nameInput').value = localStorage.getItem('slc_name') || '';
const urlCode = new URLSearchParams(location.search).get('sala');
$('#codeInput').value = (urlCode || '').toUpperCase();
if (urlCode && !$('#nameInput').value) setTimeout(() => $('#nameInput').focus(), 300);

function join(create) {
  const name = $('#nameInput').value.trim();
  const code = $('#codeInput').value.trim().toUpperCase();
  const err = $('#joinErr');
  if (!name) { err.textContent = 'Escribe tu nombre para entrar.'; $('#nameInput').focus(); return; }
  if (!create && !code) { err.textContent = 'Escribe el código de 4 letras o crea una sala nueva.'; $('#codeInput').focus(); return; }
  localStorage.setItem('slc_name', name);
  const btns = [$('#joinBtn'), $('#createBtn')]; btns.forEach((b) => (b.disabled = true));
  err.classList.add('wait'); err.textContent = create ? 'Creando la sala…' : 'Buscando la sala…';
  socket.join({ name, avatar, code, create }).then((res) => {
    btns.forEach((b) => (b.disabled = false)); err.classList.remove('wait');
    if (res.error) { err.textContent = res.error; return; }
    err.textContent = '';
    localStorage.setItem('slc_code', res.code);
    sessionStorage.setItem('slc_in', res.code);
    history.replaceState(null, '', `?sala=${res.code}`);
    $('#lobby').classList.add('hidden'); $('#roomView').classList.remove('hidden'); $('#roomBadge').classList.remove('hidden'); $('#tabs').classList.remove('hidden');
    $('#roomCode').textContent = res.code;
    $('#msgs').innerHTML = ''; res.chat.forEach(addMsg); unread = 0; setTab('game');
  });
}
$('#joinBtn').onclick = () => join(false);
$('#createBtn').onclick = () => join(true);
$('#nameInput').addEventListener('keydown', (e) => e.key === 'Enter' && join(false));
$('#codeInput').addEventListener('keydown', (e) => e.key === 'Enter' && join(false));
function leaveRoom() { localStorage.removeItem('slc_code'); sessionStorage.removeItem('slc_in'); location.href = location.pathname; }
$('#leaveBtn').onclick = async () => {
  if (await ask({ title: '¿Salir de la sala?', text: 'Vuelves al inicio. Tus puntos quedan guardados si entras otra vez con el mismo código.', ok: 'Salir', cancel: 'Seguir jugando', tone: 'chili' })) leaveRoom();
};
$('#copyLink').onclick = async () => {
  const link = `${baseUrl()}?sala=${S?.code || ''}`;
  let copied = false;
  try { await navigator.clipboard.writeText(link); copied = true; } catch {}
  ask({ title: 'Invita a tus amigos', text: copied ? 'Enlace copiado. Pégalo en el chat de Teams o que escaneen el QR: ' : 'Comparte este enlace o que escaneen el QR: ', ok: 'Listo', cancel: null,
    extra: h('span', { class: 'invite' }, h('b', {}, link), qrNode(200)) });
};
const ICON_ON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_OFF = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const setMuteIcon = () => { $('#muteBtn').innerHTML = muted ? ICON_OFF : ICON_ON; $('#muteBtn').setAttribute('aria-label', muted ? 'Activar voz del bingo' : 'Silenciar voz del bingo'); };
setMuteIcon();
$('#muteBtn').onclick = () => { muted = !muted; localStorage.setItem('slc_muted', muted ? '1' : '0'); setMuteIcon(); if (!muted) speak('¡Hola!'); };

// nunca entra sola: el enlace solo deja escrito el código y la persona toca «Entrar a la sala»
socket.on('kicked', async () => {
  await ask({ title: 'Saliste de la sala', text: 'El anfitrión te sacó de esta sala.', ok: 'Volver al inicio', cancel: null });
  leaveRoom();
});

// ---------- PESTAÑAS (celular) ----------
let unread = 0;
const mobile = matchMedia('(max-width: 980px)');
function setTab(t) {
  document.body.dataset.tab = t;
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
  if (t === 'chat') { unread = 0; const box = $('#msgs'); box.scrollTop = box.scrollHeight; }
  $('#chatBadge').textContent = unread; $('#chatBadge').classList.toggle('hidden', !unread);
}
document.querySelectorAll('#tabs button').forEach((b) => (b.onclick = () => setTab(b.dataset.tab)));
setTab('game');

// ---------- CHAT ----------
const QUICK = ['¡Hola a todos!', '¡Qué chévere!', '¡Bacano!', '¿Cómo se dice…?', '¡Buena esa!', 'No entendí, ¿puedes repetir?', '¡Felicitaciones!', '¡Muchas gracias!', '¡Qué pena contigo!', 'Saudades… ¡digo, nostalgia!'];
QUICK.forEach((q) => $('#quick').append(h('button', { type: 'button', onclick: () => socket.emit('chat', q) }, q)));
const REACTS = [['👏', 'Aplausos'], ['😂', 'Risa'], ['❤️', 'Amor'], ['🎉', 'Fiesta'], ['🔥', 'Fuego'], ['🇨🇴', 'Colombia'], ['🇧🇷', 'Brasil'], ['🇦🇷', 'Argentina'], ['🇲🇽', 'México'], ['🇧🇴', 'Bolivia'], ['🇵🇪', 'Perú']];
REACTS.forEach(([e, n]) => $('#reacts').append(h('button', { type: 'button', title: n, 'aria-label': n, onclick: () => socket.emit('react', e) }, e)));
$('#chatForm').onsubmit = (e) => { e.preventDefault(); const v = $('#chatInput').value.trim(); if (v) socket.emit('chat', v); $('#chatInput').value = ''; };
function addMsg(m) {
  const box = $('#msgs');
  const stick = box.scrollTop + box.clientHeight > box.scrollHeight - 40;
  const last = box.lastElementChild;
  if (m.card === 'rules') {
    box.querySelectorAll('details.rules[open]').forEach((d) => d.removeAttribute('open')); // solo la última abierta
    box.append(h('details', { class: 'chat-card rules', open: true },
      h('summary', {}, h('span', { class: 'tag' }, 'Reglas'), m.title),
      h('ol', {}, m.steps.map((s) => h('li', {}, s))),
      h('p', { class: 'pt', lang: 'pt' }, '🇧🇷 ', m.pt)));
  } else if (m.card === 'topic' || m.card === 'friend') {
    box.append(h('div', { class: `chat-card cc-${m.card}` }, h('span', { class: 'tag' }, m.title), h('p', {}, m.text)));
  } else if (m.sys) {
    box.append(h('div', { class: 'msg sys' }, h('span', {}, m.text)));
  } else {
    const same = last && last.dataset.pid === m.pid; // mensajes seguidos de la misma persona van juntos
    box.append(h('div', { class: 'msg' + (m.pid === pid ? ' mine' : '') + (same ? ' cont' : ''), 'data-pid': m.pid },
      same ? h('span', { class: 'av-gap' }) : av(m.avatar, 30),
      h('div', { class: 'bubble' }, same ? null : h('span', { class: 'who' }, m.name), m.text)));
  }
  while (box.children.length > 150) box.firstChild.remove();
  if (stick) box.scrollTop = box.scrollHeight;
  if (mobile.matches && document.body.dataset.tab !== 'chat' && !m.sys) { unread++; $('#chatBadge').textContent = unread; $('#chatBadge').classList.remove('hidden'); }
}
socket.on('chat', addMsg);
socket.on('react', ({ emoji }) => { const s = h('span', { style: `left:${10 + Math.random() * 80}%` }, emoji); $('#floatReacts').append(s); setTimeout(() => s.remove(), 2500); });
socket.on('toast', toast);
socket.on('speak', speak);
socket.on('celebrate', () => confetti());

// ---------- MODO PRESENTADOR (para compartir pantalla en Teams) ----------
let lastKey = '';
let presenter = localStorage.getItem('slc_presenter') === '1';
function setPresenter(on, quiet) {
  presenter = on; localStorage.setItem('slc_presenter', on ? '1' : '0');
  document.body.classList.toggle('presenter', on);
  $('#presentBtn').setAttribute('aria-pressed', on ? 'true' : 'false');
  $('#presentBtn .lbl').textContent = on ? 'Presentando' : 'Presentar';
  if (on && !quiet) toast('Modo presentador: tu cartón, tu lista y tu papel quedan ocultos. Ya puedes compartir pantalla.');
  if (S) { lastKey = ''; render(); }
}
$('#presentBtn').onclick = () => { if (S && isHost()) setPresenter(!presenter); };
setPresenter(presenter, true);
// el enlace público de la app (en pruebas locales también se muestra este)
const PUBLIC_URL = 'https://jdswe.github.io/spanish-club-juegos/';
const baseUrl = () => (/^(localhost|127\.|\[::1\])/.test(location.host) ? PUBLIC_URL : `${location.origin}${location.pathname}`);
const joinUrl = () => baseUrl().replace(/^https?:\/\//, '').replace(/\/$/, '');
// QR con el enlace de la sala: al escanearlo se abre la página con el código ya puesto
const roomLink = () => `${baseUrl()}?sala=${S.code}`;
function qrNode(px) {
  const box = h('div', { class: 'qr', style: `width:${px}px;height:${px}px` });
  if (typeof qrcode !== 'function') { box.append(h('small', {}, 'QR no disponible')); return box; }
  const q = qrcode(0, 'M'); q.addData(roomLink()); q.make();
  const n = q.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  box.innerHTML = `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img" aria-label="Código QR para entrar a la sala ${S.code}"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#1B1840"/></svg>`;
  return box;
}
function joinStrip() {
  return h('div', { class: 'join-strip' }, qrNode(64), h('span', {}, 'Escanea o entra en'), h('b', { class: 'url' }, joinUrl()), h('span', {}, 'con el código'), h('b', { class: 'code' }, S.code));
}

// ---------- cuenta regresiva estilo concurso ----------
let lastGameId = undefined;
const GAME_NAMES = { bingo: 'Bingo', tienda: 'La Tienda', stop: 'Stop', novela: 'Telenovela' };
function countdown(name) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const el = $('#countdown'); el.classList.remove('hidden');
  const seq = ['3', '2', '1', '¡Ya!'];
  seq.forEach((n, i) => setTimeout(() => { el.innerHTML = ''; el.append(h('b', {}, n), h('span', {}, name)); }, i * 700));
  setTimeout(() => el.classList.add('hidden'), seq.length * 700);
}

socket.on('state', (st) => {
  const isNewGame = lastGameId !== undefined && st.gameId && st.gameId !== lastGameId;
  lastGameId = st.gameId || null;
  S = st;
  if (isNewGame) { countdown(GAME_NAMES[st.game?.type] || ''); setTab('game'); }
  render();
});
const isHost = () => S && S.hostPid === pid;

function render() {
  // solo el anfitrión puede presentar (poner el juego en pantalla grande)
  const canPresent = isHost();
  $('#presentBtn').classList.toggle('hidden', !canPresent);
  if (!canPresent && presenter) {
    presenter = false; localStorage.setItem('slc_presenter', '0');
    document.body.classList.remove('presenter');
    $('#presentBtn').setAttribute('aria-pressed', 'false'); $('#presentBtn .lbl').textContent = 'Presentar';
  }
  renderPlayers(); renderHostBar(); renderTopic();
  const g = S.game;
  const key = (presenter ? 'P' : '') + (!g ? (S.podium ? 'podium' + S.podium.title + JSON.stringify(S.podium.rows) : 'hall') : g.type === 'stop' ? `stop${g.round}${g.phase}` : g.type === 'tienda' ? `tienda${g.phase}${g.done}` : g.type === 'novela' ? `novela${g.phase}` : 'x');
  // en Stop (escribiendo) y Tienda no redibujamos los campos para no perder lo que se escribe
  if (g && !presenter && (g.type === 'stop' && g.phase === 'writing' || g.type === 'tienda' && g.phase === 'playing' && !g.done) && key === lastKey) { updateLive(); return; }
  lastKey = key;
  if (g?.type === 'stop' && g.phase === 'stopping' && stopSentFor !== `${S.gameId}-${g.round}` && document.querySelector('.cats input')) {
    stopSentFor = `${S.gameId}-${g.round}`; stopDirty = false; socket.emit('stopAnswers', stopAnswers());
  }
  const root = $('#game'); root.innerHTML = '';
  if (g && !presenter && ((g.type === 'bingo' && !g.card) || (g.type === 'tienda' && !g.list))) {
    root.append(h('div', { class: 'board' }, h('h2', {}, 'Repartiendo…'), h('p', { class: 'lead' }, 'Ya casi: en unos segundos aparece tu parte del juego.')));
    return;
  }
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
  const sorted = [...S.players].sort((a, b) => b.score - a.score);
  const LIMIT = 40; const myPos = sorted.findIndex((p) => p.pid === pid);
  sorted.forEach((p, i) => {
    if (i >= LIMIT && p.pid !== pid) return;
    const tools = isHost() && p.pid !== pid ? h('span', { class: 'tools' },
      h('button', { title: '+50 puntos por hablar bien en español', onclick: () => socket.emit('host', 'points', { pid: p.pid, pts: 50 }) }, '+50'),
      p.online ? h('button', { title: `Pasarle el rol de anfitrión a ${p.name}`, onclick: () => socket.emit('host', 'makeHost', { pid: p.pid }) }, '🎙️') : null,
      h('button', { title: `Sacar a ${p.name}`, onclick: async () => { if (await ask({ title: `¿Sacar a ${p.name}?`, text: 'Sale de la sala ahora. Puede volver a entrar con el código.', ok: 'Sacar', tone: 'chili' })) socket.emit('host', 'kick', { pid: p.pid }); } }, '✕')) : null;
    ol.append(h('li', { class: (p.pid === pid ? 'me ' : '') + (p.online ? '' : 'off') },
      h('span', { class: 'pos' }, i + 1), av(p.avatar, 34),
      h('span', { class: 'nm' }, p.name, p.pid === S.hostPid ? h('span', { class: 'host-mark' }, 'anfitrión') : null),
      tools, h('span', { class: 'sc' }, p.score)));
  });
  if (sorted.length > LIMIT) ol.append(h('li', { class: 'more' }, `${sorted.length} jugadores en total${myPos >= LIMIT ? `. Vas en el puesto ${myPos + 1}` : ''}`));
}

function renderTopic() {
  const t = $('#topic');
  if (!S.topic) return t.classList.add('hidden');
  const tp = typeof S.topic === 'string' ? { kind: 'Tema', text: S.topic } : S.topic;
  t.classList.remove('hidden'); t.innerHTML = '';
  t.append(h('span', { class: 'tag' }, tp.kind), h('span', {}, tp.text));
  if (isHost()) t.append(h('button', { title: 'Quitar tema', 'aria-label': 'Quitar tema', onclick: () => socket.emit('host', 'clearTopic') }, '✕'));
}

function renderHostBar() {
  const bar = $('#hostBar');
  if (!isHost()) return bar.classList.add('hidden');
  bar.classList.remove('hidden'); bar.innerHTML = '';
  const g = S.game;
  const b = (txt, cls, fn, title) => h('button', { class: `btn small ${cls}`, onclick: fn, title }, txt);
  bar.append(h('span', { class: 'who' }, '🎙️ Tú diriges'));
  if (!g) {
    if (S.podium) bar.append(b('Volver al salón', '', () => socket.emit('host', 'end')));
  } else {
    // al terminar una ronda: la siguiente, o los resultados finales si era la última
    const roundOver = (g.type === 'bingo' && g.phase === 'over') || (g.type === 'tienda' && g.phase === 'over') || (g.type === 'stop' && g.phase === 'scored') || (g.type === 'novela' && g.phase === 'results');
    const more = (g.round || 1) < (g.totalRounds || 1);
    const nextRound = async () => {
      if (g.type === 'stop' && g.pickLetter) { const letter = await pickLetter(g.used || []); if (letter) socket.emit('host', 'next', { letter }); }
      else socket.emit('host', 'next');
    };
    if (roundOver) bar.append(more ? b(`Siguiente ronda (${g.round + 1} de ${g.totalRounds})`, 'sun', nextRound) : b('🏆 Ver resultados finales', 'sun', () => socket.emit('host', 'results')));
    if (g.type === 'bingo' && g.phase === 'playing') bar.append(b('Cantar palabra', 'sun', () => socket.emit('host', 'bingoCall')), b(g.auto ? 'Pausar automático' : 'Automático cada 10 s', '', () => socket.emit('host', 'bingoAuto', { seconds: 10 })));
    if (g.type === 'tienda' && g.phase === 'playing') bar.append(b('Cerrar la tienda', '', () => socket.emit('host', 'tiendaEnd')));
    if (g.type === 'stop' && g.phase === 'writing') bar.append(b('¡Tiempo!', '', () => socket.emit('host', 'stopForce')));
    if (g.type === 'stop' && g.phase === 'review') bar.append(b('Calcular puntos', 'sun', () => socket.emit('host', 'stopScore')));
    if (g.type === 'novela' && g.phase === 'casting') bar.append(b('¡Acción!', 'sun', () => socket.emit('host', 'novelaAction')));
    if (g.type === 'novela' && g.phase === 'acting') bar.append(b('Terminar y votar', 'sun', () => socket.emit('host', 'novelaVote')));
    if (g.type === 'novela' && g.phase === 'voting') bar.append(b('Ver ganador', 'sun', () => socket.emit('host', 'novelaResults')));
    bar.append(h('span', { class: 'sep' }), b('Terminar y ver resultados', '', () => socket.emit('host', 'results')), b('Reglas al chat', '', () => socket.emit('host', 'howto')), b('Volver al salón', '', () => socket.emit('host', 'end')));
  }
  bar.append(h('span', { class: 'sep' }), b('Tema de charla', '', () => socket.emit('host', 'topic')), b('Falso amigo', '', () => socket.emit('host', 'falseFriend')));
}

// ---------- SALÓN (estilo concurso: código grande y la gente llegando) ----------
// Opciones de cada juego antes de empezar (se recuerdan para la próxima vez)
const SETUP = {
  bingo: { title: 'Bingo', fields: [
    ['rounds', 'Partidas', [[1, '1'], [2, '2'], [3, '3']], 1],
    ['winners', 'Ganadores por partida', [[1, '1'], [2, '2'], [3, '3']], 3],
    ['mode', 'Para ganar', [['linea', 'Una línea'], ['lleno', 'Cartón lleno']], 'linea'],
    ['showWords', 'Palabra escrita en el cartón', [[false, 'No'], [true, 'Sí (más fácil)']], false]] },
  tienda: { title: 'La Tienda', fields: [
    ['rounds', 'Rondas', [[1, '1'], [2, '2'], [3, '3']], 1],
    ['showDigits', 'Precios también en números', [[false, 'No'], [true, 'Sí (más fácil)']], false]] },
  stop: { title: 'Stop', fields: [
    ['rounds', 'Rondas (una letra por ronda)', [[1, '1'], [3, '3'], [5, '5']], 3],
    ['seconds', 'Tiempo por ronda', [[60, '1 min'], [90, '1:30'], [120, '2 min'], [180, '3 min']], 120],
    ['letterMode', 'Letra', [['azar', 'Al azar'], ['elegir', 'La elijo yo']], 'azar']] },
  novela: { title: 'Telenovela', fields: [
    ['rounds', 'Escenas', [[1, '1'], [2, '2'], [3, '3']], 1],
    ['minutes', 'Tiempo para actuar', [[3, '3 min'], [5, '5 min'], [8, '8 min']], 5]] },
};
async function startGame(type) {
  const cfg = SETUP[type];
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(`slc_setup_${type}`)) || {}; } catch {}
  const opts = { type };
  const box = h('div', { class: 'setup' });
  for (const [key, label, choices, def] of cfg.fields) {
    opts[key] = key in saved && choices.some(([v]) => v === saved[key]) ? saved[key] : def;
    const row = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
    choices.forEach(([v, txt]) => row.append(h('button', { type: 'button', role: 'radio', 'aria-checked': String(opts[key] === v), onclick: (e) => {
      opts[key] = v; row.querySelectorAll('button').forEach((x) => x.setAttribute('aria-checked', String(x === e.currentTarget)));
    } }, txt)));
    box.append(h('div', { class: 'setup-field' }, h('span', {}, label), row));
  }
  if (!(await ask({ title: cfg.title, text: 'Elige cómo se va a jugar.', ok: 'Empezar', extra: box }))) return;
  const keep = { ...opts }; delete keep.type; localStorage.setItem(`slc_setup_${type}`, JSON.stringify(keep));
  if (type === 'stop' && opts.letterMode === 'elegir') { opts.letter = await pickLetter([]); if (!opts.letter) return; }
  socket.emit('host', 'start', opts);
}
// el anfitrión elige la letra de la ronda (las ya usadas no se pueden repetir)
const ALL_LETTERS = 'ABCDEFGHIJLMNOPRSTUVZ'.split('');
async function pickLetter(used) {
  let chosen = null;
  const grid = h('div', { class: 'letters' });
  const free = ALL_LETTERS.filter((l) => !used.includes(l));
  ALL_LETTERS.forEach((l) => grid.append(h('button', { type: 'button', role: 'radio', 'aria-checked': 'false', disabled: used.includes(l), onclick: (e) => {
    chosen = l; grid.querySelectorAll('button').forEach((x) => x.setAttribute('aria-checked', String(x === e.currentTarget)));
  } }, l)));
  grid.append(h('button', { type: 'button', class: 'rnd', onclick: (e) => {
    chosen = free[Math.floor(Math.random() * free.length)];
    grid.querySelectorAll('button').forEach((x) => x.setAttribute('aria-checked', String(x.textContent === chosen)));
  } }, 'Al azar'));
  const ok = await ask({ title: 'Elige la letra', text: 'Toca la letra de esta ronda.', ok: 'Empezar ronda', extra: grid });
  return ok ? (chosen || free[Math.floor(Math.random() * free.length)]) : null;
}
function renderHall() {
  const online = S.players.filter((p) => p.online);
  const host = isHost();
  const tiles = [
    ['bingo', '🎱', 'Bingo', 'Escucha la palabra y márcala en tu cartón.'],
    ['tienda', '🛒', 'La Tienda', 'Compra tu lista con pesos colombianos.'],
    ['stop', '✋', 'Stop', 'Una letra y muchas categorías. ¡Rápido!'],
    ['novela', '🎭', 'Telenovela', 'Recibe un papel secreto y actúa con drama.'],
  ].map(([t, ic, name, desc]) => h(host ? 'button' : 'div', { class: `game-tile t-${t}`, onclick: host ? () => startGame(t) : null, title: host ? `Empezar ${name}` : null },
    h('span', { class: 'ic' }, ic), h('b', {}, name), h('span', {}, desc)));
  return h('div', { class: 'board hall' },
    host || presenter ? h('div', { class: 'stage-join' },
      h('div', { class: 'join-way' }, h('b', {}, 'Escanea con la cámara'), qrNode(170), h('span', { lang: 'pt' }, 'Escaneie com a câmera')),
      h('div', { class: 'join-or' }, 'o'),
      h('div', { class: 'join-way' }, h('b', {}, 'Abre'), h('div', { class: 'url' }, joinUrl()), h('span', {}, 'y escribe el código'), h('div', { class: 'big-code' }, S.code), h('span', { lang: 'pt' }, 'Abra o link e digite o código'))) : null,
    h('p', { class: 'count' }, `${online.length} ${online.length === 1 ? 'persona conectada' : 'personas conectadas'}`),
    h('div', { class: 'waiting' }, online.slice(-48).map((p) => h('div', { class: 'pl' }, av(p.avatar, online.length > 24 ? 44 : 64), p.name)), online.length > 48 ? h('div', { class: 'pl more' }, `+${online.length - 48} más`) : null),
    h('h2', {}, host ? 'Elige un juego' : 'Esperando a que el anfitrión elija un juego'),
    h('p', { class: 'lead', style: 'margin:0 auto' }, host ? 'Toca un juego para empezar. Todos lo verán en su pantalla.' : 'Mientras tanto, charla en español en el chat.'),
    h('div', { class: 'games' }, tiles),
    h('div', { class: 'how' },
      h('h3', {}, '¿Cómo funciona?'),
      h('ol', {},
        h('li', {}, 'Cada persona juega en su propio celular o computador: su cartón, su lista o su papel.'),
        h('li', {}, 'Todos entran a la misma sala con el código o con el enlace de la sala (arriba).'),
        h('li', {}, 'El anfitrión elige el juego. Las reglas aparecen aquí y en el chat.'),
        h('li', {}, 'Los puntos se suman en vivo. ¡Hablen en español!')),
      h('p', { lang: 'pt', class: 'meta' }, 'Cada um joga na sua própria tela. O anfitrião escolhe o jogo e as regras aparecem no chat.')));
}

// ---------- RESULTADOS (podio) ----------
function renderPodium(pd) {
  const top = pd.rows.filter((x) => x.gained > 0).slice(0, 3); const order = [top[1], top[0], top[2]];
  const podium = h('div', { class: 'podium' }, order.map((x, i) => x ? h('div', { class: `pstep s${[2, 1, 3][i]}` },
    av(x.avatar, [72, 96, 64][i]), h('div', { class: 'pname' }, x.name), h('div', { class: 'ppts' }, `+${x.gained}`),
    h("div", { class: "pblock" }, [2, 1, 3][i])) : h("div", { class: "pstep" })));
  const rest = pd.rows.filter((x) => !top.includes(x));
  return h('div', { class: 'board results' },
    h('h2', {}, `Resultados de ${pd.title}`),
    h('p', { class: 'lead', style: 'margin:0 auto' }, `${pd.rounds ? `${pd.rounds} ${pd.rounds > 1 ? 'rondas' : 'ronda'}. ` : ''}Puntos ganados en este juego. ¡Felicitaciones a todos!`, h('span', { lang: 'pt' }, 'Parabéns a todos!')),
    podium, h('div', { class: 'podium-floor' }),
    !top.length ? h('p', { class: 'lead' }, 'Nadie sumó puntos esta vez. ¡A la próxima!') : null,
    rest.length ? h('ol', { class: 'rest', start: top.length + 1 }, rest.map((x) => h('li', {}, av(x.avatar, 28), x.name, h('span', {}, `+${x.gained}`)))) : null,
    h('p', { class: 'meta' }, 'La tabla de puntajes muestra el total de la fiesta.'));
}

const roundTag = (g) => ((g.totalRounds || 1) > 1 ? h('span', { class: 'round-tag' }, `Ronda ${g.round} de ${g.totalRounds}`) : null);

// ---------- BINGO ----------
function callerBox(g) {
  const slot = h('div', { class: 'ball-slot' });
  if (g.last) {
    if (window.FX) {
      if (!ball3d) ball3d = window.FX.ball();
      slot.append(ball3d.el);
      if (lastBallWord !== g.last.es) { lastBallWord = g.last.es; requestAnimationFrame(() => ball3d.show(g.last.es, g.last.emoji, g.called.length)); }
    } else slot.append(h('div', { class: 'ball-2d' }, h('i', {}, g.last.emoji)));
  } else slot.append(h('div', { class: 'ball-2d' }, h('i', {}, '?')));
  return h('div', { class: 'caller' },
    h('div', { class: 'cap' }, g.last ? `Palabra ${g.called.length}` : 'Todavía no hay palabras'),
    slot,
    h('div', { class: 'now' }, g.last ? g.last.es : (isHost() ? 'Toca «Cantar palabra»' : 'Esperando al anfitrión…')),
    g.last ? h('button', { class: 'again', onclick: () => speak(g.last.es) }, 'Escuchar otra vez') : null);
}
function renderBingo(g) {
  const winners = g.winners.length ? h('p', { class: 'winners' }, `¡BINGO! ${g.winners.join(', ')}`) : null;
  const called = h('div', { class: 'called' }, [...g.called].reverse().map((w) => h('span', {}, `${w.emoji} ${w.es}`)));
  const meta = h('p', { class: 'meta' }, `Cantadas: ${g.called.length}. Quedan: ${g.remaining}.`);
  if (presenter) {
    return h('div', { class: 'board' },
      h('h2', {}, 'Bingo de palabras', roundTag(g)),
      h('p', { class: 'lead' }, 'Escuchen la palabra y márquenla en el cartón de su celular. Una línea completa es ¡BINGO!', h('span', { lang: 'pt' }, 'Ouçam a palavra e marquem no cartão do celular.')),
      h('div', { class: 'bingo-wrap present' }, callerBox(g), h('div', {}, winners, meta, called)),
      g.phase === 'over' ? h('p', { class: 'winners' }, 'Juego terminado') : null);
  }
  const card = h('div', { class: 'bcard' });
  g.card.forEach((c, i) => {
    if (c.free) return card.append(h('div', { class: 'cell free' }, 'LIBRE'));
    card.append(h('button', { class: 'cell' + (g.marks.includes(i) ? ' on' : ''), 'aria-label': c.es, onclick: (e) => {
      if (g.called.some((w) => w.es === c.es)) e.currentTarget.classList.add('on'); // se pinta al instante
      socket.emit('bingoMark', i);
    }, title: g.showWords ? c.es : '' }, c.emoji, g.showWords ? h('small', {}, c.es) : null));
  });
  return h('div', { class: 'board' },
    h('h2', {}, 'Bingo de palabras', roundTag(g)),
    h('p', { class: 'lead' }, g.full ? 'Escucha la palabra en español y toca su dibujo. Para ganar necesitas el cartón lleno: ¡todas las casillas!' : 'Escucha la palabra en español y toca su dibujo. Línea horizontal, vertical o diagonal: ¡BINGO!', h('span', { lang: 'pt' }, 'Ouça a palavra em espanhol e marque o desenho.')),
    h('div', { class: 'bingo-wrap' },
      h('div', {}, h('div', { class: 'bhead' }, ...'BINGO'.split('').map((l) => h('span', {}, l))), card,
        g.phase === 'playing' ? h('button', { class: 'btn sun big block', style: 'margin-top:16px', onclick: () => socket.emit('bingoClaim') }, '¡BINGO!') : h('p', { class: 'winners' }, 'Juego terminado')),
      h('div', {}, callerBox(g), winners, meta, called)));
}

// ---------- LA TIENDA ----------
let cart = {}; let totalInput = ''; let cartGame = '';
const SAY = h('div', { class: 'note' }, h('b', {}, 'Practica en voz alta: '), '«Buenas, vecino. ¿Me regala…?», «¿Cuánto vale…?», «¿Me da la cuenta, por favor?»', h('span', { lang: 'pt', style: 'display:block' }, '"¿Me regala…?" é a forma colombiana educada de pedir algo.'));
function renderTienda(g) {
  const title = h('h2', {}, 'La tienda de doña Nataly y don José', roundTag(g));
  if (presenter) {
    const shelf = h('div', { class: 'shelf' }, D.SHOP_ITEMS.map((it) => h('div', { class: 'item' },
      h('div', { class: 'em' }, it.emoji), h('div', { class: 'nm' }, it.one), h('div', { class: 'pr' }, D.pesos(it.price), g.showDigits ? h('div', {}, fmt(it.price)) : null))));
    return h('div', { class: 'board' }, h('div', { class: 'awning' }), title,
      h('p', { class: 'lead' }, 'Cada uno tiene su propia lista en el celular. Compren exactamente eso, sumen y paguen.', h('span', { lang: 'pt' }, 'Cada um tem sua lista no celular. Comprem, somem e paguem!')),
      h('div', { class: 'note paid' }, finishersNode(g)),
      g.phase === 'over' ? h('p', { class: 'winners' }, 'La tienda cerró. ¡Gracias por su compra!') : null,
      SAY.cloneNode(true), h('h3', {}, 'Productos y precios'), shelf);
  }
  const gameId = g.list.map((l) => l.id + l.qty).join();
  if (gameId !== cartGame) { cart = {}; totalInput = ''; cartGame = gameId; }
  const shelf = h('div', { class: 'shelf' });
  D.SHOP_ITEMS.forEach(({ id, emoji, one, price }) => {
    const q = cart[id] || 0;
    shelf.append(h('div', { class: 'item' + (q ? ' in' : ''), 'data-id': id },
      h('div', { class: 'em' }, emoji), h('div', { class: 'nm' }, one),
      h('div', { class: 'pr' }, D.pesos(price), g.showDigits ? h('div', {}, fmt(price)) : null),
      g.done || g.phase !== 'playing' ? null : h('div', { class: 'qty' },
        h('button', { 'aria-label': `Quitar ${one}`, onclick: () => setQty(id, -1) }, '−'), h('b', { class: 'q' }, q), h('button', { 'aria-label': `Agregar ${one}`, onclick: () => setQty(id, 1) }, '+'))));
  });
  const side = h('div', {},
    h('div', { class: 'list' }, h('h3', {}, 'Mi lista de compras'),
      h('ul', {}, g.list.map((l) => h('li', {}, `${l.emoji} ${l.text}`))),
      h('div', { class: 'budget' }, h('b', {}, 'Presupuesto: '), g.budgetWords)),
    g.done ? h('div', { class: 'note paid' }, h('b', {}, `¡Compra lista! Terminaste en el puesto ${g.place}.`), ' Ahora ayuda a tus compañeros en el chat.')
      : g.phase === 'playing' ? h('div', { class: 'pay' },
        h('label', { for: 'totalIn' }, '¿Cuánto es el total? (en números)'),
        h('input', { id: 'totalIn', inputmode: 'numeric', placeholder: 'Ej: 12500', value: totalInput, oninput: (e) => (totalInput = e.target.value) }),
        h('button', { class: 'btn jungle block', style: 'margin-top:10px', onclick: () => socket.emit('tiendaBuy', cart, Number(String(totalInput).replace(/\D/g, ''))) }, 'Pagar')) : null,
    SAY.cloneNode(true),
    h('div', { class: 'note', id: 'finishers' }, finishersNode(g)));
  return h('div', { class: 'board' }, h('div', { class: 'awning' }), title,
    h('p', { class: 'lead' }, 'Lee tu lista, compra exactamente esas cantidades y escribe el total. Los precios están en palabras. ¡Quien paga primero gana más puntos!', h('span', { lang: 'pt' }, 'Os preços estão escritos por extenso. Some tudo e pague!')),
    g.phase === 'over' ? h('p', { class: 'winners' }, 'La tienda cerró. ¡Gracias por su compra!') : null,
    h('div', { class: 'shop-wrap' }, shelf, side));
}
function finishersNode(g) {
  return g.finished.length ? [h('b', {}, 'Ya pagaron: '), g.finished.map((f, i) => `${i + 1}. ${f.name} (+${f.pts})`).join(', ')] : [h('span', { class: 'meta' }, 'Nadie ha pagado todavía.')];
}
function setQty(id, d) {
  cart[id] = Math.max(0, Math.min(9, (cart[id] || 0) + d));
  const el = document.querySelector(`.item[data-id="${id}"]`);
  if (el) { $('.q', el).textContent = cart[id]; el.classList.toggle('in', cart[id] > 0); }
}

// ---------- STOP ----------
let stopDirty = false, stopSentFor = '';
const stopAnswers = () => { const a = {}; document.querySelectorAll('.cats input').forEach((i) => (a[i.dataset.cat] = i.value)); return a; };
setInterval(() => { if (stopDirty && S?.game?.type === 'stop' && S.game.phase === 'writing') { stopDirty = false; socket.emit('stopAnswers', stopAnswers()); } }, 3000);
function renderStop(g) {
  const head = h('div', { class: 'stop-head' }, h('div', { class: 'letter' }, g.letter),
    h('div', {}, h('h2', { style: 'margin:0' }, 'Stop', roundTag(g) || h('span', { class: 'round-tag' }, 'Ronda única')),
      h('p', { class: 'lead', style: 'margin:4px 0' }, `Escribe una palabra que empiece con «${g.letter}» en cada categoría.`, h('span', { lang: 'pt' }, 'Uma palavra em espanhol com essa letra para cada categoria.')),
      g.phase === 'writing' || g.phase === 'stopping' ? h('div', { class: 'timer', 'data-ends': g.endsAt }, '') : null));
  const card = h('div', { class: 'board' }, head);
  if (g.phase === 'writing' && presenter) {
    card.append(h('div', { class: 'cat-chips' }, g.categories.map((c) => h('span', {}, ...catLabel(c)))),
      h('p', { class: 'lead', style: 'text-align:center;margin:20px auto 0' }, 'Escriban en su celular. Quien termine primero, ¡grita STOP!'));
  } else if (g.phase === 'writing') {
    const grid = h('div', { class: 'cats' });
    g.categories.forEach((c, n) => {
      const id = `cat${n}`;
      const inp = h('input', { id, 'data-cat': c, value: g.mine[c] || '', maxlength: 40, autocomplete: 'off', placeholder: `${g.letter}…` });
      const check = () => { const ok = normC(inp.value).startsWith(normC(g.letter)); inp.classList.toggle('ok', ok); inp.classList.toggle('bad', !!inp.value && !ok); };
      inp.addEventListener('input', () => { check(); stopDirty = true; });
      check();
      grid.append(h('div', {}, h('label', { for: id }, ...catLabel(c)), inp));
    });
    card.append(grid, h('button', { class: 'btn chili big block', style: 'margin-top:18px', onclick: () => {
      const answers = {}; document.querySelectorAll('.cats input').forEach((i) => (answers[i.dataset.cat] = i.value));
      socket.emit('stopPress', answers);
    } }, '¡STOP!'));
  } else if (g.phase === 'stopping') {
    card.append(h('div', { class: 'stop-big' }, `¡STOP${g.stoppedBy ? ` de ${g.stoppedBy}` : ''}!`), h('p', { class: 'lead', style: 'text-align:center;margin:0 auto' }, 'Lápices abajo…'));
  } else {
    card.append(h('p', { class: 'lead' }, g.phase === 'review'
      ? (isHost() ? 'Revisen juntos las respuestas. Toca ✕ para anular una respuesta incorrecta y luego «Calcular puntos».' : 'Revisen juntos las respuestas. ¿Todas son correctas? Díganlo en el chat.')
      : 'Puntos: 100 si nadie más la escribió, 50 si se repite, 0 si está vacía o es incorrecta.'));
    const table = h('table', {}, h('tr', {}, h('th', {}, 'Jugador'), g.categories.map((c) => h('th', {}, ...catLabel(c))), g.phase === 'scored' ? h('th', {}, 'Total') : null));
    g.all.forEach((row) => {
      table.append(h('tr', {}, h('td', {}, h('b', {}, row.name)), g.categories.map((c) => {
        const k = `${row.pid}|${c}`; const inv = g.invalid[k]; const pts = g.points?.[row.pid]?.[c];
        const cls = 'ans' + (inv ? ' x' : '') + (g.phase === 'scored' ? ` p${pts}` : '');
        return h('td', {}, row.answers[c] ? h('span', { class: cls }, row.answers[c], g.phase === 'scored' ? ` (${pts})` : '',
          isHost() && g.phase === 'review' ? h('button', { title: inv ? 'Aceptar' : 'Anular', 'aria-label': inv ? 'Aceptar' : 'Anular', onclick: () => socket.emit('host', 'stopInvalid', { pid: row.pid, cat: c }) }, inv ? '↩' : '✕') : null) : h('span', { class: 'meta' }, '—'));
      }), g.phase === 'scored' ? h('td', {}, h('b', {}, g.lastPoints?.[row.pid] ?? 0)) : null));
    });
    card.append(h('div', { class: 'review' }, table));
  }
  return card;
}
// nombre de cada categoría en portugués (para que los amigos de Brasil se sientan en casa)
const CAT_PT = { Nombre: 'Nome', Apellido: 'Sobrenome', Ciudad: 'Cidade', País: 'País', Color: 'Cor', Fruta: 'Fruta', Cosa: 'Coisa' };
const catLabel = (c) => [c, CAT_PT[c] && CAT_PT[c] !== c ? h('small', { class: 'pt', lang: 'pt' }, CAT_PT[c]) : null];
const normC = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// ---------- TELENOVELA ----------
function renderNovela(g) {
  const sc = g.scene;
  const card = h('div', { class: 'board novela' },
    h('h2', {}, `«${sc.title}»`, roundTag(g)),
    h('div', { class: 'scene' }, h('span', {}, h('b', {}, 'Lugar: '), sc.place), h('span', {}, sc.plot)));
  const actor = (c, extra) => h('div', { class: 'actor' + (c.pid === pid ? ' me' : '') + (g.myVote === c.pid ? ' voted' : '') },
    h('span', { style: 'font-size:34px' }, c.emoji), h('b', {}, c.name), h('small', {}, c.role), extra || null);
  if (g.phase === 'casting' || g.phase === 'acting') {
    if (g.mine && !presenter) card.append(h('div', { class: 'role-card' },
      h('h3', {}, `${g.mine.emoji} Tu papel: ${g.mine.role}`), h('p', { style: 'margin:4px 0' }, g.mine.desc),
      h('b', {}, 'Tus frases secretas (úsalas en la escena):'), h('ul', {}, g.mine.lines.map((l) => h('li', {}, `«${l}»`)))));
    card.append(h('p', { class: 'lead' }, g.phase === 'casting'
      ? 'Lean su papel. Cuando el anfitrión diga «¡Acción!», actúen la escena en voz alta o escríbanla en el chat. ¡Mucho drama!'
      : h('span', {}, h('b', {}, '¡En escena! '), 'Actúen y usen sus frases secretas. ', h('span', { class: 'timer', 'data-ends': g.endsAt }, ''))),
    h('p', { class: 'meta', lang: 'pt' }, 'Leiam seu papel e atuem a cena em espanhol. Exagerem no drama!'));
    card.append(h('h3', {}, 'Reparto'), h('div', { class: 'cast' }, g.cast.map((c) => actor(c))));
  } else if (g.phase === 'voting') {
    card.append(h('h3', {}, '¿Quién merece el premio a la mejor actuación?'),
      h('p', { class: 'meta' }, `Votos: ${g.votesIn} de ${g.cast.length}`),
      presenter ? h('p', { class: 'lead' }, 'Voten en su celular por la mejor actuación.') : h('div', { class: 'cast' }, g.cast.filter((c) => c.pid !== pid).map((c) => actor(c,
        h('button', { class: 'btn small ' + (g.myVote === c.pid ? 'jungle' : 'sun'), onclick: () => { socket.emit('novelaVote', c.pid); if (c.pid !== pid) { g.myVote = c.pid; lastKey = ''; render(); } } }, g.myVote === c.pid ? 'Mi voto' : 'Votar')))));
  } else {
    card.append(h('h3', {}, 'Premios de la noche'),
      g.results.length ? h('ol', { style: 'font-size:20px' }, g.results.map((r) => h('li', {}, `${r.votes === g.results[0].votes ? '🏆 ' : ''}${r.name}, ${r.role}: ${r.votes} ${r.votes === 1 ? 'voto' : 'votos'}, +${r.pts}`))) : h('p', {}, 'Nadie votó.'),
      h('p', { class: 'meta' }, 'Todos los actores reciben +30 por participar. ¡Bravo!'));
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
    el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  });
}, 250);
