// Hotkey bridge for streaming apps without a public API (TikTok LIVE Studio,
// Streamlabs Desktop, Twitch Studio, XSplit...). It focuses the app, sends the
// hotkey you bound inside that app, then gives focus back to the game.
// Windows only, best-effort: works when the target app accepts keyboard hotkeys.
const { spawn, execFile } = require('child_process');
const config = require('../config');
const { toast } = require('../core');

const PRESETS = {
  tiktok: { name: 'TikTok LIVE Studio', windowTitle: 'TikTok LIVE Studio', exe: '%LOCALAPPDATA%\\Programs\\TikTok LIVE Studio\\TikTok LIVE Studio Launcher.exe' },
  streamlabs: { name: 'Streamlabs Desktop', windowTitle: 'Streamlabs', exe: '%ProgramFiles%\\Streamlabs OBS\\Streamlabs OBS.exe' },
  twitchstudio: { name: 'Twitch Studio', windowTitle: 'Twitch Studio', exe: '' },
  xsplit: { name: 'XSplit Broadcaster', windowTitle: 'XSplit Broadcaster', exe: '' },
  custom: { name: 'Custom app', windowTitle: '', exe: '' }
};

const expand = p => p.replace(/%([^%]+)%/g, (_, v) => process.env[v] || '');

function launch() {
  const c = config.get('bridge');
  const exe = expand(c.exePath || (PRESETS[c.preset] || {}).exe || '');
  if (!exe) return toast('Set the app path in Integrations → Hotkey bridge', 'warn');
  try { spawn(exe, [], { detached: true, stdio: 'ignore' }).unref(); toast('Launching ' + (PRESETS[c.preset] || {}).name, 'info'); }
  catch (e) { toast('Could not launch: ' + e.message, 'error'); }
}

// keys use WScript SendKeys syntax: ^ = Ctrl, % = Alt, + = Shift, {F8} etc.
function send(which, refocus) {
  const c = config.get('bridge');
  const keys = c[which + 'Keys'];
  if (!c.enabled || !keys || process.platform !== 'win32') return false;
  const esc = s => s.replace(/'/g, "''");
  const ps = `$w=New-Object -ComObject WScript.Shell; if($w.AppActivate('${esc(c.windowTitle)}')){Start-Sleep -Milliseconds 120; $w.SendKeys('${esc(keys)}'); 'ok'} else {'missing'}`;
  execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command', ps], { timeout: 5000 }, (err, out) => {
    if (String(out).includes('missing')) toast(`${c.windowTitle} window not found`, 'warn');
    setTimeout(() => refocus && refocus(), 150);
  });
  return true;
}

module.exports = { PRESETS, launch, send };
