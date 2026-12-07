<p align="center"><img src="build/icon.png" width="110" alt="Vantage"></p>
<h1 align="center">Vantage Client</h1>
<p align="center"><b>The streamer-first client for Kirka.io</b><br>OBS · Meld Studio · TikTok LIVE Studio · Streamer.bot · Spotify · Discord · max-FPS on desktops and laptops</p>

<p align="center"><a href="https://github.com/BoingooTV/vantage-client/releases/latest"><b>Download</b></a> · <a href="https://discord.gg/upsvyt4NFz"><b>Discord</b></a></p>

<p align="center"><img src="docs/screenshots/menu.png" width="820" alt="Vantage F1 menu"></p>

---

## Features
| | |
|---|---|
| 🎥 **Stream control in game** | Go live, record, clip, switch scenes and mute your mic from F-keys or the F1 dashboard. Works with **OBS**, **Meld Studio**, and **TikTok LIVE Studio / Streamlabs / XSplit** through the hotkey bridge |
| 📈 **Stream health** | Live bitrate, dropped frames and OBS CPU shown in a pill at the top of the screen |
| 🎬 **Clips + highlights** | F6 saves the OBS replay buffer, adds a record chapter, logs a timestamp for editing and posts the clip to Discord |
| 🙈 **Privacy screen** | F9 covers the game, switches OBS to your BRB scene and hides your RPC |
| 🔀 **Auto scenes** | Switches between your lobby and gameplay scenes as you join and leave matches |
| 🤖 **Streamer.bot** | Runs your actions on clip, go-live and match start, reaching Twitch, YouTube, Kick and TikTok |
| 🎵 **Spotify** | Now-playing in game, on an overlay and in `nowplaying.txt`, plus playback controls |
| 💬 **Discord** | Rich Presence (match/menu, region, LIVE badge, Watch button), go-live and clip webhooks, session recaps |
| 🖼️ **Overlays** | Browser sources for any streaming app: LIVE badge, now playing, session stats, alerts, Twitch chat |
| ⚡ **Performance** | Auto-picked profiles for desktop, laptop and low-end PCs. Uncapped FPS, dGPU forcing, ANGLE backends, no throttling behind OBS |
| 🎨 **Customise** | 7 themes, custom crosshair, game CSS, resource swapper, Kirka Community Hub browser |
| 🔄 **Auto-updates** | From GitHub Releases, with a beta channel |

## Default hotkeys
`F1` menu · `F3` counter (+Shift = −1) · `F4` lobby · `F5` reload · `F6` clip · `F7` record · `F8` go live (press twice) · `F9` privacy · `F10` chat · `F11` fullscreen. Rebind them in F1 → Hotkeys.

## Overlays
Add these as Browser Sources (OBS, Meld, TikTok LIVE Studio, Streamlabs): `http://127.0.0.1:7171/overlay/live`, `nowplaying`, `stats`, `alerts`, `chat`.
Open `http://127.0.0.1:7171` for previews and options (`?accent=%23ff3b5c&scale=1.5`).

## Develop
```
npm install
npm start          # run the client
npm run dev        # adds Ctrl+Shift+I devtools
npm run check      # syntax-check client + bot
npm run dist:win   # build an installer into dist/
```
Discord bot: see `bot/` and [docs/SETUP.md](docs/SETUP.md).

## Layout
```
src/main/            Electron main process
  main.js            window, hotkeys, IPC, unified stream actions
  perf.js            Chromium flags, profiles, process priority, hardware detection
  config.js          settings + OS-encrypted secrets
  core.js            shared state + event bus
  integrations/      obs, meld, streamerbot, bridge (TikTok etc.), discordRpc, spotify, webhooks, twitch
  overlayServer.js   browser-source server (SSE)
  hub.js swapper.js updater.js
src/preload/game.js  in-game HUD + F1 menu (isolated world)
src/ui/client.css    client UI + themes
src/overlays/        browser-source overlays
bot/                 discord.js community bot
.github/workflows/   CI + release pipeline
```

## Credits
Inspired by the Kirka community clients listed on the Kirka Community Hub (Celeste, Helium, Redline, Publikc, Dawn, Smudgy, Aero, Coke/Juice and the official client). Vantage's code is written from scratch. Community themes and crosshairs are loaded from the KCH, and credit stays with their creators.
Not affiliated with Kirka.io. Vantage has no cheats and does not automate gameplay.

MIT License.
