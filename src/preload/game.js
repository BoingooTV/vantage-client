// Vantage in-game UI. Runs in an isolated world (contextIsolation), so the game
// page can't reach these functions or IPC. All user/remote text goes through
// textContent; innerHTML is only used for the static SVG icons below.
const { ipcRenderer } = require('electron');

const ICON = {
  discord: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.865-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.74 19.74 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.11 13.11 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>',
  live: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="5"/><path d="M4.9 4.9a10 10 0 0 0 0 14.2l1.4-1.4a8 8 0 0 1 0-11.4zm14.2 0-1.4 1.4a8 8 0 0 1 0 11.4l1.4 1.4a10 10 0 0 0 0-14.2z" opacity=".6"/></svg>',
  rec: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="7"/></svg>',
  clip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h3l2-3h6l2 3h3v12H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A10 10 0 0 1 22 12a17 17 0 0 1-2.2 3.2M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  music: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 18V5l12-2v13a3 3 0 1 1-2-2.8V7.4l-8 1.4V18a3 3 0 1 1-2-2.8z"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4v16l13-8z"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 4v16l10-8zM17 4h2v16h-2z"/></svg>',
  prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 4v16L9 12zM5 4h2v16H5z"/></svg>',
  github: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 .5a11.5 11.5 0 0 0-3.6 22.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.5-1.4-1.3-1.8-1.3-1.8-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.4 11.4 0 0 1 6 0C17.4 4.6 18.4 5 18.4 5c.6 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A11.5 11.5 0 0 0 12 .5z"/></svg>',
  logo: '<svg viewBox="0 0 64 64"><defs><linearGradient id="vtg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--vt-accent)"/><stop offset="1" style="stop-color:var(--vt-accent2)"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="url(#vtg)"/><path d="M16 18h9l7 18 7-18h9L36 48h-8z" fill="#fff"/></svg>'
};

const THEMES = { midnight: 'Midnight', crimson: 'Crimson Live', ocean: 'Ocean', sakura: 'Sakura', toxic: 'Toxic', blurple: 'Blurple', mono: 'Mono Light' };
const TABS = ['Dashboard', 'Performance', 'Integrations', 'Discord', 'Appearance', 'Community', 'Hotkeys', 'About'];

