// Discord webhooks: go-live / stream-ended announcements, clip uploads, session stats.
// Pair with the Vantage bot's /setup command, which creates the channels and webhooks.
const fs = require('fs');
const path = require('path');
const { bus, state, fmtDuration, toast } = require('../core');
const config = require('../config');
const C = require('../constants');

const COLORS = { live: 0xff3b5c, clip: 0x7c5cff, end: 0x3a3f58, stats: 0x22d3a6 };
const MAX_UPLOAD = 10 * 1024 * 1024;
let queue = Promise.resolve();

function who() { return config.get('webhooks.name') || 'A Vantage streamer'; }
function footer() { return { text: `${C.APP_NAME} • Kirka.io` }; }

function post(secretKey, payload, filePath) {
  const url = config.secret(secretKey);
  if (!url) return;
  queue = queue.then(async () => {
    const body = { username: 'Vantage', allowed_mentions: { parse: [], roles: [] }, ...payload };
    const role = config.get('webhooks.mentionRoleId');
    if (role && payload.ping) { body.content = `<@&${role}> ${body.content || ''}`; body.allowed_mentions.roles = [role]; }
    delete body.ping;
    let res;
    if (filePath) {
      const fd = new FormData();
      fd.append('payload_json', JSON.stringify(body));
      fd.append('files[0]', new Blob([fs.readFileSync(filePath)]), path.basename(filePath));
      res = await fetch(url + '?wait=true', { method: 'POST', body: fd });
    } else {
      res = await fetch(url + '?wait=true', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    }
    if (res.status === 429) { const j = await res.json(); await new Promise(r => setTimeout(r, (j.retry_after || 1) * 1000)); }
    else if (!res.ok) toast('Discord webhook failed (' + res.status + ')', 'warn');
  }).catch(() => {});
}

bus.on('live:start', source => {
  const url = config.get('streamer.streamUrl');
  post('webhookLive', {
    ping: true,
    content: `🔴 **${who()}** is live on Kirka.io!`,
    embeds: [{
      title: url ? 'Watch the stream' : 'Live now', url: /^https?:/.test(url) ? url : undefined,
      description: `Streaming with ${source} via ${C.APP_NAME}.`,
      color: COLORS.live, timestamp: new Date().toISOString(), footer: footer()
    }],
    components: /^https?:/.test(url) ? [{ type: 1, components: [{ type: 2, style: 5, label: 'Watch live', url }] }] : undefined
  });
});

bus.on('live:end', ({ since }) => {
  if (!config.get('webhooks.announceEnd')) return;
  const s = state.session;
  post('webhookLive', {
    embeds: [{
      title: `${who()} ended the stream`, color: COLORS.end,
      fields: [
        { name: 'Duration', value: since ? fmtDuration(Date.now() - since) : '—', inline: true },
        { name: 'Matches', value: String(s.matches), inline: true },
        { name: 'Clips', value: String(s.clips), inline: true },
        { name: config.get('streamer.counterLabel') || 'Counter', value: String(s.counter), inline: true }
      ],
      timestamp: new Date().toISOString(), footer: footer()
    }]
  });
});

bus.on('clip:saved', ({ path: p, source }) => {
  let size = 0;
  try { size = fs.statSync(p).size; } catch {}
  const upload = config.get('webhooks.uploadClips') && size > 0 && size <= MAX_UPLOAD;
  post('webhookClips', {
    embeds: [{
      title: `🎬 New clip from ${who()}`, color: COLORS.clip,
      description: upload ? 'Clip attached below.' : `Saved locally (${(size / 1048576).toFixed(1)} MB, too big for a webhook). Upload it by hand.`,
      fields: [{ name: 'Captured with', value: source, inline: true }, { name: 'Map state', value: state.game.mode, inline: true }],
      timestamp: new Date().toISOString(), footer: footer()
    }]
  }, upload ? p : null);
});

function postStats() {
  const s = state.session;
  post('webhookStats', {
    embeds: [{
      title: `📊 Session recap: ${who()}`, color: COLORS.stats,
      fields: [
        { name: 'Session', value: fmtDuration(Date.now() - s.start), inline: true },
        { name: 'Matches', value: String(s.matches), inline: true },
        { name: 'Clips', value: String(s.clips), inline: true },
        { name: 'Highlights', value: String(s.highlights), inline: true },
        { name: config.get('streamer.counterLabel') || 'Counter', value: String(s.counter), inline: true }
      ],
      timestamp: new Date().toISOString(), footer: footer()
    }]
  });
}

function test(secretKey) {
  post(secretKey, { embeds: [{ title: '✅ Vantage webhook connected', description: 'This channel will receive Vantage notifications.', color: COLORS.clip, footer: footer() }] });
}

module.exports = { post, postStats, test };
