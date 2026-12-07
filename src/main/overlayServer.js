// Local browser-source server for OBS / Meld / TikTok LIVE Studio / Streamlabs.
// Add a Browser Source with http://127.0.0.1:7171/overlay/<name>.
// Overlays get live data over Server-Sent Events at /events.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { bus, state } = require('./core');
const config = require('./config');

const DIR = path.join(__dirname, '..', 'overlays');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml' };
const clients = new Set();
let server = null;

function publicState() {
  return {
    game: state.game, session: state.session,
    live: state.obs.streaming || state.meld.streaming,
    liveSince: state.obs.liveSince || state.meld.liveSince || 0,
    recording: state.obs.recording || state.meld.recording,
    health: state.obs.health,
    spotify: state.spotify.track,
    counterLabel: config.get('streamer.counterLabel'),
    privacy: state.privacy,
    accent: config.get('ui.accent')
  };
}

function broadcast(event, data) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) res.write(msg);
}

function start() {
  if (server || !config.get('overlay.enabled')) return;
  server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'Access-Control-Allow-Origin': '*' });
      res.write(`event: state\ndata: ${JSON.stringify(publicState())}\n\n`);
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return;
    }
    if (url.pathname === '/state') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(publicState())); }
    let rel = url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\/overlay\//, '').replace(/^\//, '');
    if (!path.extname(rel)) rel += '.html';
    const file = path.normalize(path.join(DIR, rel));
    if (!file.startsWith(DIR)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
      res.end(buf);
    });
  });
  server.on('error', () => { server = null; });
  server.listen(config.get('overlay.port'), '127.0.0.1');
}

let t = null;
bus.on('state', () => { clearTimeout(t); t = setTimeout(() => broadcast('state', publicState()), 100); });
bus.on('chat', m => broadcast('chat', m));
bus.on('alert', a => broadcast('alert', a));

module.exports = { start, url: () => `http://127.0.0.1:${config.get('overlay.port')}` };
