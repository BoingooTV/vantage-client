// Settings store: config.json for normal settings, secrets.bin (OS-encrypted via
// safeStorage when available) for passwords, webhook URLs and OAuth tokens.
const { app, safeStorage } = require('electron');
const fs = require('fs');
const path = require('path');

const DEFAULTS = {
  perf: {
    profile: 'max', // max | laptop | potato | custom
    unlimitedFps: true,
    disableVsync: true,
    gpuRasterization: true,
    zeroCopy: true,
    ignoreBlocklist: true,
    forceHighPerfGpu: true,
    highPriority: true,
    angle: 'default', // default | d3d11 | d3d9 | gl | vulkan | metal
    extraFlags: ''
  },
  window: { fullscreen: false, width: 1600, height: 900, maximized: true },
  ui: {
    theme: 'midnight',
    accent: '',
    showFps: true,
    showNowPlaying: true,
    showChat: false,
    showHealth: true,
    chatSide: 'left',
    chatOpacity: 0.85,
    crosshair: { enabled: false, url: '', size: 32 },
    customCss: '',
    customCssName: ''
  },
  hotkeys: {
    menu: 'F1', counter: 'F3', lobby: 'F4', reload: 'F5', clip: 'F6',
    record: 'F7', stream: 'F8', privacy: 'F9', chat: 'F10', fullscreen: 'F11'
  },
  streamer: {
    streamerMode: false,
    confirmStreamToggle: true,
    autoScenes: false,
    menuScene: 'Lobby',
    matchScene: 'Gameplay',
    privacyScene: 'BRB',
    micInput: 'Mic/Aux',
    streamUrl: '',
    counterLabel: 'Wins',
    highlightsFile: true,
    blurSelectors: ''
  },
  obs: { enabled: false, host: '127.0.0.1', port: 4455 },
  meld: { enabled: false, host: '127.0.0.1', port: 13376, clipCommand: 'meld.recordClip' },
  streamerbot: { enabled: false, host: '127.0.0.1', port: 8080, clipAction: '', liveAction: '', matchAction: '' },
  bridge: {
    enabled: false,
    preset: 'tiktok',
    windowTitle: 'TikTok LIVE Studio',
    exePath: '',
    launchWithClient: false,
    streamKeys: '',
    recordKeys: '',
    clipKeys: ''
  },
  discordRpc: { enabled: true, clientId: '', showMatch: true, showLive: true, showSpotify: false, buttons: true },
  spotify: { enabled: false, clientId: '', writeTxt: true },
  webhooks: { mentionRoleId: '', uploadClips: true, announceEnd: true, name: '' },
  twitch: { channel: '' },
  overlay: { enabled: true, port: 7171 },
  updates: { auto: true, prerelease: false }
};

const SECRET_KEYS = ['obsPassword', 'webhookLive', 'webhookClips', 'webhookStats', 'spotifyRefresh', 'streamerbotPassword'];

let data = {};
let secrets = {};
let saveTimer = null;
const dir = () => app.getPath('userData');
const file = () => path.join(dir(), 'config.json');
const secretFile = () => path.join(dir(), 'secrets.bin');

function merge(base, over) {
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const k of Object.keys(over || {})) {
    const v = over[k];
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && base && typeof base[k] === 'object'
      ? merge(base[k], v) : v;
  }
  return out;
}

function load() {
  try { data = merge(DEFAULTS, JSON.parse(fs.readFileSync(file(), 'utf8'))); }
  catch { data = merge(DEFAULTS, {}); }
  return data;
}

function loadSecrets() {
  try {
    const raw = fs.readFileSync(secretFile());
    const text = safeStorage.isEncryptionAvailable() && raw[0] !== 0x7b
      ? safeStorage.decryptString(raw) : raw.toString('utf8');
    secrets = JSON.parse(text);
  } catch { secrets = {}; }
}

function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fs.mkdirSync(dir(), { recursive: true });
    fs.writeFileSync(file(), JSON.stringify(data, null, 2));
  }, 250);
}

function get(p) {
  if (!p) return data;
  return p.split('.').reduce((o, k) => (o == null ? undefined : o[k]), data);
}

function set(p, value) {
  const keys = p.split('.');
  let o = data;
  for (const k of keys.slice(0, -1)) o = o[k] = o[k] && typeof o[k] === 'object' ? o[k] : {};
  o[keys.at(-1)] = value;
  persist();
}

function secret(key) { return secrets[key] || ''; }
function setSecret(key, value) {
  if (!SECRET_KEYS.includes(key)) throw new Error('Unknown secret ' + key);
  secrets[key] = value;
  const json = JSON.stringify(secrets);
  fs.writeFileSync(secretFile(), safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(json) : json);
}
// The renderer only learns whether a secret is set, never its value.
function secretStatus() { return Object.fromEntries(SECRET_KEYS.map(k => [k, !!secrets[k]])); }

function reset() { data = merge(DEFAULTS, {}); persist(); }

module.exports = { load, loadSecrets, get, set, secret, setSecret, secretStatus, reset, DEFAULTS, SECRET_KEYS };
