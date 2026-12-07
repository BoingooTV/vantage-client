// Chromium/Electron performance tuning. Switches must be applied before app 'ready',
// so changes here take effect after a restart.
const { app } = require('electron');
const os = require('os');

const PROFILES = {
  max: {
    label: 'Max FPS (desktop)',
    unlimitedFps: true, disableVsync: true, gpuRasterization: true, zeroCopy: true,
    ignoreBlocklist: true, forceHighPerfGpu: true, highPriority: true, angle: 'default'
  },
  laptop: {
    // Uncapped FPS on a laptop mostly turns into heat and throttling. Keeping vsync
    // gives steadier frametimes, and forcing the dGPU avoids running on the iGPU.
    label: 'Laptop (smooth & cool)',
    unlimitedFps: false, disableVsync: false, gpuRasterization: true, zeroCopy: true,
    ignoreBlocklist: true, forceHighPerfGpu: true, highPriority: true, angle: 'd3d11'
  },
  potato: {
    label: 'Low-end / integrated GPU',
    unlimitedFps: true, disableVsync: true, gpuRasterization: false, zeroCopy: false,
    ignoreBlocklist: true, forceHighPerfGpu: false, highPriority: true, angle: 'd3d9'
  }
};

function applySwitches(cfg) {
  const p = cfg.perf;
  const sw = (k, v) => (v === undefined ? app.commandLine.appendSwitch(k) : app.commandLine.appendSwitch(k, v));
  const enable = [];
  const disable = [
    'CalculateNativeWinOcclusion',   // keep rendering when OBS captures a covered window
    'HardwareMediaKeyHandling',      // don't steal media keys from Spotify
    'MediaSessionService'
  ];

  if (p.unlimitedFps) sw('disable-frame-rate-limit');
  if (p.disableVsync) sw('disable-gpu-vsync');
  if (p.ignoreBlocklist) sw('ignore-gpu-blocklist');
  if (p.gpuRasterization) { sw('enable-gpu-rasterization'); sw('enable-oop-rasterization'); }
  if (p.zeroCopy) sw('enable-zero-copy');
  if (p.forceHighPerfGpu) sw('force_high_performance_gpu');
  if (p.angle && p.angle !== 'default') sw('use-angle', p.angle);

  // Streaming essentials: never throttle the game when it is behind OBS or alt-tabbed.
  sw('disable-renderer-backgrounding');
  sw('disable-background-timer-throttling');
  sw('disable-backgrounding-occluded-windows');
  sw('autoplay-policy', 'no-user-gesture-required');
  sw('enable-quic');
  sw('enable-accelerated-2d-canvas');
  sw('disable-breakpad');
  sw('disable-print-preview');
  sw('disable-metrics');
  sw('disable-component-update');

  for (const raw of String(p.extraFlags || '').split(/\s+/).filter(Boolean)) {
    const [k, ...rest] = raw.replace(/^--/, '').split('=');
    if (k === 'enable-features') enable.push(...rest.join('=').split(','));
    else if (k === 'disable-features') disable.push(...rest.join('=').split(','));
    else sw(k, rest.length ? rest.join('=') : undefined);
  }
  if (enable.length) sw('enable-features', enable.join(','));
  sw('disable-features', disable.join(','));
}

// Raise OS priority of the main, renderer and GPU processes.
function boostProcesses(win) {
  const hi = os.constants.priority.PRIORITY_HIGH;
  const pids = new Set([process.pid]);
  try { pids.add(win.webContents.getOSProcessId()); } catch {}
  for (const m of app.getAppMetrics()) if (m.type === 'GPU') pids.add(m.pid);
  for (const pid of pids) { try { os.setPriority(pid, hi); } catch {} }
}

function hardwareSummary() {
  const cpus = os.cpus();
  return {
    cpu: cpus[0] ? cpus[0].model.trim() : 'unknown',
    cores: cpus.length,
    ramGb: Math.round(os.totalmem() / 1073741824),
    platform: `${process.platform} ${os.release()}`,
    gpu: app.getGPUFeatureStatus()
  };
}

// Suggest a profile on first run: laptops (battery present) -> laptop, weak machines -> potato.
async function suggestProfile() {
  const cores = os.cpus().length;
  const ram = os.totalmem() / 1073741824;
  if (cores <= 4 || ram < 6) return 'potato';
  try {
    const info = await app.getGPUInfo('basic');
    const gpus = (info.gpuDevice || []).length;
    const battery = await hasBattery();
    if (battery) return 'laptop';
    if (gpus === 1 && /intel/i.test(JSON.stringify(info.gpuDevice))) return 'potato';
  } catch {}
  return 'max';
}

function hasBattery() {
  if (process.platform !== 'win32') return Promise.resolve(false);
  return new Promise(resolve => {
    require('child_process').execFile('powershell', ['-NoProfile', '-Command',
      '(Get-CimInstance Win32_Battery | Measure-Object).Count'], { timeout: 4000 },
    (err, out) => resolve(!err && Number(String(out).trim()) > 0));
  });
}

module.exports = { PROFILES, applySwitches, boostProcesses, hardwareSummary, suggestProfile };
