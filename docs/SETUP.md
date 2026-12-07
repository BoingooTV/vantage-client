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
5. **Invite the bot**: Installation → Guild Install, scopes `bot applications.commands`, with these permissions:
   Manage Roles, Manage Channels, Manage Webhooks, Send Messages, Send Messages in Threads, Create Public Threads, Embed Links, Add Reactions, Mention Everyone.

## 3. Community server
1. Create the server, invite the bot, then run:
   ```
   cd bot
   npm install
   copy .env.example .env   # fill it in
   npm run deploy           # registers slash commands
   npm start
   ```
2. In Discord run **/setup**. It creates the category, channels (announcements, releases, go-live, clips,
   session-stats, themes, suggestions, support), roles and three webhooks, and prints the IDs for `.env`.
3. Run **/panel** in a welcome channel to post the download buttons and self-roles.
4. Make a permanent invite and put it in `DISCORD_INVITE` in `src/main/constants.js`.
5. Host the bot somewhere that stays on, such as a small VPS, Railway or Fly.io: `node src/index.js`.

## 4. Spotify
Spotify apps in development mode only work for up to 25 allow-listed users. For a public client:
- **Default:** leave `SPOTIFY_CLIENT_ID` empty. Each streamer makes their own app (2 minutes, see `/guide spotify`).
- **Or** apply for extended quota on your app, then set `SPOTIFY_CLIENT_ID` so it works for everyone.
Redirect URI: `http://127.0.0.1:8888/callback`.

## 5. Optional
- Release webhook from CI instead of the bot: set the repo variable `ANNOUNCE_WITH_WEBHOOK=true` and the secret `DISCORD_RELEASE_WEBHOOK`. Use one or the other, or you get duplicate posts.
- Rename: search for `Vantage` / `vantage` and update `appId` in `package.json`.
