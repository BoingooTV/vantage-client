# Vantage idea board

✅ = built in v0.1 · 🔜 = next up · 💡 = later / needs research

## Streaming control
- ✅ OBS Studio (obs-websocket v5): go live, record, scenes, mic mute, replay-buffer clips, record chapters
- ✅ Live stream-health pill: bitrate, dropped %, congestion, OBS CPU, render lag
- ✅ Meld Studio remote API (experimental)
- ✅ Hotkey bridge for TikTok LIVE Studio, Streamlabs, Twitch Studio, XSplit (apps with no API)
- ✅ Streamer.bot actions on clip, go-live and match start (which reaches Twitch, YouTube, Kick, TikTok and VTube Studio)
- ✅ Auto scene switching: lobby ↔ gameplay, read from the kirka.io URL
- ✅ Privacy screen (F9): in-game BRB card, OBS switches to the BRB scene, RPC shows "Be right back"
- ✅ Go-live safety: press twice to start or stop
- ✅ Highlight markers: the clip key writes a stream timestamp to `highlights-DATE.txt` for VOD editing
- 🔜 Global hotkeys (optional) that work while alt-tabbed
- 🔜 Auto-start the replay buffer when OBS connects
- 🔜 "Starting soon" countdown scene + timer overlay
- 🔜 Auto clip on multi-kills (needs a reliable kill-feed hook; never touches gameplay input)
- 💡 Vertical (9:16) helper for TikTok: a second capture-friendly window with a cropped game feed
- 💡 Streamlabs Desktop native API (SockJS + token) instead of the hotkey bridge
- 💡 vMix / XSplit native APIs

## Chat & community
- ✅ Twitch chat in game + chat overlay (anonymous, read-only)
- 🔜 YouTube Live and Kick chat
- 🔜 TikTok LIVE chat through Streamer.bot's TikTok integration
- 🔜 Chat commands such as `!song`, `!client` and `!sens`, answered through Streamer.bot
- 💡 Viewer-picked crosshair or theme (channel points → Streamer.bot → Vantage)

## Discord
- ✅ Rich Presence: menu or match + region, Live badge, Watch + Download buttons, optional Spotify line
- ✅ Webhooks: go-live (role ping + Watch button), clip upload (≤10 MB), stream recap
- ✅ Bot: /download /changelog /guide /live /suggest /bug /themes /status /panel /setup
- ✅ /setup builds the whole server: channels, roles and webhooks
- ✅ Bot auto-announces new GitHub releases and pings the Update Pings role
- 🔜 /clips leaderboard (reactions on #clips), weekly "Clip of the Week"
- 🔜 Link Discord ↔ client (OAuth) to auto-give the Vantage Streamer role
- 💡 Crash reports from the client straight into a private #crash-reports channel (opt-in)

## Music
- ✅ Spotify now-playing (in game, overlay, `nowplaying.txt`), prev / play-pause / next
- 🔜 Volume ducking while talking (needs mic level from OBS)
- 💡 Windows media session (any player: YouTube Music, Apple Music, Tidal) as a no-login fallback

## Performance (desktops and laptops)
- ✅ Profiles: Max FPS / Laptop / Low-end, auto-picked on first run (battery and CPU/RAM/GPU detection)
- ✅ Uncapped FPS, vsync toggle, ANGLE backend picker, forced dGPU, GPU raster, zero-copy
- ✅ Never throttles when covered by OBS or alt-tabbed (occlusion + backgrounding disabled)
- ✅ High process priority (main, renderer, GPU)
- ✅ Media keys left free for Spotify
- 🔜 One-click "Windows game tuning" (power plan, Game Mode, HAGS check). Read-only report first
- 🔜 FPS graph + 1% lows in the menu; per-profile benchmark run
- 💡 Laptop: switch profile automatically on battery ↔ AC

## Look & feel
- ✅ 7 client themes + accent override, FPS counter, toasts
- ✅ Custom crosshair, custom game CSS, resource swapper
- ✅ Kirka Community Hub browser (themes, crosshairs, textures) with credit to creators
- 🔜 Kill-icon / skybox / sound packs from the Hub (kill_icons.json, skyboxes.json, sounds.json)
- 🔜 Theme editor with live preview + export to the Hub
- 💡 Animated menu backgrounds (video) with a low-end auto-off

## Distribution
- ✅ GitHub Releases auto-updater (background download, restart to apply), beta channel
- ✅ CI: syntax check on every push; tag → build all 3 OSes → publish
- 🔜 Code signing (Windows SmartScreen), macOS notarization
- 🔜 Portable .zip build for school/locked-down PCs
- 💡 Settings cloud backup (export/import JSON + share codes)

## Ground rules
- No aimbot, ESP, macros or anything that automates gameplay. Overlays only show what the player already sees.
- Community content keeps its creator credit, and nothing is re-hosted without permission.
- Secrets (webhooks, passwords, tokens) are encrypted with the OS keychain and never sent to the renderer.
