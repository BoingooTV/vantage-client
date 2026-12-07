const { app, BrowserWindow, ipcMain, shell, Tray, Menu, nativeImage, powerSaveBlocker } = require('electron');
const fs = require('fs');
const path = require('path');

const C = require('./constants');
const config = require('./config');
const perf = require('./perf');
const swapper = require('./swapper');

// ---- Pre-ready setup (must run before app 'ready') -------------------------
const firstRun = !fs.existsSync(path.join(app.getPath('userData'), 'config.json'));
config.load();
perf.applySwitches(config.get());
swapper.registerScheme();
if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }

const { bus, state, patch, toast, isLive, liveSince, fmtDuration } = require('./core');
const obs = require('./integrations/obs');
const meld = require('./integrations/meld');
const sbot = require('./integrations/streamerbot');
const bridge = require('./integrations/bridge');
const rpc = require('./integrations/discordRpc');
const spotify = require('./integrations/spotify');
const webhooks = require('./integrations/webhooks');
const twitch = require('./integrations/twitch');
const overlay = require('./overlayServer');
const hub = require('./hub');
const updater = require('./updater');

const DEV = process.argv.includes('--vantage-dev');
const UI_CSS = fs.readFileSync(path.join(__dirname, '..', 'ui', 'client.css'), 'utf8');
let win = null, tray = null, cssKeys = [], lastScene = '', pendingConfirm = null;

// ---- Window ----------------------------------------------------------------
function createWindow() {
  const w = config.get('window');
  win = new BrowserWindow({
    title: C.APP_NAME, // fixed title so OBS Window Capture never loses the window
    width: w.width, height: w.height, show: false, backgroundColor: '#07070c',
    fullscreen: w.fullscreen, autoHideMenuBar: true,
    icon: path.join(__dirname, '..', '..', 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'game.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      backgroundThrottling: false, spellcheck: false
    }
  });
  Menu.setApplicationMenu(null);
  win.on('page-title-updated', e => e.preventDefault());
  win.once('ready-to-show', () => { if (w.maximized && !w.fullscreen) win.maximize(); win.show(); if (config.get('perf.highPriority')) setTimeout(() => perf.boostProcesses(win), 3000); });
  win.on('close', () => { const b = win.getNormalBounds(); config.set('window', { ...config.get('window'), width: b.width, height: b.height, maximized: win.isMaximized(), fullscreen: win.isFullScreen() }); });

  const wc = win.webContents;
  wc.setWindowOpenHandler(({ url }) => {
    const host = safeHost(url);
    // Allow sign-in popups the game itself opens; everything else goes to the real browser.
    if (/(^|\.)kirka\.io$|accounts\.google\.com$|discord\.com$|firebaseapp\.com$|appleid\.apple\.com$/.test(host)) return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, width: 520, height: 720 } };
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  wc.on('will-navigate', (e, url) => { if (!/(^|\.)kirka\.io$/.test(safeHost(url))) { e.preventDefault(); shell.openExternal(url); } });
  wc.on('did-navigate', (_, url) => onUrl(url));
  wc.on('did-navigate-in-page', (_, url) => onUrl(url));
  wc.on('dom-ready', injectCss);
  wc.on('before-input-event', onInput);
  wc.on('render-process-gone', (_, d) => { toast('Game crashed (' + d.reason + '), reloading…', 'error'); setTimeout(() => wc.reload(), 1000); });
  win.loadURL(C.GAME_URL);
}

const safeHost = u => { try { return new URL(u).hostname; } catch { return ''; } };

// ---- CSS injection: client UI + theme + community/custom CSS + privacy blur --
async function injectCss() {
  if (!win) return;
  const wc = win.webContents;
  for (const k of cssKeys) wc.removeInsertedCSS(k).catch(() => {});
  cssKeys = [];
  const ui = config.get('ui');
  const parts = [UI_CSS];
  if (ui.customCss) parts.push(ui.customCss);
  const blur = String(config.get('streamer.blurSelectors') || '').split('\n').map(s => s.trim()).filter(Boolean);
  if (config.get('streamer.streamerMode') && blur.length) parts.push(`${blur.join(',')}{filter:blur(9px)!important}`);
  for (const css of parts) cssKeys.push(await wc.insertCSS(css, { cssOrigin: 'author' }).catch(() => null));
}

// ---- Game state from URL (kirka.io/games/<REGION>~<id> while in a match) ----
function onUrl(url) {
  let mode = 'menu', region = '';
  try {
    const u = new URL(url);
    const m = u.pathname.match(/^\/games\/([^/]+)/);
    if (m) { mode = 'match'; region = decodeURIComponent(m[1]).split(/[~_-]/)[0].toUpperCase(); }
  } catch {}
  if (mode === state.game.mode && region === state.game.region) return;
  if (mode === 'match') patch('session', { matches: state.session.matches + 1 });
  patch('game', { mode, region, since: Date.now() });
  bus.emit('game:mode', mode);
}

