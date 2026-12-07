// Meld Studio remote control (experimental). Meld exposes a Qt WebChannel over
// WebSocket (default port 13376). This is a minimal QWebChannel client: it reads
// the published "meld" object's methods/properties and invokes them by name.
const WebSocket = require('ws');
const { bus, state, patch, toast } = require('../core');
const config = require('../config');

const T = { signal: 1, propertyUpdate: 2, init: 3, idle: 4, invoke: 6, response: 10 };
let ws = null, id = 1, retry = null, methods = {}, propIdx = {}, waits = new Map();

function connect() {
  clearTimeout(retry);
  const c = config.get('meld');
  if (!c.enabled) return;
  try { ws && ws.terminate(); } catch {}
  ws = new WebSocket(`ws://${c.host}:${c.port}`);
  ws.on('open', () => send({ type: T.init, id: 0 }));
  ws.on('message', raw => onMessage(JSON.parse(raw)));
  ws.on('close', () => {
    patch('meld', { connected: false });
    if (config.get('meld.enabled')) retry = setTimeout(connect, 5000);
  });
  ws.on('error', () => {});
}
function disconnect() { clearTimeout(retry); try { ws && ws.close(); } catch {} ws = null; }
const send = m => ws && ws.readyState === 1 && ws.send(JSON.stringify(m));

function onMessage(m) {
  if (m.type === T.response && m.id === 0 && m.data) {
    const meld = m.data.meld;
    if (!meld) return toast('Meld: API object not found. Is the Meld Studio API on?', 'warn');
    methods = {};
    for (const [name, idx] of meld.methods || []) methods[name.replace(/\(.*$/, '')] = idx;
    propIdx = {};
    for (const p of meld.properties || []) { propIdx[p[0]] = p[1]; applyProp(p[1], p[3]); }
    send({ type: T.idle });
    patch('meld', { connected: true });
    toast('Meld Studio connected', 'ok');
  } else if (m.type === T.propertyUpdate) {
    for (const u of m.data || []) for (const [idx, val] of Object.entries(u.properties || {})) applyProp(propIdx[idx], val);
    send({ type: T.idle });
  } else if (m.type === T.response && waits.has(m.id)) {
    waits.get(m.id)(m.data); waits.delete(m.id);
  }
}

function applyProp(name, value) {
  if (name === 'isStreaming') {
    const was = state.meld.streaming;
    patch('meld', { streaming: !!value, liveSince: value ? (state.meld.liveSince || Date.now()) : 0 });
    if (value && !was) bus.emit('live:start', 'Meld');
    if (!value && was) bus.emit('live:end', { source: 'Meld', since: state.meld.liveSince });
  }
  if (name === 'isRecording') patch('meld', { recording: !!value });
  if (name === 'session' && value && value.items) {
    const scenes = Object.entries(value.items).filter(([, v]) => v.type === 'scene').map(([sid, v]) => ({ id: sid, name: v.name, current: v.current }));
    patch('meld', { scenes, scene: (scenes.find(s => s.current) || {}).name || '' });
  }
}

function invoke(name, args = []) {
  return new Promise((resolve, reject) => {
    if (!state.meld.connected) return reject(new Error('Meld not connected'));
    if (!(name in methods)) return reject(new Error('Meld has no method ' + name));
    const mid = ++id;
    waits.set(mid, resolve);
    send({ type: T.invoke, object: 'meld', method: methods[name], args, id: mid });
    setTimeout(() => waits.has(mid) && (waits.delete(mid), resolve(null)), 3000);
  });
}

module.exports = {
  connect, disconnect, invoke,
  toggleStream: () => invoke('toggleStream'),
  toggleRecord: () => invoke('toggleRecord'),
  clip: () => invoke('sendCommand', [config.get('meld.clipCommand')]),
  setScene: name => {
    const s = state.meld.scenes.find(x => x.name === name);
    return s ? invoke('showScene', [s.id]) : Promise.reject(new Error('No Meld scene ' + name));
  }
};