let uid = 0, snap = null, st = null, root, ui = {}, menuOpen = false, tab = 'Dashboard', chatLog = [];
const invoke = (...a) => ipcRenderer.invoke(...a);
const act = (name, arg) => invoke('action', name, arg);
const get = (p, o = snap && snap.config) => p.split('.').reduce((x, k) => (x == null ? x : x[k]), o);
const setCfg = (p, v) => invoke('cfg:set', p, v).then(s => { snap = s; applyConfig(); });

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'class') el.className = v;
    else if (k === 'icon') el.innerHTML = (ICON[v] || '').replace(/vtg/g, 'vtg' + (++uid)); // unique gradient ids
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = !!v;
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}
const ic = (name, cls = 'vt-ic') => h('span', { class: cls, icon: name });
const fmt = ms => { const s = Math.max(0, Math.floor(ms / 1000)); const hh = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (hh ? hh + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };

// ---------------------------------------------------------------- HUD build
function build() {
  root = h('div', { id: 'vt-root' });
  ui.fps = h('div', { class: 'vt-fps' }, '— FPS');
  ui.badge = h('div', { class: 'vt-badge' });
  ui.toasts = h('div', { class: 'vt-toasts' });
  ui.chat = h('div', { class: 'vt-chat' });
  ui.np = h('div', { class: 'vt-np' });
  ui.cross = h('img', { class: 'vt-cross', alt: '' });
  ui.privacy = h('div', { class: 'vt-privacy' },
    h('div', { class: 'vt-privacy-card' }, h('div', { class: 'vt-logo-lg', icon: 'logo' }), h('h1', null, 'Be right back'), h('p', null, 'Privacy screen is on. Press ', h('kbd', { class: 'vt-k-privacy' }, 'F9'), ' to return.')));
  ui.menu = h('div', { class: 'vt-menu-wrap' });
  root.append(ui.fps, ui.badge, ui.np, ui.chat, ui.cross, ui.toasts, ui.privacy, ui.menu);
  document.body.append(root);

  // Keep keys typed in our UI away from the game.
  for (const ev of ['keydown', 'keyup', 'keypress']) ui.menu.addEventListener(ev, e => { if (menuOpen) e.stopPropagation(); });
  ui.menu.addEventListener('mousedown', e => e.stopPropagation());

  let frames = 0, last = performance.now();
  const loop = now => { frames++; if (now - last >= 500) { ui.fps.textContent = Math.round(frames * 1000 / (now - last)) + ' FPS'; frames = 0; last = now; } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  setInterval(renderBadge, 1000);
}

function applyConfig() {
  if (!root || !snap) return;
  const u = snap.config.ui;
  root.dataset.theme = u.theme;
  u.accent ? root.style.setProperty('--vt-accent', u.accent) : root.style.removeProperty('--vt-accent');
  ui.fps.hidden = !u.showFps;
  ui.chat.hidden = !u.showChat;
  ui.chat.dataset.side = u.chatSide;
  ui.chat.style.opacity = u.chatOpacity;
  const ch = u.crosshair;
  ui.cross.hidden = !(ch.enabled && /^https:\/\//.test(ch.url));
  if (!ui.cross.hidden && ui.cross.getAttribute('src') !== ch.url) ui.cross.src = ch.url;
  ui.cross.style.width = ui.cross.style.height = (ch.size || 32) + 'px';
  root.querySelectorAll('.vt-k-privacy').forEach(k => (k.textContent = snap.config.hotkeys.privacy));
  root.classList.toggle('vt-streamer-mode', !!snap.config.streamer.streamerMode);
  renderNp(); renderBadge();
  if (menuOpen && !editing()) renderTab();
}

function renderBadge() {
  if (!st || !snap) return;
  const live = st.obs.streaming || st.meld.streaming;
  const rec = st.obs.recording || st.meld.recording;
  const since = st.obs.liveSince || st.meld.liveSince;
  ui.badge.replaceChildren();
  ui.badge.className = 'vt-badge' + (live ? ' is-live' : rec ? ' is-rec' : '');
  if (live) ui.badge.append(h('span', { class: 'vt-pill live' }, ic('live'), 'LIVE ' + fmt(Date.now() - since)));
  if (rec) ui.badge.append(h('span', { class: 'vt-pill rec' }, ic('rec'), 'REC'));
  if (live && snap.config.ui.showHealth && st.obs.health) {
    const hl = st.obs.health;
    const bad = hl.dropped > 1 || hl.congestion > 30;
    ui.badge.append(h('span', { class: 'vt-pill ' + (bad ? 'warn' : 'ok') }, `${hl.kbps} kbps · ${hl.dropped}% drop`));
  }
  if (st.session.counter) ui.badge.append(h('span', { class: 'vt-pill' }, `${snap.config.streamer.counterLabel}: ${st.session.counter}`));
  ui.privacy.classList.toggle('on', !!st.privacy);
}

function renderNp() {
  const t = st && st.spotify.track;
  ui.np.hidden = !(snap && snap.config.ui.showNowPlaying && t && t.playing);
  if (ui.np.hidden) return;
  ui.np.replaceChildren(
    t.art ? h('img', { src: t.art, alt: '' }) : ic('music', 'vt-np-ic'),
    h('div', { class: 'vt-np-txt' }, h('b', null, t.title), h('span', null, t.artist),
      h('i', { class: 'vt-np-bar' }, h('i', { style: `width:${Math.min(100, 100 * t.progress / t.duration)}%` }))));
}

function toast({ text, kind = 'info', ms = 3500 }) {
  if (!ui.toasts) return;
  const el = h('div', { class: 'vt-toast ' + kind }, text);
  ui.toasts.append(el);
  while (ui.toasts.children.length > 5) ui.toasts.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, ms);
}

function addChat(m) {
  chatLog.push(m);
  if (chatLog.length > 40) chatLog.shift();
  if (!ui.chat) return;
  const line = h('div', { class: 'vt-msg' + (m.mod ? ' mod' : '') }, h('b', { style: `color:${/^#[0-9a-f]{3,8}$/i.test(m.color) ? m.color : '#a78bfa'}` }, m.user), ' ', m.text);
  ui.chat.append(line);
  while (ui.chat.children.length > 14) ui.chat.firstChild.remove();
  setTimeout(() => line.classList.add('old'), 30000);
}

// ---------------------------------------------------------------- Menu
function toggleMenu(force) {
  menuOpen = force ?? !menuOpen;
  ui.menu.classList.toggle('open', menuOpen);
  if (menuOpen) { document.exitPointerLock && document.exitPointerLock(); renderMenu(); }
  else ui.menu.replaceChildren();
}

function renderMenu() {
  const nav = h('nav', { class: 'vt-nav' },
    h('div', { class: 'vt-brand' }, h('span', { class: 'vt-logo', icon: 'logo' }), h('div', null, h('b', null, 'Vantage'), h('small', null, 'v' + snap.version))),
    TABS.map(t => h('button', { class: 'vt-tab' + (t === tab ? ' active' : ''), onclick: () => { tab = t; renderMenu(); } }, t)),
    h('div', { class: 'vt-nav-foot' },
      h('button', { class: 'vt-btn discord', onclick: () => act('openDiscord') }, ic('discord'), 'Join Discord'),
      h('button', { class: 'vt-btn ghost', onclick: () => act('openGithub') }, ic('github'), 'GitHub')));
  ui.body = h('section', { class: 'vt-body' });
  const panel = h('div', { class: 'vt-menu' }, nav, ui.body, h('button', { class: 'vt-close', title: 'Close (Esc)', onclick: () => toggleMenu(false) }, '✕'));
  ui.menu.replaceChildren(h('div', { class: 'vt-scrim', onclick: () => toggleMenu(false) }), panel);
  renderTab();
}

function renderTab() {
  if (!ui.body) return;
  const scroll = ui.body.scrollTop;
  ui.body.replaceChildren(h('h2', null, tab), ...(PAGES[tab] || (() => []))());
  ui.body.scrollTop = scroll;
}

// ---- field helpers
const row = (label, control, hint) => h('label', { class: 'vt-row' }, h('div', null, h('span', null, label), hint && h('small', null, hint)), control);
const toggle = (label, p, hint) => row(label, h('input', { type: 'checkbox', class: 'vt-switch', checked: get(p), onchange: e => setCfg(p, e.target.checked) }), hint);
const text = (label, p, hint, ph = '') => row(label, h('input', { type: 'text', value: get(p) ?? '', placeholder: ph, onchange: e => setCfg(p, e.target.value.trim()) }), hint);
const num = (label, p, hint, min, max) => row(label, h('input', { type: 'number', value: get(p), min, max, onchange: e => setCfg(p, Number(e.target.value)) }), hint);
const range = (label, p, min, max, step) => row(label, h('input', { type: 'range', min, max, step, value: get(p), onchange: e => setCfg(p, Number(e.target.value)) }));
const select = (label, p, opts, hint) => row(label, h('select', { onchange: e => setCfg(p, e.target.value) },
  Object.entries(opts).map(([v, l]) => h('option', { value: v, selected: String(get(p)) === v }, l))), hint);
const secret = (label, key, hint, ph = 'paste here') => row(label, h('div', { class: 'vt-inline' },
  h('input', { type: 'password', placeholder: snap.secrets[key] ? '•••••••• (saved)' : ph, onchange: async e => { snap.secrets = await invoke('secret:set', key, e.target.value.trim()); e.target.value = ''; renderTab(); } }),
  snap.secrets[key] && h('span', { class: 'vt-dot ok', title: 'Saved' })), hint);
const btn = (label, onclick, cls = '') => h('button', { class: 'vt-btn ' + cls, onclick }, label);
const card = (title, ...kids) => h('div', { class: 'vt-card' }, title && h('h3', null, title), ...kids);
const status = (name, on, extra) => h('div', { class: 'vt-status' }, h('span', { class: 'vt-dot ' + (on ? 'ok' : 'off') }), name, extra && h('small', null, extra));
const copyField = (label, value) => row(label, h('div', { class: 'vt-inline' }, h('input', { type: 'text', value, readonly: true }), btn('Copy', () => { navigator.clipboard.writeText(value); toast({ text: 'Copied', kind: 'ok', ms: 1200 }); }, 'sm')));
const hotkey = (label, key) => row(label, h('input', {
  type: 'text', class: 'vt-key', value: snap.config.hotkeys[key], readonly: true,
  onkeydown: e => {
    e.preventDefault();
    if (e.key === 'Escape') return e.target.blur();
    if (e.key === 'Backspace') return setCfg('hotkeys.' + key, '');
    if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;
    const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    setCfg('hotkeys.' + key, [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', k].filter(Boolean).join('+'));
    e.target.blur();
  }
}), 'Click, then press a key. Backspace clears it.');

// ---- pages
const PAGES = {
  Dashboard() {
    const live = st.obs.streaming || st.meld.streaming;
    const rec = st.obs.recording || st.meld.recording;
    const scenes = st.obs.connected ? st.obs.scenes : st.meld.scenes.map(s => s.name);
    const current = st.obs.scene || st.meld.scene;
    const hk = snap.config.hotkeys;
    const t = st.spotify.track;
    return [
      h('div', { class: 'vt-actions' },
        h('button', { class: 'vt-big ' + (live ? 'danger' : 'live'), onclick: () => act('stream') }, ic('live'), h('b', null, live ? 'End stream' : 'Go live'), h('kbd', null, hk.stream)),
        h('button', { class: 'vt-big ' + (rec ? 'danger' : ''), onclick: () => act('record') }, ic('rec'), h('b', null, rec ? 'Stop rec' : 'Record'), h('kbd', null, hk.record)),
        h('button', { class: 'vt-big accent', onclick: () => act('clip') }, ic('clip'), h('b', null, 'Clip it'), h('kbd', null, hk.clip)),
        h('button', { class: 'vt-big ' + (st.privacy ? 'warn' : ''), onclick: () => act('privacy') }, ic('eye'), h('b', null, st.privacy ? 'Privacy on' : 'Privacy'), h('kbd', null, hk.privacy)),
        h('button', { class: 'vt-big', onclick: () => act('mic') }, ic('mic'), h('b', null, 'Mute mic'), h('kbd', null, 'OBS'))),
      card('Scenes', scenes.length
        ? h('div', { class: 'vt-chips' }, scenes.map(s => h('button', { class: 'vt-chip' + (s === current ? ' active' : ''), onclick: () => act('scene', s) }, s)))
        : h('p', { class: 'vt-muted' }, 'Connect OBS or Meld Studio in Integrations to switch scenes from here.')),
      h('div', { class: 'vt-grid2' },
        card('Connections',
          status('OBS Studio', st.obs.connected, st.obs.connected ? st.obs.scene : snap.config.obs.enabled ? 'connecting…' : 'off'),
          status('Meld Studio', st.meld.connected, snap.config.meld.enabled ? '' : 'off'),
          status('Streamer.bot', st.streamerbot.connected, snap.config.streamerbot.enabled ? '' : 'off'),
          status('Hotkey bridge', snap.config.bridge.enabled, snap.config.bridge.enabled ? snap.config.bridge.windowTitle : 'off'),
          status('Discord RPC', st.rpc.connected, st.rpc.user || ''),
          status('Spotify', st.spotify.connected),
          status('Twitch chat', st.twitch.connected, st.twitch.channel)),
        card('This session',
          h('div', { class: 'vt-stats' },
            stat('Session', fmt(Date.now() - st.session.start)), stat('Matches', st.session.matches),
            stat('Clips', st.session.clips), stat(snap.config.streamer.counterLabel, st.session.counter)),
          h('div', { class: 'vt-inline' }, btn('+1', () => act('counter', 1), 'sm'), btn('−1', () => act('counter', -1), 'sm'), btn('Reset', () => act('resetCounter'), 'sm ghost'), btn('Post recap to Discord', () => act('postStats'), 'sm discord')),
          st.obs.health && h('div', { class: 'vt-stats' },
            stat('Bitrate', st.obs.health.kbps + ' kbps'), stat('Dropped', st.obs.health.dropped + '%'),
            stat('OBS CPU', st.obs.health.cpu + '%'), stat('Render lag', st.obs.health.renderLag + '%')))),
      card('Now playing',
        t ? h('div', { class: 'vt-np-card' }, t.art && h('img', { src: t.art, alt: '' }), h('div', null, h('b', null, t.title), h('small', null, t.artist)),
          h('div', { class: 'vt-inline' }, h('button', { class: 'vt-btn sm', icon: 'prev', onclick: () => act('spotifyPrev') }), h('button', { class: 'vt-btn sm', icon: 'play', onclick: () => act('spotifyPlay') }), h('button', { class: 'vt-btn sm', icon: 'next', onclick: () => act('spotifyNext') })))
          : h('p', { class: 'vt-muted' }, st.spotify.connected ? 'Nothing playing.' : 'Connect Spotify in Integrations.'))
    ];
  },

  Performance() {
    const hw = snap.hardware;
    return [
      h('p', { class: 'vt-note' }, 'Engine flags apply after a restart. ', btn('Restart now', () => act('restart'), 'sm accent')),
      card('Profile',
        select('Preset', 'perf.profile', Object.fromEntries([...Object.entries(snap.profiles).map(([k, v]) => [k, v.label]), ['custom', 'Custom']]), 'Laptop keeps vsync and forces the dedicated GPU, which gives steadier frametimes and less heat.'),
        h('p', { class: 'vt-muted' }, `${hw.cpu} · ${hw.cores} threads · ${hw.ramGb} GB RAM · GPU raster: ${hw.gpu.gpu_compositing || '?'}`)),
      card('Engine',
        toggle('Unlimited FPS', 'perf.unlimitedFps', 'Removes the 60 FPS frame-rate limit.'),
        toggle('Disable vsync', 'perf.disableVsync', 'Lower input latency; may tear.'),
        toggle('Force high-performance GPU', 'perf.forceHighPerfGpu', 'Laptops: run on the dedicated GPU, not the integrated one.'),
        toggle('GPU rasterization', 'perf.gpuRasterization'),
        toggle('Zero-copy uploads', 'perf.zeroCopy'),
        toggle('Ignore GPU blocklist', 'perf.ignoreBlocklist', 'Turns hardware acceleration on for older drivers.'),
        toggle('High process priority', 'perf.highPriority'),
        select('Graphics backend (ANGLE)', 'perf.angle', { default: 'Auto', d3d11: 'Direct3D 11', d3d9: 'Direct3D 9 (old GPUs)', gl: 'OpenGL', vulkan: 'Vulkan (experimental)', metal: 'Metal (macOS)' }),
        text('Extra Chromium flags', 'perf.extraFlags', 'Advanced. Space-separated, e.g. --enable-features=Foo', '--flag --other=1')),
      card('Window', toggle('Start fullscreen', 'window.fullscreen'))
    ];
  },

  Integrations() {
    const c = snap.config;
    return [
      card('OBS Studio',
        h('p', { class: 'vt-muted' }, 'In OBS go to Tools → WebSocket Server Settings and turn on the server.'),
        toggle('Enable', 'obs.enabled'), text('Host', 'obs.host'), num('Port', 'obs.port', '', 1, 65535), secret('Password', 'obsPassword'),
        status('Status', st.obs.connected, st.obs.connected ? `${st.obs.scenes.length} scenes · replay buffer ${st.obs.replayBuffer ? 'on' : 'off'}` : '')),
      card('Meld Studio (experimental)',
        h('p', { class: 'vt-muted' }, 'Uses the Meld Studio remote API (Qt WebChannel). Turn the API on in Meld settings.'),
        toggle('Enable', 'meld.enabled'), text('Host', 'meld.host'), num('Port', 'meld.port', '', 1, 65535), text('Clip command', 'meld.clipCommand'),
        status('Status', st.meld.connected)),
      card('TikTok LIVE Studio / Streamlabs / others (hotkey bridge)',
        h('p', { class: 'vt-muted' }, 'For apps without an API. Set hotkeys inside that app, then enter the same keys here in SendKeys format: ^ = Ctrl, % = Alt, + = Shift, e.g. ^%{F8}.'),
        toggle('Enable', 'bridge.enabled'),
        row('Preset', h('select', { onchange: e => { const p = snap.presets[e.target.value]; setCfg('bridge.preset', e.target.value); if (p.windowTitle) setCfg('bridge.windowTitle', p.windowTitle); } },
          Object.entries(snap.presets).map(([k, v]) => h('option', { value: k, selected: c.bridge.preset === k }, v.name)))),
        text('Window title', 'bridge.windowTitle'), text('App path (optional)', 'bridge.exePath', 'Leave empty to use the preset path.'),
        toggle('Launch with Vantage', 'bridge.launchWithClient'),
        text('Go-live keys', 'bridge.streamKeys', '', '^%{F8}'), text('Record keys', 'bridge.recordKeys', '', '^%{F7}'), text('Clip keys', 'bridge.clipKeys', '', '^%{F6}'),
        btn('Launch app now', () => act('launchBridge'), 'sm')),
      card('Streamer.bot',
        h('p', { class: 'vt-muted' }, 'Run Streamer.bot actions on clip, go-live and match start. Through Streamer.bot these reach Twitch, YouTube, Kick, TikTok, VTube Studio and more.'),
        toggle('Enable', 'streamerbot.enabled'), text('Host', 'streamerbot.host'), num('Port', 'streamerbot.port', '', 1, 65535), secret('Password (if set)', 'streamerbotPassword'),
        text('Action on clip', 'streamerbot.clipAction'), text('Action on go-live', 'streamerbot.liveAction'), text('Action on match start', 'streamerbot.matchAction'),
        status('Status', st.streamerbot.connected)),
      card('Spotify',
        toggle('Enable', 'spotify.enabled'),
        text('Spotify Client ID', 'spotify.clientId', snap.constants.spotifyDefault ? 'Optional. A shared ID is built in.' : 'Create an app at developer.spotify.com and add redirect URI http://127.0.0.1:8888/callback'),
        toggle('Write nowplaying.txt for OBS', 'spotify.writeTxt', 'Documents/Vantage Client/obs/nowplaying.txt'),
        h('div', { class: 'vt-inline' }, st.spotify.connected ? btn('Log out', () => act('spotifyLogout'), 'sm ghost') : btn('Connect Spotify', () => act('spotifyLogin'), 'sm accent'))),
      card('Twitch chat (read-only)',
        text('Channel', 'twitch.channel', 'Shows your chat in game (toggle with ' + c.hotkeys.chat + ') and on the chat overlay.', 'yourchannel'),
        status('Status', st.twitch.connected, st.twitch.channel)),
      card('Browser-source overlays',
        h('p', { class: 'vt-muted' }, 'Add these as Browser Sources in OBS, Meld, TikTok LIVE Studio or Streamlabs.'),
        ['nowplaying', 'chat', 'stats', 'alerts', 'live'].map(n => copyField(n, `${snap.overlayUrl}/overlay/${n}`)),
        btn('Open overlay gallery', () => act('openOverlays'), 'sm'))
    ];
  },

  Discord() {
    return [
      card('Rich Presence',
        toggle('Show Rich Presence', 'discordRpc.enabled'),
        toggle('Show match / menu status', 'discordRpc.showMatch'),
        toggle('Show "Live now" + Watch button', 'discordRpc.showLive'),
        toggle('Show Spotify song', 'discordRpc.showSpotify'),
        toggle('Buttons', 'discordRpc.buttons'),
        text('Custom Application ID', 'discordRpc.clientId', snap.constants.rpcDefault ? 'Optional. Leave empty to use Vantage’s own.' : 'Required: Discord Developer Portal → Application ID'),
        status('Status', st.rpc.connected, st.rpc.user ? 'as ' + st.rpc.user : 'Is Discord open?')),
      card('Webhooks',
        h('p', { class: 'vt-muted' }, 'Server Settings → Integrations → Webhooks → Copy URL. The Vantage bot\'s /setup command creates these for you.'),
        text('Your display name', 'webhooks.name', '', 'e.g. YourName'),
        text('Stream URL', 'streamer.streamUrl', 'Used for the Watch buttons.', 'https://twitch.tv/you'),
        secret('Go-live webhook', 'webhookLive'), secret('Clips webhook', 'webhookClips'), secret('Stats webhook', 'webhookStats'),
        text('Ping role ID on go-live', 'webhooks.mentionRoleId', 'Optional. Right-click role → Copy ID'),
        toggle('Upload clips (≤10 MB)', 'webhooks.uploadClips'),
        toggle('Post a recap when the stream ends', 'webhooks.announceEnd'),
        h('div', { class: 'vt-inline' }, btn('Test go-live', () => act('testWebhook', 'webhookLive'), 'sm'), btn('Test clips', () => act('testWebhook', 'webhookClips'), 'sm'), btn('Test stats', () => act('testWebhook', 'webhookStats'), 'sm'))),
      card('Community',
        h('p', null, 'Get help, share clips and themes, and get update pings.'),
        h('button', { class: 'vt-btn discord lg', onclick: () => act('openDiscord') }, ic('discord'), 'Join the Vantage Discord'))
    ];
  },

  Appearance() {
    return [
      card('Theme',
        h('div', { class: 'vt-themes' }, Object.entries(THEMES).map(([k, l]) =>
          h('button', { class: 'vt-theme' + (snap.config.ui.theme === k ? ' active' : ''), 'data-t': k, onclick: () => setCfg('ui.theme', k) }, h('i'), l))),
        row('Accent override', h('div', { class: 'vt-inline' }, h('input', { type: 'color', value: snap.config.ui.accent || '#7c5cff', onchange: e => setCfg('ui.accent', e.target.value) }), btn('Reset', () => setCfg('ui.accent', ''), 'sm ghost')))),
      card('HUD',
        toggle('FPS counter', 'ui.showFps'), toggle('Now playing widget', 'ui.showNowPlaying'), toggle('Stream health pill', 'ui.showHealth'),
        toggle('In-game chat', 'ui.showChat'), select('Chat side', 'ui.chatSide', { left: 'Left', right: 'Right' }), range('Chat opacity', 'ui.chatOpacity', 0.2, 1, 0.05)),
      card('Crosshair',
        toggle('Custom crosshair', 'ui.crosshair.enabled'), text('Image URL (https)', 'ui.crosshair.url', 'Or pick one in Community.'), num('Size (px)', 'ui.crosshair.size', '', 4, 256)),
      card('Game CSS',
        h('p', { class: 'vt-muted' }, snap.config.ui.customCssName ? 'Active: ' + snap.config.ui.customCssName : 'Paste CSS or pick a theme in Community.'),
        h('textarea', { class: 'vt-code', rows: 8, value: snap.config.ui.customCss, spellcheck: 'false', onchange: e => { setCfg('ui.customCssName', 'Custom'); setCfg('ui.customCss', e.target.value); } }),
        btn('Clear CSS', () => { setCfg('ui.customCss', ''); setCfg('ui.customCssName', ''); }, 'sm ghost')),
      card('Resource swapper',
        h('p', { class: 'vt-muted' }, `${snap.swapCount} files active. Mirror game URL paths inside the folder.`),
        h('div', { class: 'vt-inline' }, btn('Open folder', () => act('openSwapper'), 'sm'), btn('Rescan', () => act('rescanSwapper'), 'sm'))),
      card('Streamer privacy',
        toggle('Streamer mode', 'streamer.streamerMode', 'Blurs the elements below in the game.'),
        row('Blur CSS selectors', h('textarea', { class: 'vt-code', rows: 4, value: snap.config.streamer.blurSelectors, placeholder: 'One selector per line', onchange: e => setCfg('streamer.blurSelectors', e.target.value) })))
    ];
  },

  Community() {
    const wrap = h('div', { class: 'vt-hub' }, h('p', { class: 'vt-muted' }, 'Loading Kirka Community Hub…'));
    let kind = PAGES._hubKind || 'css';
    const tabs = h('div', { class: 'vt-chips' }, [['css', 'Themes'], ['crosshair', 'Crosshairs'], ['texture', 'Textures']].map(([k, l]) =>
      h('button', { class: 'vt-chip' + (k === kind ? ' active' : ''), onclick: () => { PAGES._hubKind = k; renderTab(); } }, l)));
    invoke('hub:list', kind).then(items => {
      wrap.replaceChildren(...items.slice(0, 60).map(it => h('div', { class: 'vt-hub-item' + (it.featured ? ' featured' : '') },
        it.image && h('img', { src: it.image, loading: 'lazy', alt: '' }),
        h('b', null, it.title), h('small', null, 'by ' + it.owner),
        h('div', { class: 'vt-tags' }, it.tags.slice(0, 3).map(t => h('span', null, t))),
        btn(kind === 'texture' ? 'Open' : 'Apply', () => invoke('hub:apply', kind, it).then(() => invoke('cfg:get').then(s => { snap = s; applyConfig(); })), 'sm accent'))));
    }).catch(e => wrap.replaceChildren(h('p', { class: 'vt-muted' }, 'Could not load: ' + e.message)));
    return [h('p', { class: 'vt-note' }, 'Community content from the Kirka Community Hub. Credit belongs to each creator.'), tabs, wrap];
  },

  Hotkeys() {
    const names = { menu: 'Open this menu', stream: 'Go live / end stream', record: 'Start / stop recording', clip: 'Save clip + highlight marker', privacy: 'Privacy screen (BRB)', counter: 'Counter +1 (Shift = −1)', chat: 'Toggle in-game chat', lobby: 'Back to lobby', reload: 'Reload game', fullscreen: 'Fullscreen' };
    return [
      card('Scenes & safety',
        toggle('Confirm go-live (press twice)', 'streamer.confirmStreamToggle'),
        toggle('Auto-switch scenes', 'streamer.autoScenes', 'Switches between your lobby and gameplay scenes automatically.'),
        text('Lobby scene', 'streamer.menuScene'), text('Gameplay scene', 'streamer.matchScene'), text('Privacy / BRB scene', 'streamer.privacyScene'),
        text('Mic input name (OBS)', 'streamer.micInput'), text('Counter label', 'streamer.counterLabel'),
        toggle('Write highlight timestamps to a file', 'streamer.highlightsFile', 'Makes editing VODs faster.'), btn('Open highlights folder', () => act('openHighlights'), 'sm')),
      card('Keys', Object.entries(names).map(([k, l]) => hotkey(l, k)))
    ];
  },

  About() {
    const u = st.update;
    const msg = { idle: 'Not checked yet', dev: 'Development build: updates off', checking: 'Checking…', latest: 'You are up to date', downloading: `Downloading v${u.version}… ${u.progress || 0}%`, ready: `v${u.version} ready to install`, error: 'Update error: ' + (u.error || '') }[u.status];
    return [
      card('Updates',
        h('p', null, `Vantage Client v${snap.version}. ${msg}`),
        toggle('Download updates automatically', 'updates.auto'), toggle('Beta channel (pre-releases)', 'updates.prerelease'),
        h('div', { class: 'vt-inline' }, btn('Check now', () => act('checkUpdate'), 'sm'), u.status === 'ready' && btn('Restart & update', () => act('installUpdate'), 'sm accent'))),
      card('Links',
        h('div', { class: 'vt-inline' },
          h('button', { class: 'vt-btn discord', onclick: () => act('openDiscord') }, ic('discord'), 'Discord'),
          h('button', { class: 'vt-btn', onclick: () => act('openGithub') }, ic('github'), 'GitHub'),
          btn('Overlays', () => act('openOverlays')))),
      card('Danger zone', btn('Reset all settings', () => confirm('Reset every Vantage setting?') && act('resetSettings'), 'sm danger')),
      h('p', { class: 'vt-muted' }, 'Vantage is a community client and is not affiliated with Kirka.io. No gameplay automation or cheats, ever.')
    ];
  }
};
const editing = () => { const a = document.activeElement; return !!a && ui.menu.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); };
const stat = (l, v) => h('div', { class: 'vt-stat' }, h('small', null, l), h('b', null, String(v)));

// ---------------------------------------------------------------- Wiring
ipcRenderer.on('state', (_, s) => {
  const prevSpotify = st && JSON.stringify(st.spotify);
  st = s; renderBadge();
  if (JSON.stringify(s.spotify) !== prevSpotify) renderNp();
  if (menuOpen && (tab === 'Dashboard' || tab === 'About') && !editing()) renderTab();
});
ipcRenderer.on('config', (_, s) => { snap = s; applyConfig(); });
ipcRenderer.on('toast', (_, t) => toast(t));
ipcRenderer.on('chat', (_, m) => addChat(m));
ipcRenderer.on('menu:toggle', () => toggleMenu());
window.addEventListener('keydown', e => { if (menuOpen && e.key === 'Escape') { e.stopPropagation(); toggleMenu(false); } }, true);

window.addEventListener('DOMContentLoaded', async () => {
  [snap, st] = await Promise.all([invoke('cfg:get'), invoke('state:get')]);
  build();
  applyConfig();
});
