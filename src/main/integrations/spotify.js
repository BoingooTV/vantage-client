// Spotify Web API with Authorization Code + PKCE (no client secret in the app).
// Shows now-playing in game, on the overlay, in nowplaying.txt (OBS text source)
// and optionally in Discord RPC. Playback control needs Spotify Premium.
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { shell, app } = require('electron');
const { patch, state, toast } = require('../core');
const config = require('../config');
const C = require('../constants');

const SCOPES = 'user-read-currently-playing user-read-playback-state user-modify-playback-state';
let access = null, expires = 0, timer = null, server = null;

const b64url = b => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const clientId = () => config.get('spotify.clientId') || C.SPOTIFY_CLIENT_ID;

function login() {
  if (!clientId()) return toast('Add your Spotify Client ID first (Integrations → Spotify)', 'warn', 5000);
  const verifier = b64url(crypto.randomBytes(48));
  const challenge = b64url(crypto.createHash('sha256').update(verifier).digest());
  const stateTok = b64url(crypto.randomBytes(12));
  const redirect = new URL(C.SPOTIFY_REDIRECT);
  try { server && server.close(); } catch {}
  server = http.createServer(async (req, res) => {
    const u = new URL(req.url, C.SPOTIFY_REDIRECT);
    if (u.pathname !== redirect.pathname) { res.writeHead(404); return res.end(); }
    const ok = u.searchParams.get('state') === stateTok && u.searchParams.get('code');
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(`<body style="background:#0b0b12;color:#fff;font-family:sans-serif;display:grid;place-items:center;height:100vh"><h2>${ok ? 'Spotify connected. You can close this tab.' : 'Spotify login failed.'}</h2></body>`);
    server.close();
    if (!ok) return toast('Spotify login failed', 'error');
    try {
      await token({ grant_type: 'authorization_code', code: u.searchParams.get('code'), redirect_uri: C.SPOTIFY_REDIRECT, code_verifier: verifier });
      toast('Spotify connected', 'ok');
      start();
    } catch (e) { toast('Spotify: ' + e.message, 'error'); }
  }).listen(Number(redirect.port), redirect.hostname);
  const q = new URLSearchParams({ client_id: clientId(), response_type: 'code', redirect_uri: C.SPOTIFY_REDIRECT, code_challenge_method: 'S256', code_challenge: challenge, scope: SCOPES, state: stateTok });
  shell.openExternal('https://accounts.spotify.com/authorize?' + q);
}

async function token(params) {
  const r = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId(), ...params })
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error_description || j.error || r.status);
  access = j.access_token;
  expires = Date.now() + (j.expires_in - 60) * 1000;
  if (j.refresh_token) config.setSecret('spotifyRefresh', j.refresh_token);
}

async function api(method, p, body) {
  if (!access || Date.now() > expires) {
    const rt = config.secret('spotifyRefresh');
    if (!rt) throw new Error('not logged in');
    await token({ grant_type: 'refresh_token', refresh_token: rt });
  }
  const r = await fetch('https://api.spotify.com/v1' + p, { method, headers: { Authorization: 'Bearer ' + access, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  if (r.status === 204) return null;
  if (r.status === 403 && method !== 'GET') throw new Error('Playback control needs Spotify Premium');
  if (!r.ok) throw new Error('Spotify HTTP ' + r.status);
  return r.json();
}

async function poll() {
  try {
    const j = await api('GET', '/me/player/currently-playing');
    const it = j && j.item;
    const track = it ? {
      title: it.name,
      artist: (it.artists || []).map(a => a.name).join(', '),
      album: it.album && it.album.name,
      art: it.album && it.album.images && (it.album.images[1] || it.album.images[0] || {}).url,
      url: it.external_urls && it.external_urls.spotify,
      playing: !!j.is_playing,
      progress: j.progress_ms, duration: it.duration_ms
    } : null;
    const changed = JSON.stringify([track && track.title, track && track.playing]) !== JSON.stringify([state.spotify.track && state.spotify.track.title, state.spotify.track && state.spotify.track.playing]);
    patch('spotify', { connected: true, track });
    if (changed && config.get('spotify.writeTxt')) writeTxt(track);
  } catch (e) {
    if (/not logged in/.test(e.message)) { stop(); patch('spotify', { connected: false }); }
  }
}

function writeTxt(track) {
  const dir = path.join(app.getPath('documents'), 'Vantage Client', 'obs');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'nowplaying.txt'), track && track.playing ? `${track.title} — ${track.artist}   ` : '');
}

function start() {
  stop();
  if (!config.get('spotify.enabled') || !config.secret('spotifyRefresh')) return;
  poll();
  timer = setInterval(poll, 4000);
}
function stop() { clearInterval(timer); timer = null; }
function logout() { config.setSecret('spotifyRefresh', ''); access = null; stop(); patch('spotify', { connected: false, track: null }); }

const control = {
  playPause: () => api('PUT', state.spotify.track && state.spotify.track.playing ? '/me/player/pause' : '/me/player/play').then(poll),
  next: () => api('POST', '/me/player/next').then(() => setTimeout(poll, 400)),
  prev: () => api('POST', '/me/player/previous').then(() => setTimeout(poll, 400)),
  volume: pct => api('PUT', `/me/player/volume?volume_percent=${Math.round(pct)}`)
};

module.exports = { login, logout, start, stop, ...control };
