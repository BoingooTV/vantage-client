// Shared helper for Vantage browser-source overlays. Query params:
//   ?accent=%23ff3b5c  ?scale=1.5  ?align=right
const Q = new URLSearchParams(location.search);
const root = document.documentElement;
if (Q.get('accent')) root.style.setProperty('--accent', Q.get('accent'));
if (Q.get('scale')) root.style.setProperty('--scale', Q.get('scale'));
if (Q.get('align')) document.body.dataset.align = Q.get('align');

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const fmt = ms => { const s = Math.max(0, Math.floor(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };

function vantage(handlers) {
  const es = new EventSource('/events');
  for (const [evt, fn] of Object.entries(handlers)) es.addEventListener(evt, e => fn(JSON.parse(e.data)));
  es.addEventListener('state', e => { const s = JSON.parse(e.data); if (s.accent && !Q.get('accent')) root.style.setProperty('--accent', s.accent); });
  return es;
}