bus.on('game:mode', mode => {
  const s = config.get('streamer');
  if (mode === 'match') sbot.doAction(config.get('streamerbot.matchAction'));
  if (!s.autoScenes || state.privacy) return;
  const scene = mode === 'match' ? s.matchScene : s.menuScene;
  setScene(scene).catch(() => {});
});

// ---- Unified streaming actions (routes to OBS / Meld / bridge / Streamer.bot) --
async function setScene(name) {
  if (!name) return;
  if (state.obs.connected) return obs.setScene(name);
  if (state.meld.connected) return meld.setScene(name);
}

function confirmTwice(id, msg) {
  if (pendingConfirm && pendingConfirm.id === id && Date.now() - pendingConfirm.t < 2500) { pendingConfirm = null; return true; }
  pendingConfirm = { id, t: Date.now() };
  toast(msg, 'warn', 2500);
  return false;
}

const refocus = () => { if (win) { win.focus(); win.webContents.focus(); } };

const actions = {
  async stream() {
    if (config.get('streamer.confirmStreamToggle') && !confirmTwice('stream', isLive() ? 'Press again to END the stream' : 'Press again to GO LIVE')) return;
    if (state.obs.connected) return obs.toggleStream();
    if (state.meld.connected) return meld.toggleStream();
    if (bridge.send('stream', refocus)) return toast('Sent stream hotkey to ' + config.get('bridge.windowTitle'), 'info');
    toast('No streaming app connected. Set one up in the menu → Integrations', 'warn');
  },
  async record() {
    if (state.obs.connected) return obs.toggleRecord();
    if (state.meld.connected) return meld.toggleRecord();
    if (bridge.send('record', refocus)) return toast('Sent record hotkey', 'info');
    toast('No recording app connected', 'warn');
  },
  async clip() {
    let saved = false;
    if (state.obs.connected) saved = await obs.clip().catch(e => (toast(e.message, 'error'), false));
    else if (state.meld.connected) { await meld.clip().catch(() => {}); saved = true; patch('session', { clips: state.session.clips + 1 }); }
    else if (bridge.send('clip', refocus)) { saved = true; patch('session', { clips: state.session.clips + 1 }); }
    sbot.doAction(config.get('streamerbot.clipAction'));
    markHighlight();
    if (saved) toast('🎬 Clip saved', 'ok');
  },
  async privacy() {
    const on = !state.privacy;
    state.privacy = on;
    patch('game', {}); // triggers a state broadcast
    const s = config.get('streamer');
    if (on) { lastScene = state.obs.scene || state.meld.scene || ''; await setScene(s.privacyScene).catch(() => {}); }
    else await setScene(lastScene || (state.game.mode === 'match' ? s.matchScene : s.menuScene)).catch(() => {});
    toast(on ? 'Privacy screen ON. Viewers see your BRB scene' : 'Privacy screen off', on ? 'warn' : 'ok');
  },
  counter(delta = 1) { patch('session', { counter: Math.max(0, state.session.counter + delta) }); bus.emit('alert', { type: 'counter', value: state.session.counter }); },
  resetCounter() { patch('session', { counter: 0 }); },
  mic() { if (state.obs.connected) obs.toggleMute(config.get('streamer.micInput')).then(() => toast('Mic toggled', 'info')).catch(e => toast(e.message, 'error')); },
  scene: name => setScene(name).catch(e => toast(e.message, 'error')),
  lobby: () => win.loadURL(C.GAME_URL),
  reload: () => win.webContents.reload(),
  fullscreen: () => win.setFullScreen(!win.isFullScreen()),
  chat: () => { config.set('ui.showChat', !config.get('ui.showChat')); sendConfig(); },
  menu: () => win.webContents.send('menu:toggle'),
  launchBridge: () => bridge.launch(),
  spotifyLogin: () => spotify.login(),
  spotifyLogout: () => spotify.logout(),
  spotifyPlay: () => spotify.playPause().catch(e => toast(e.message, 'warn')),
  spotifyNext: () => spotify.next().catch(e => toast(e.message, 'warn')),
  spotifyPrev: () => spotify.prev().catch(e => toast(e.message, 'warn')),
  testWebhook: key => webhooks.test(key),
  postStats: () => webhooks.postStats(),
  checkUpdate: () => updater.check(),
  installUpdate: () => updater.install(),
  openSwapper: () => swapper.open(),
  rescanSwapper: () => toast(`Swapper: ${swapper.rescan()} files indexed`, 'ok'),
  openOverlays: () => shell.openExternal(overlay.url()),
  openHighlights: () => shell.openPath(docsDir()),
  openDiscord: () => shell.openExternal(C.DISCORD_INVITE),
  openGithub: () => shell.openExternal(`https://github.com/${C.GITHUB_OWNER}/${C.GITHUB_REPO}`),
  openExternal: url => /^https:\/\//.test(url) && shell.openExternal(url),
  restart: () => { app.relaunch(); app.exit(0); },
  resetSettings: () => { config.reset(); toast('Settings reset. Restarting…', 'warn'); setTimeout(actions.restart, 1200); },
  devtools: () => win.webContents.openDevTools({ mode: 'detach' })
};

