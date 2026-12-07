// OBS Studio 28+ built-in obs-websocket v5 client (Tools -> WebSocket Server Settings).
const WebSocket = require('ws');
const crypto = require('crypto');
const { bus, state, patch, toast } = require('../core');
const config = require('../config');

const sha = s => crypto.createHash('sha256').update(s).digest('base64');
let ws = null, reqId = 0, pending = new Map(), retry = null, healthTimer = null, lastBytes = null;

function connect() {
  clearTimeout(retry);
  const c = config.get('obs');
  if (!c.enabled) return;
  try { ws && ws.terminate(); } catch {}
  ws = new WebSocket(`ws://${c.host}:${c.port}`, 'obswebsocket.json');
  ws.on('message', raw => onMessage(JSON.parse(raw)));
  ws.on('close', () => {
    if (state.obs.connected) toast('OBS disconnected', 'warn');
    patch('obs', { connected: false });
    clearInterval(healthTimer);
    if (config.get('obs.enabled')) retry = setTimeout(connect, 5000);
  });
  ws.on('error', () => {});
}

function disconnect() { clearTimeout(retry); try { ws && ws.close(); } catch {} ws = null; }

function onMessage(msg) {
  const { op, d } = msg;
  if (op === 0) { // Hello
    const identify = { rpcVersion: 1 };
    if (d.authentication) {
      const pw = config.secret('obsPassword');
      identify.authentication = sha(sha(pw + d.authentication.salt) + d.authentication.challenge);
    }
    ws.send(JSON.stringify({ op: 1, d: identify }));
  } else if (op === 2) { // Identified
    patch('obs', { connected: true });
    toast('OBS connected', 'ok');
    refresh();
    healthTimer = setInterval(pollHealth, 2000);
  } else if (op === 5) onEvent(d.eventType, d.eventData || {});
  else if (op === 7) {
    const p = pending.get(d.requestId);
    if (!p) return;
    pending.delete(d.requestId);
    d.requestStatus.result ? p.resolve(d.responseData || {}) : p.reject(new Error(d.requestStatus.comment || 'OBS request failed'));
  }
}

function call(requestType, requestData) {
  return new Promise((resolve, reject) => {
    if (!ws || ws.readyState !== 1 || !state.obs.connected) return reject(new Error('OBS not connected'));
    const requestId = String(++reqId);
    pending.set(requestId, { resolve, reject });
    ws.send(JSON.stringify({ op: 6, d: { requestType, requestId, requestData } }));
    setTimeout(() => pending.has(requestId) && (pending.delete(requestId), reject(new Error('OBS timeout'))), 5000);
  });
}

async function refresh() {
  try {
    const [stream, rec, scenes] = await Promise.all([call('GetStreamStatus'), call('GetRecordStatus'), call('GetSceneList')]);
    patch('obs', {
      streaming: stream.outputActive,
      liveSince: stream.outputActive ? Date.now() - (stream.outputDuration || 0) : 0,
      recording: rec.outputActive,
      scene: scenes.currentProgramSceneName,
      scenes: scenes.scenes.map(s => s.sceneName).reverse()
    });
    const rb = await call('GetReplayBufferStatus').catch(() => ({ outputActive: false }));
    patch('obs', { replayBuffer: rb.outputActive });
  } catch {}
}

async function pollHealth() {
  if (!state.obs.streaming) { lastBytes = null; return; }
  try {
    const [s, stats] = await Promise.all([call('GetStreamStatus'), call('GetStats')]);
    const now = Date.now();
    let kbps = 0;
    if (lastBytes) kbps = Math.round(((s.outputBytes - lastBytes.b) * 8) / (now - lastBytes.t));
    lastBytes = { b: s.outputBytes, t: now };
    patch('obs', {
      health: {
        kbps,
        dropped: s.outputTotalFrames ? +(100 * s.outputSkippedFrames / s.outputTotalFrames).toFixed(2) : 0,
        congestion: Math.round((s.outputCongestion || 0) * 100),
        cpu: Math.round(stats.cpuUsage || 0),
        fps: Math.round(stats.activeFps || 0),
        renderLag: stats.renderTotalFrames ? +(100 * stats.renderSkippedFrames / stats.renderTotalFrames).toFixed(2) : 0
      }
    });
  } catch {}
}

function onEvent(type, d) {
  switch (type) {
    case 'StreamStateChanged':
      if (d.outputState === 'OBS_WEBSOCKET_OUTPUT_STARTED') { patch('obs', { streaming: true, liveSince: Date.now() }); bus.emit('live:start', 'OBS'); }
      if (d.outputState === 'OBS_WEBSOCKET_OUTPUT_STOPPED') { const since = state.obs.liveSince; patch('obs', { streaming: false, liveSince: 0, health: null }); bus.emit('live:end', { source: 'OBS', since }); }
      break;
    case 'RecordStateChanged':
      if (d.outputState === 'OBS_WEBSOCKET_OUTPUT_STARTED') { patch('obs', { recording: true }); toast('Recording started', 'rec'); }
      if (d.outputState === 'OBS_WEBSOCKET_OUTPUT_STOPPED') { patch('obs', { recording: false }); toast('Recording saved', 'ok'); bus.emit('record:saved', d.outputPath); }
      break;
    case 'ReplayBufferStateChanged': patch('obs', { replayBuffer: d.outputActive }); break;
    case 'ReplayBufferSaved': bus.emit('clip:saved', { path: d.savedReplayPath, source: 'OBS' }); break;
    case 'CurrentProgramSceneChanged': patch('obs', { scene: d.sceneName }); break;
    case 'SceneListChanged': patch('obs', { scenes: d.scenes.map(s => s.sceneName).reverse() }); break;
    case 'ExitStarted': patch('obs', { connected: false }); break;
  }
}

const actions = {
  toggleStream: () => call('ToggleStream'),
  toggleRecord: () => call('ToggleRecord'),
  setScene: sceneName => call('SetCurrentProgramScene', { sceneName }),
  toggleMute: inputName => call('ToggleInputMute', { inputName }),
  async clip() {
    if (!state.obs.replayBuffer) {
      await call('StartReplayBuffer').catch(() => {});
      toast('Replay buffer was off; it is on now. Clips will save from here on.', 'warn', 5000);
      return false;
    }
    await call('SaveReplayBuffer');
    call('CreateRecordChapter', { chapterName: 'Highlight' }).catch(() => {}); // OBS 30.2+ hybrid MP4
    return true;
  }
};

module.exports = { connect, disconnect, call, ...actions };
