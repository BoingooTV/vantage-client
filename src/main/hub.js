// Kirka Community Hub browser: themes (CSS), crosshairs and textures from the
// public KCH data repo, normalized for the in-game "Community" tab.
const C = require('./constants');
const cache = {};

const FILES = { css: 'css.json', crosshair: 'crosshair.json', texture: 'texture.json' };

async function list(kind) {
  if (!FILES[kind]) throw new Error('unknown kind');
  if (cache[kind] && Date.now() - cache[kind].t < 10 * 60 * 1000) return cache[kind].items;
  const r = await fetch(C.KCH_DATA + FILES[kind]);
  if (!r.ok) throw new Error('Community Hub HTTP ' + r.status);
  const raw = await r.json();
  const items = raw.map((x, i) => ({
    id: x.id || `${kind}-${i}`,
    title: x.title || x.id || `${kind} ${i + 1}`,
    description: x.description || '',
    owner: x.owner || 'Unknown',
    tags: x.tags || [],
    featured: x.label === 'featured',
    image: x.homeImage || x.Crosshair || x.textureImage || '',
    image2: x.ingameImage || '',
    download: x.downloadUrl || x.Crosshair || x.textureImage || '',
    free: (x.availability || 'free') === 'free'
  })).filter(x => x.download);
  cache[kind] = { t: Date.now(), items };
  return items;
}

async function fetchText(url) {
  if (!/^https:\/\//.test(url)) throw new Error('https only');
  const r = await fetch(url);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const text = await r.text();
  if (text.length > 2_000_000) throw new Error('file too large');
  return text;
}

module.exports = { list, fetchText };
