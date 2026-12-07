const fs = require('fs');
const path = require('path');
const { Client, GatewayIntentBits, Events, EmbedBuilder, ActivityType, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const env = require('./env');
const github = require('./github');
const { commands, onComponent } = require('./commands');

if (!env.DISCORD_TOKEN) { console.error('Missing DISCORD_TOKEN in bot/.env'); process.exit(1); }

const intents = [GatewayIntentBits.Guilds];
if (env.ENABLE_WELCOME === 'true') intents.push(GatewayIntentBits.GuildMembers);
const client = new Client({ intents });
const byName = new Map(commands.map(c => [c.data.name, c]));

const STATE_FILE = path.join(__dirname, '..', 'data', 'state.json');
const loadState = () => { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { return {}; } };
const saveState = s => { fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)); };

client.once(Events.ClientReady, c => {
  console.log(`Logged in as ${c.user.tag}`);
  c.user.setActivity('Kirka.io streams · /download', { type: ActivityType.Watching });
  watchReleases();
  setInterval(watchReleases, 10 * 60 * 1000);
});

client.on(Events.InteractionCreate, async i => {
  try {
    if (i.isChatInputCommand()) {
      const cmd = byName.get(i.commandName);
      if (cmd) await cmd.run(i);
    } else if (i.isButton() || i.isModalSubmit()) await onComponent(i);
  } catch (e) {
    console.error(e);
    const msg = { content: 'Something went wrong: ' + e.message, flags: MessageFlags.Ephemeral };
    if (i.deferred || i.replied) i.followUp(msg).catch(() => {}); else if (i.isRepliable()) i.reply(msg).catch(() => {});
  }
});

client.on(Events.GuildMemberAdd, async m => {
  const ch = m.guild.channels.cache.get(env.WELCOME_CHANNEL_ID);
  if (!ch) return;
  ch.send({ content: `Welcome ${m}! 👋`, embeds: [new EmbedBuilder().setColor(0x7c5cff).setDescription('Grab the client with **/download**, get setup help with **/guide**, and pick roles in the panel.')] }).catch(() => {});
});

// Auto-announce new GitHub releases (same idea as the client's auto-updater).
async function watchReleases() {
  if (!env.RELEASES_CHANNEL_ID || !env.GITHUB_REPO) return;
  try {
    const r = await github.latest();
    const s = loadState();
    if (s.lastTag === r.tag_name) return;
    const first = !s.lastTag;
    s.lastTag = r.tag_name; saveState(s);
    if (first) return; // don't announce the existing release when the bot first starts
    const ch = await client.channels.fetch(env.RELEASES_CHANNEL_ID);
    const ping = ch.guild.roles.cache.find(x => x.name === 'Update Pings');
    await ch.send({
      content: ping ? `<@&${ping.id}>` : undefined,
      allowedMentions: { roles: ping ? [ping.id] : [] },
      embeds: [new EmbedBuilder().setColor(0x7c5cff).setTitle(`🚀 Vantage Client ${r.tag_name} is out`).setURL(r.html_url)
        .setDescription(((r.body || '') + '\n\nRunning clients update themselves. Restart to apply.').slice(0, 4000)).setTimestamp(new Date(r.published_at))],
      components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Download').setURL(r.html_url))]
    });
  } catch (e) { console.warn('release check:', e.message); }
}

client.login(env.DISCORD_TOKEN);
