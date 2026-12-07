# Maintainer setup: going public

Do these once. Every step is something only the project owner can do (it creates
accounts, keys or public pages), so the code ships with placeholders.

## 1. GitHub repo + auto-updater
1. Create a **public** repo, e.g. `vantage-client`.
2. Replace the GitHub owner (currently `BoingooTV`) in `package.json` (`build.publish`), `src/main/constants.js` and `bot/.env`.
3. Push, then cut a release:
   ```
   npm version patch
   git push --follow-tags
   ```
   `.github/workflows/release.yml` builds Windows, macOS and Linux and publishes the release with `latest.yml`.
   Installed clients pick it up within an hour, or straight away from **F1 → About → Check now**.
4. Windows SmartScreen warns about unsigned installers. A code-signing certificate (or Azure Trusted Signing) removes the warning. Add it to electron-builder later.

## 2. Discord application (Rich Presence + bot, one app)
1. https://discord.com/developers/applications → **New Application** → "Vantage Client".
2. **General Information**: copy the *Application ID* into `DISCORD_CLIENT_ID` in `src/main/constants.js` and in `bot/.env`.
   Upload `build/icon.png` as the app icon.
3. **Rich Presence → Art Assets**: upload `build/discord-rpc-logo.png` named **`logo`** and `build/discord-rpc-live.png` named **`live`**.
4. **Bot**: reset the token and put it in `bot/.env` as `DISCORD_TOKEN`. Never commit it.
   Only turn on the *Server Members* intent if you set `ENABLE_WELCOME=true`.
5. **Invite the bot** with this link (replace the client ID with yours):
   `https://discord.com/oauth2/authorize?client_id=APP_ID&permissions=1879305329&scope=bot+applications.commands`
   That grants Manage Server, Manage Roles, Manage Channels, Create Invite, Manage Expressions, Manage Webhooks,
   View Channels, Send Messages, Manage Messages, Embed Links, Attach Files, Read Message History,
   Mention Everyone and Add Reactions.

## 3. Community server
1. Create the server, invite the bot, put its ID in `GUILD_ID` in `bot/.env`, then run:
   ```
   cd bot
   npm install
   npm run deploy         # registers slash commands
   npm run setup-server   # builds the whole server (safe to re-run)
   npm start
   ```
   `setup-server` (or **/setup** in Discord) applies `bot/src/layout.js`:
   - categories START HERE, VANTAGE, COMMUNITY, SUPPORT and VOICE, with 16 channels
   - roles Vantage Team (staff), Vantage Streamer, Beta Tester, Update Pings, Go-live Pings
   - webhooks for #releases, #go-live, #clips and #session-stats
   - welcome, rules and role-picker posts, the server icon, `:vantage:` and `:vlive:` emojis, and a permanent invite
   - channel IDs written to `bot/.env`; webhook URLs and the invite saved to `bot/data/server.json` (git-ignored)
2. Put the invite in `DISCORD_INVITE` in `src/main/constants.js`.
3. Release posts: set the repo secret `DISCORD_RELEASE_WEBHOOK` to the Releases webhook, the variable
   `ANNOUNCE_WITH_WEBHOOK=true`, and `UPDATE_PING_ROLE_ID` to the Update Pings role. The release workflow
   then posts and pings on every tag. (Or leave those unset and set `RELEASES_CHANNEL_ID` so the bot posts instead.)
4. Host the bot somewhere that stays on, such as a small VPS, Railway or Fly.io: `npm start` in `bot/`.

## 4. Spotify
Spotify apps in development mode only work for up to 25 allow-listed users. For a public client:
- **Default:** leave `SPOTIFY_CLIENT_ID` empty. Each streamer makes their own app (2 minutes, see `/guide spotify`).
- **Or** apply for extended quota on your app, then set `SPOTIFY_CLIENT_ID` so it works for everyone.
Redirect URI: `http://127.0.0.1:8888/callback`.

## 5. Optional
- Release webhook from CI instead of the bot: set the repo variable `ANNOUNCE_WITH_WEBHOOK=true` and the secret `DISCORD_RELEASE_WEBHOOK`. Use one or the other, or you get duplicate posts.
- Rename: search for `Vantage` / `vantage` and update `appId` in `package.json`.