const docsDir = () => { const d = path.join(app.getPath('documents'), 'Vantage Client'); fs.mkdirSync(d, { recursive: true }); return d; };

function markHighlight() {
  patch('session', { highlights: state.session.highlights + 1 });
  bus.emit('alert', { type: 'clip' });
  if (!config.get('streamer.highlightsFile')) return;
  const now = new Date();
  const stamp = isLive() ? `stream ${fmtDuration(Date.now() - liveSince())}` : `session ${fmtDuration(Date.now() - state.session.start)}`;
  const line = `[${now.toLocaleTimeString()}] ${stamp} | ${state.game.mode}${state.game.region ? ' ' + state.game.region : ''}\r\n`;
  fs.appendFile(path.join(docsDir(), `highlights-${now.toISOString().slice(0, 10)}.txt`), line, () => {});
}

// ---- Hotkeys (in-window; never steal keys from other apps) ---------------
function keyString(i) {
  const k = i.key.length === 1 ? i.key.toUpperCase() : i.key;
  return [i.control && 'Ctrl', i.alt && 'Alt', i.shift && 'Shift', k].filter(Boolean).join('+');
}

function onInput(e, input) {
  if (input.type !== 'keyDown' || input.isAutoRepeat) return;
  const combo = keyString(input);
  const hk = config.get('hotkeys');
  if (DEV && combo === 'Ctrl+Shift+I') { e.preventDefault(); return actions.devtools(); }
  if (hk.counter && combo === 'Shift+' + hk.counter) { e.preventDefault(); return actions.counter(-1); }
  const name = Object.keys(hk).find(k => hk[k] && hk[k] === combo);
  if (!name) return;
  e.preventDefault();
  Promise.resolve(actions[name]()).catch(err => toast(err.message, 'error'));
}

// ---- IPC ---------------------------------------------------------------------
function snapshot() {
  return {
    config: config.get(), secrets: config.secretStatus(), profiles: perf.PROFILES, presets: bridge.PRESETS,
    version: app.getVersion(), overlayUrl: overlay.url(), hardware: perf.hardwareSummary(),
    swapCount: swapper.count(), constants: { invite: C.DISCORD_INVITE, rpcDefault: !!C.DISCORD_CLIENT_ID, spotifyDefault: !!C.SPOTIFY_CLIENT_ID }
  };
}
const sendConfig = () => win && win.webContents.send('config', snapshot());

const RECONNECT = {
  obs: () => (config.get('obs.enabled') ? obs.connect() : (obs.disconnect(), patch('obs', { connected: false }))),
  meld: () => (config.get('meld.enabled') ? meld.connect() : meld.disconnect()),
  streamerbot: () => (config.get('streamerbot.enabled') ? sbot.connect() : sbot.disconnect()),
  discordRpc: () => { rpc.disconnect(); rpc.connect(); },
  spotify: () => spotify.start(),
  twitch: () => { twitch.disconnect(); twitch.connect(); },
  ui: injectCss, streamer: injectCss
};
const reconnectTimers = {};

ipcMain.handle('cfg:get', () => snapshot());
ipcMain.handle('state:get', () => state);
ipcMain.handle('cfg:set', (_, p, value) => {
  if (typeof p !== 'string' || p.startsWith('__')) return;
  if (p === 'perf.profile' && perf.PROFILES[value]) {
    const { label, ...flags } = perf.PROFILES[value];
    config.set('perf', { ...config.get('perf'), ...flags, profile: value });
  } else config.set(p, value);
  const section = p.split('.')[0];
  if (RECONNECT[section]) { clearTimeout(reconnectTimers[section]); reconnectTimers[section] = setTimeout(RECONNECT[section], 600); }
  sendConfig();
  return snapshot();
});
ipcMain.handle('secret:set', (_, key, value) => {
  config.setSecret(key, String(value || ''));
  if (key === 'obsPassword') RECONNECT.obs();
  if (key === 'streamerbotPassword') RECONNECT.streamerbot();
  return config.secretStatus();
});
ipcMain.handle('action', (_, name, arg) => {
  if (!Object.prototype.hasOwnProperty.call(actions, name)) return;
  return Promise.resolve(actions[name](arg)).catch(e => toast(e.message, 'error'));
});
ipcMain.handle('hub:list', (_, kind) => hub.list(kind));
ipcMain.handle('hub:apply', async (_, kind, item) => {
  if (kind === 'css') {
    const css = await hub.fetchText(item.download);
    config.set('ui.customCss', css); config.set('ui.customCssName', item.title);
    await injectCss(); toast(`Theme "${item.title}" applied`, 'ok');
  } else if (kind === 'crosshair') {
    config.set('ui.crosshair', { ...config.get('ui.crosshair'), enabled: true, url: item.download });
    toast('Crosshair applied. Turn off the in-game crosshair to avoid doubles', 'ok', 5000);
  } else if (kind === 'texture') {
    shell.openExternal(item.download);
    toast('Texture opened. Save it into your swapper folder to use it', 'info', 5000);
  }
  sendConfig();
});

