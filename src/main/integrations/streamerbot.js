// Streamer.bot WebSocket server (Servers/Clients -> WebSocket Server, default 8080).
// Streamer.bot links to Twitch, YouTube, Kick, TikTok, Streamlabs, VTube Studio and
// more, so triggering actions here reaches all of those at once.
const WebSocket = require('ws');
const crypto = require('crypto');
const { patch, state, toast } = require('../core');
const config = require('../config');

let ws = null, retry = null, n = 0;
const sha = s => crypto.createHash('sha256').update(s).digest('base64');

function connect() {
  clearTimeout(retry);
  const c = config.get('streamerbot');
  if (!c.enabled) return;
  try { ws && ws.terminate(); } catch {}
  ws = new WebSocket(`ws://${c.host}:${c.port}/`);
  ws.on('message', raw => {
    const m = JSON.parse(raw);
    if (m.request === 'Hello') {
      if (m.authentication) {
        const pw = config.secret('streamerbotPassword');
        const auth = sha(sha(pw + m.authentication.salt) + m.authentication.challenge);
        ws.send(JSON.stringify({ request: 'Authenticate', id: 'auth', authentication: auth }));
      }
      patch('streamerbot', { connected: true });
      toast('Streamer.bot connected', 'ok');
    }
  });
  ws.on('close', () => { patch('streamerbot', { connected: false }); if (config.get('streamerbot.enabled')) retry = setTimeout(connect, 5000); });
  ws.on('error', () => {});
}
function disconnect() { clearTimeout(retry); try { ws && ws.close(); } catch {} ws = null; }

function doAction(name, args = {}) {
  if (!name || !state.streamerbot.connected) return false;
  ws.send(JSON.stringify({ request: 'DoAction', id: 'vt' + ++n, action: { name }, args }));
  return true;
}

module.exports = { connect, disconnect, doAction };
