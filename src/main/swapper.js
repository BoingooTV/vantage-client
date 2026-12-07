// Resource swapper: drop files into Documents/Vantage Client/swapper mirroring the
// game's URL paths (e.g. swapper/assets/img/skybox.png) to replace game assets.
const { protocol, net, session, app, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const SCHEME = 'vantage-swap';
let root = '', index = new Set();

function registerScheme() {
  protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, bypassCSP: true, stream: true } }]);
}

function walk(dir, base = dir) {
  let out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out = out.concat(walk(p, base));
    else out.push(path.relative(base, p).split(path.sep).join('/'));
  }
  return out;
}

function init() {
  root = path.join(app.getPath('documents'), 'Vantage Client', 'swapper');
  fs.mkdirSync(root, { recursive: true });
  const readme = path.join(root, 'README.txt');
  if (!fs.existsSync(readme)) fs.writeFileSync(readme, 'Put replacement files here using the same path as the game URL.\r\nExample: https://kirka.io/assets/img/logo.png -> swapper\\assets\\img\\logo.png\r\nRestart the client (or press Rescan in Settings) after adding files.\r\n');
  protocol.handle(SCHEME, req => {
    const rel = decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, '');
    const file = path.normalize(path.join(root, rel));
    if (!file.startsWith(root)) return new Response('forbidden', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  rescan();
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['*://*/*'] }, (details, cb) => {
    if (!index.size) return cb({});
    let u;
    try { u = new URL(details.url); } catch { return cb({}); }
    if (!/kirka/i.test(u.hostname)) return cb({});
    const rel = decodeURIComponent(u.pathname).replace(/^\/+/, '');
    if (index.has(rel)) return cb({ redirectURL: `${SCHEME}://local/${rel}` });
    cb({});
  });
}

function rescan() {
  try { index = new Set(walk(root).filter(f => f !== 'README.txt')); } catch { index = new Set(); }
  return index.size;
}

module.exports = { registerScheme, init, rescan, open: () => shell.openPath(root), count: () => index.size };
