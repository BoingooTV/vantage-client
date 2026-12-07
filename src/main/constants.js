// Project-wide constants. Fill these in once for the public build so every user
// gets Discord RPC / links out of the box. See docs/SETUP.md.
module.exports = {
  APP_NAME: 'Vantage Client',
  GAME_URL: 'https://kirka.io/',
  GITHUB_OWNER: 'BoingooTV',
  GITHUB_REPO: 'vantage-client',
  // Discord Developer Portal -> your application -> "Application ID"
  DISCORD_CLIENT_ID: '1579308116435275941',
  // Permanent invite to the community server
  DISCORD_INVITE: 'https://discord.gg/YOUR_INVITE',
  // Spotify apps in development mode only allow allow-listed users, so a public
  // build lets each user paste their own Client ID (Settings -> Integrations).
  SPOTIFY_CLIENT_ID: '',
  SPOTIFY_REDIRECT: 'http://127.0.0.1:8888/callback',
  // Kirka Community Hub public data (themes, crosshairs, textures)
  KCH_DATA: 'https://raw.githubusercontent.com/imnotkoolkid/KCH/refs/heads/main/data/',
  // Rich Presence art asset keys (upload build/icon.png as "logo" and a red dot as "live")
  RPC_LARGE_IMAGE: 'logo',
  RPC_LIVE_IMAGE: 'live'
};