// ---- Fan-out to renderer ------------------------------------------------------
let stateT = null;
bus.on('state', () => { clearTimeout(stateT); stateT = setTimeout(() => win && !win.isDestroyed() && win.webContents.send('state', state), 50); });
bus.on('toast', t => win && !win.isDestroyed() && win.webContents.send('toast', t));
bus.on('chat', m => win && !win.isDestroyed() && win.webContents.send('chat', m));
bus.on('clip:saved', () => patch('session', { clips: state.session.clips + 1 }));
bus.on('live:start', () => sbot.doAction(config.get('streamerbot.liveAction')));
bus.on('live:start', () => toast('🔴 You are LIVE', 'live', 5000));
bus.on('live:end', () => toast('Stream ended', 'info'));

function createTray() {
  try {
    tray = new Tray(nativeImage.createFromPath(path.join(__dirname, '..', '..', 'build', 'icon.png')).resize({ width: 16, height: 16 }));
    tray.setToolTip(C.APP_NAME);
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Show', click: () => { win.show(); win.focus(); } },
      { label: 'Toggle stream', click: () => actions.stream() },
      { label: 'Toggle recording', click: () => actions.record() },
      { label: 'Save clip', click: () => actions.clip() },
      { label: 'Privacy screen', click: () => actions.privacy() },
      { type: 'separator' },
      { label: 'Join the Discord', click: actions.openDiscord },
      { label: 'Quit', role: 'quit' }
    ]));
    tray.on('click', () => { win.show(); win.focus(); });
  } catch {}
}

// ---- Boot ---------------------------------------------------------------------
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(async () => {
  config.loadSecrets();
  swapper.init();
  createWindow();
  createTray();
  powerSaveBlocker.start('prevent-display-sleep');
  overlay.start();
  obs.connect(); meld.connect(); sbot.connect(); rpc.connect(); spotify.start(); twitch.connect();
  if (config.get('bridge.enabled') && config.get('bridge.launchWithClient')) bridge.launch();
  updater.init();
  if (firstRun) {
    const profile = await perf.suggestProfile();
    const { label, ...flags } = perf.PROFILES[profile];
    config.set('perf', { ...config.get('perf'), ...flags, profile });
    const changed = profile !== 'max';
    setTimeout(() => toast(`Welcome! Auto-picked the "${label}" profile for this PC${changed ? ' (restart to apply)' : ''}. Press F1 for the menu.`, 'info', 9000), 4000);
  } else setTimeout(() => toast('Press F1 to open Vantage', 'info', 4000), 4000);
  if (process.env.VANTAGE_SMOKE) smokeTest(process.env.VANTAGE_SMOKE);
});

// CI/dev smoke test: VANTAGE_SMOKE=<dir> loads the game, opens the menu, saves screenshots, exits.
function smokeTest(dir) {
  const wc = win.webContents;
  const shot = async name => fs.writeFileSync(path.join(dir, name), (await wc.capturePage()).toPNG());
  setTimeout(async () => {
    const hud = await wc.executeJavaScript('!!document.getElementById("vt-root")').catch(e => 'error ' + e.message);
    const ov = await fetch(overlay.url() + '/state').then(r => r.json()).then(j => 'ok mode=' + j.game.mode).catch(e => 'fail ' + e.message);
    const page = await fetch(overlay.url() + '/overlay/stats').then(r => r.status).catch(() => 0);
    fs.writeFileSync(path.join(dir, 'result.txt'), `hud=${hud} url=${wc.getURL()} title=${win.getTitle()} overlayState=${ov} overlayPage=${page}\n`);
    await shot('smoke-game.png').catch(() => {});
    actions.menu();
    setTimeout(async () => {
      await shot('smoke-menu.png').catch(() => {});
      app.exit(hud === true ? 0 : 1);
    }, 2000);
  }, 15000);
}
app.on('window-all-closed', () => app.quit());
