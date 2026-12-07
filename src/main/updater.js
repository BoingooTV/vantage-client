// Auto-updater backed by GitHub Releases (electron-updater reads latest.yml that
// electron-builder publishes). Downloads in the background, installs on restart.
const { app } = require('electron');
const { patch, toast } = require('./core');
const config = require('./config');

let autoUpdater = null;

function init() {
  if (!app.isPackaged) { patch('update', { status: 'dev' }); return; }
  try { ({ autoUpdater } = require('electron-updater')); } catch { return; }
  autoUpdater.autoDownload = !!config.get('updates.auto');
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = !!config.get('updates.prerelease');
  autoUpdater.on('checking-for-update', () => patch('update', { status: 'checking' }));
  autoUpdater.on('update-not-available', () => patch('update', { status: 'latest' }));
  autoUpdater.on('update-available', i => { patch('update', { status: 'downloading', version: i.version, notes: i.releaseNotes }); toast(`Update v${i.version} found, downloading…`, 'info'); });
  autoUpdater.on('download-progress', p => patch('update', { progress: Math.round(p.percent) }));
  autoUpdater.on('update-downloaded', i => { patch('update', { status: 'ready', version: i.version }); toast(`v${i.version} is ready. Restart from the menu to update.`, 'ok', 8000); });
  autoUpdater.on('error', e => patch('update', { status: 'error', error: String(e.message || e).slice(0, 200) }));
  check();
  setInterval(check, 60 * 60 * 1000);
}

function check() { if (autoUpdater) autoUpdater.checkForUpdates().catch(() => {}); }
function install() { if (autoUpdater) autoUpdater.quitAndInstall(false, true); }
function download() { if (autoUpdater) autoUpdater.downloadUpdate().catch(() => {}); }

module.exports = { init, check, install, download };
