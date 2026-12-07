// npm run setup-server: sets up the whole community server from the command line.
// Writes channel IDs into bot/.env and secrets (webhook URLs) into bot/data/server.json (git-ignored).
const fs = require('fs');
const path = require('path');
const { Client, Events, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const env = require('./env');
const github = require('./github');
const { setupServer, loadState, saveState } = require('./serverSetup');
const { BRAND } = require('./layout');

if (!env.DISCORD_TOKEN || !env.GUILD_ID) { console.error('Set DISCORD_TOKEN and GUILD_ID in bot/.env first.'); process.exit(1); }

function setEnv(values) {
  const file = path.join(__dirname, '..', '.env');
  let text = fs.readFileSync(file, 'utf8');
  for (const [k, v] of Object.entries(values)) {
    const re = new RegExp(`^${k}=.*$`, 'm');
    text = re.test(text) ? text.replace(re, `${k}=${v}`) : text + `\n${k}=${v}`;
  }
  fs.writeFileSync(file, text);
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
client.once(Events.ClientReady, async () => {
  try {
    const guild = await client.guilds.fetch(env.GUILD_ID);
    console.log(`Setting up "${guild.name}"`);
    const out = await setupServer(guild);

    // Announce the current release once; later releases are posted by the GitHub release workflow.
    const state = loadState();
    try {
      const r = await github.latest();
      if (state.announced !== r.tag_name) {
        const ping = out.roles['Update Pings'];
        await out.channels.releases.send({
          content: `<@&${ping.id}>`, allowedMentions: { roles: [ping.id] },
          embeds: [new EmbedBuilder().setColor(BRAND).setTitle(`🚀 Vantage Client ${r.tag_name} is out`).setURL(r.html_url)
            .setDescription('The first public release. Windows, macOS and Linux builds are ready, and future updates install themselves.').setTimestamp(new Date(r.published_at))],
          components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Download').setURL(r.html_url))]
        });
        state.announced = r.tag_name; saveState(state);
        console.log(`announced ${r.tag_name}`);
      }
    } catch (e) { console.warn('release announcement skipped:', e.message); }

    setEnv({
      WELCOME_CHANNEL_ID: out.channels.welcome.id,
      SUGGESTIONS_CHANNEL_ID: out.channels.suggestions.id,
      SUPPORT_CHANNEL_ID: out.channels.support.id
    });
    console.log('\nDone.');
    console.log('Channels:', Object.keys(out.channels).length, '| Roles:', Object.keys(out.roles).length, '| Webhooks:', Object.keys(out.webhooks).join(', '));
    if (out.invite) console.log('Invite:', out.invite);
    console.log('Webhook URLs saved to bot/data/server.json (keep them private).');
    if (out.warnings.length) console.log('\nWarnings:\n- ' + out.warnings.join('\n- '));
  } catch (e) { console.error('Setup failed:', e); process.exitCode = 1; }
  client.destroy();
});
client.login(env.DISCORD_TOKEN);
