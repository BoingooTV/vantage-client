// Shared state + event bus. Every integration reads/writes here; the in-game UI,
// Discord RPC, webhooks and browser-source overlays all subscribe to it.
const { EventEmitter } = require('events');

const bus = new EventEmitter();
bus.setMaxListeners(50);

const state = {
  game: { mode: 'loading', region: '', since: Date.now() },
  session: { start: Date.now(), matches: 0, clips: 0, highlights: 0, counter: 0 },
  obs: { connected: false, streaming: false, recording: false, replayBuffer: false, scene: '', scenes: [], liveSince: 0, health: null },
  meld: { connected: false, streaming: false, recording: false, scenes: [] },
  streamerbot: { connected: false },
  spotify: { connected: false, track: null },
  rpc: { connected: false },
  twitch: { connected: false, channel: '' },
  privacy: false,
  update: { status: 'idle', version: '', progress: 0 }
};

let pending = false;
function patch(section, values) {
  Object.assign(state[section], values);
  if (!pending) {
    pending = true;
    setImmediate(() => { pending = false; bus.emit('state', state); });
  }
}

function isLive() { return state.obs.streaming || state.meld.streaming; }
function liveSince() { return state.obs.liveSince || state.meld.liveSince || 0; }

function toast(text, kind = 'info', ms = 3500) { bus.emit('toast', { text, kind, ms }); }

function fmtDuration(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec).padStart(2, '0');
}

module.exports = { bus, state, patch, toast, isLive, liveSince, fmtDuration };
