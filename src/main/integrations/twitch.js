// Read-only Twitch chat (anonymous IRC, no login) for the in-game chat panel
// and the chat browser-source overlay.
const WebSocket = require('ws');
const { bus, patch } = require('../core');
const config = require('../config');

let ws = null, retry = null;

function parseTags(raw) {
  const tags = {};
  for (const kv of raw.slice(1).split(';')) { const [k, v = ''] = kv.split('='); tags[k] = v.replace(/\\s/g, ' '); }
  return tags;
}

function connect() {
  clearTimeout(retry);
  const channel = String(config.get('twitch.channel') || '').toLowerCase().replace(/^#|.*twitch\.tv\//g, '').trim();
  if (!channel) return;
  try { ws && ws.terminate(); } catch {}
  ws = new WebSocket('wss://irc-ws.chat.twitch.tv:443');
  ws.on('open', () => {
    ws.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
    ws.send('PASS SCHMOOPIIE');
    ws.send('NICK justinfan' + Math.floor(10000 + Math.random() * 80000));
    ws.send('JOIN #' + channel);
    patch('twitch', { connected: true, channel });
  });
  ws.on('message', data => {
    for (const line of String(data).split('\r\n').filter(Boolean)) {
      if (line.startsWith('PING')) { ws.send('PONG :tmi.twitch.tv'); continue; }
      const m = line.match(/^(@\S+) :(\w+)!\S+ PRIVMSG #\S+ :(.*)$/);
      if (!m) continue;
      const tags = parseTags(m[1]);
      bus.emit('chat', {
        platform: 'twitch',
        user: tags['display-name'] || m[2],
        color: tags.color || '#a78bfa',
        text: m[3],
        mod: tags.mod === '1', sub: tags.subscriber === '1',
        badges: (tags.badges || '').split(',').filter(Boolean).map(b => b.split('/')[0])
      });
    }
  });
  ws.on('close', () => { patch('twitch', { connected: false }); retry = setTimeout(connect, 5000); });
  ws.on('error', () => {});
}

function disconnect() { clearTimeout(retry); try { ws && ws.close(); } catch {} ws = null; patch('twitch', { connected: false }); }

module.exports = { connect, disconnect };
