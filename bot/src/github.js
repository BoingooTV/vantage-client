const env = require('./env');

async function gh(p) {
  const r = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}${p}`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'vantage-bot', ...(env.GITHUB_TOKEN ? { Authorization: `Bearer ${env.GITHUB_TOKEN}` } : {}) }
  });
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
  return r.json();
}

const latest = () => gh('/releases/latest');
const byTag = tag => gh(`/releases/tags/${encodeURIComponent(tag.startsWith('v') ? tag : 'v' + tag)}`);
const list = () => gh('/releases?per_page=10');

function installerFor(release) {
  const assets = release.assets || [];
  const pick = re => assets.find(a => re.test(a.name));
  return {
    windows: pick(/\.exe$/i), mac: pick(/\.dmg$/i), linux: pick(/\.AppImage$/i)
  };
}

module.exports = { latest, byTag, list, installerFor };
