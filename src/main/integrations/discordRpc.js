// Dependency-free Discord Rich Presence over Discord's local IPC pipe.
const net = require('net');
const os = require('os');
const path = require('path');
const { app } = require('electron');
const { bus, state, patch, isLive, liveSince } = require('../core');
const config = require('../config');
const C = require('../constants');

let sock = null, ready = false, buf = Buffer.alloc(0), retry = null, last = '';

function pipePath(i) {
  if (process.platform === 'win32') return `\\\\?\\pipe\\discord-ipc-${i}`;
  const base = process.env.XDG_RUNTIME_DIR || process.env.TMPDIR || process.env.TMP || os.tmpdir();
  return path.join(base, `discord-ipc-${i}`);
}

function frame(op, data) {
  const json = Buffer.from(JSON.stringify(data));
  const b = Buffer.alloc(8 + json.length);
  b.writeInt32LE(op, 0); b.writeInt32LE(json.length, 4); json.copy(b, 8);
  return b;
}

function clientId() { return config.get('discordRpc.clientId') || C.DISCORD_CLIENT_ID; }

function connect(i = 0) {
  clearTimeout(retry);
  if (!config.get('discordRpc.enabled') || !clientId()) return;
  if (i > 9) { retry = setTimeout(connect, 15000); return; }
  const s = net.createConnection(pipePath(i));
  s.once('connect', () => {
    sock = s;
    s.write(frame(0, { v: 1, client_id: clientId() }));
  });
  s.on('data', chunk => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 8) {
      const len = buf.readInt32LE(4);
      if (buf.length < 8 + len) break;
      const op = buf.readInt32LE(0);
      const msg = JSON.parse(buf.subarray(8, 8 + len).toString());
      buf = buf.subarray(8 + len);
      if (op === 1 && msg.evt === 'READY') { ready = true; patch('rpc', { connected: true, user: msg.data.user && msg.data.user.username }); last = ''; update(); }
      if (op === 2) s.destroy();
    }
  });
  s.on('error', () => { if (!sock) connect(i + 1); });
  s.on('close', () => {
    if (sock === s) { sock = null; ready = false; patch('rpc', { connected: false }); retry = setTimeout(connect, 15000); }
  });
}

function disconnect() { clearTimeout(retry); try { sock && sock.destroy(); } catch {} sock = null; ready = false; }

function buildActivity() {
  const c = config.get('discordRpc');
  const g = state.game;
  const live = isLive() && c.showLive;
  const track = state.spotify.track;
  const a = {
    details: c.showMatch ? (g.mode === 'match' ? `In a match${g.region ? ' · ' + g.region : ''}` : 'In the menus') : 'Playing Kirka.io',
    state: live ? '🔴 Live now'
      : (c.showSpotify && track && track.playing ? `🎵 ${track.title} — ${track.artist}`.slice(0, 120) : `Session: ${state.session.matches} matches`),
    timestamps: { start: Math.floor((live ? liveSince() : state.session.start) / 1000) },
    assets: {
      large_image: C.RPC_LARGE_IMAGE,
      large_text: `${C.APP_NAME} v${app.getVersion()}`,
      ...(live ? { small_image: C.RPC_LIVE_IMAGE, small_text: 'Streaming' } : {})
    },
    instance: false
  };
  if (c.buttons) {
    const btns = [];
    const url = config.get('streamer.streamUrl');
    if (live && /^https?:\/\//.test(url)) btns.push({ label: 'Watch stream', url });
    btns.push({ label: 'Get Vantage Client', url: `https://github.com/${C.GITHUB_OWNER}/${C.GITHUB_REPO}/releases/latest` });
    a.buttons = btns.slice(0, 2);
  }
  return a;
}

function update() {
  if (!ready || !sock) return;
  const activity = state.privacy ? { details: 'Be right back', assets: { large_image: C.RPC_LARGE_IMAGE } } : buildActivity();
  const key = JSON.stringify(activity);
  if (key === last) return;
  last = key;
  sock.write(frame(1, { cmd: 'SET_ACTIVITY', args: { pid: process.pid, activity }, nonce: String(Date.now()) }));
}

let t = null;
bus.on('state', () => { clearTimeout(t); t = setTimeout(update, 1500); }); // Discord rate-limits to ~5/20s

module.exports = { connect, disconnect, update };
