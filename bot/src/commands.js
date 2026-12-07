const {
  SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder,
  TextInputBuilder, TextInputStyle, PermissionFlagsBits, ChannelType, MessageFlags
} = require('discord.js');
const env = require('./env');
const github = require('./github');

const BRAND = 0x7c5cff;
const LIVE = 0xff3b5c;
const EPH = { flags: MessageFlags.Ephemeral };
const repoUrl = () => `https://github.com/${env.GITHUB_REPO}`;

const { ROLES } = require('./layout');
const { setupServer } = require('./serverSetup');
const SELF_ROLES = ROLES.filter(r => r.selfAssign).map(r => r.name);

const GUIDES = {
  obs: ['OBS Studio', 'In OBS go to **Tools → WebSocket Server Settings**, turn the server on and copy the password.\nIn Vantage press **F1 → Integrations → OBS**, turn it on and paste the password.\nTurn on **Replay Buffer** (Settings → Output) so the clip key (F6) works.'],
  meld: ['Meld Studio', 'Turn on the Meld remote API in Meld settings (default port 13376), then go to **F1 → Integrations → Meld Studio** and enable it. Scenes, go-live, record and clips route to Meld when OBS is not connected.'],
  tiktok: ['TikTok LIVE Studio', 'TikTok LIVE Studio has no public API, so Vantage uses a **hotkey bridge**. Set hotkeys inside LIVE Studio, then under **F1 → Integrations → Hotkey bridge** choose the TikTok preset and type the same keys (e.g. `^%{F8}` for Ctrl+Alt+F8).\nAdd the Vantage browser-source overlays in LIVE Studio as Link sources.'],
  spotify: ['Spotify', 'Go to developer.spotify.com, create an app and add the redirect URI `http://127.0.0.1:8888/callback`. Paste the Client ID in **F1 → Integrations → Spotify** and click Connect. Now-playing shows in game, on the overlay and in `Documents/Vantage Client/obs/nowplaying.txt`.'],
  discord: ['Discord', 'Rich Presence works when the Discord desktop app is open. For go-live and clip posts, a server admin runs **/setup**, which creates the channels and webhooks. Paste those webhook URLs into **F1 → Discord**.'],
  perf: ['Performance', 'Vantage picks a profile on first launch:\n• **Max FPS** for desktops (uncapped, no vsync)\n• **Laptop** (vsync on, forces the dedicated GPU, cooler and steadier)\n• **Low-end** (D3D9 backend, lighter raster)\nChange it under **F1 → Performance**, then restart. Plug laptops in and set Windows to *Best performance*.']
};

const commands = [
  {
    data: new SlashCommandBuilder().setName('download').setDescription('Get the latest Vantage Client'),
    async run(i) {
      await i.deferReply();
      try {
        const r = await github.latest();
        const a = github.installerFor(r);
        const row = new ActionRowBuilder();
        if (a.windows) row.addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Windows').setURL(a.windows.browser_download_url));
        if (a.mac) row.addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('macOS').setURL(a.mac.browser_download_url));
        if (a.linux) row.addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Linux').setURL(a.linux.browser_download_url));
        row.addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('All releases').setURL(r.html_url));
        await i.editReply({
          embeds: [new EmbedBuilder().setColor(BRAND).setTitle(`Vantage Client ${r.tag_name}`).setURL(r.html_url)
            .setDescription('Streamer-first Kirka.io client: OBS, Meld, TikTok LIVE Studio, Spotify, Discord, overlays and max-FPS tuning. Updates install automatically after the first download.')
            .setTimestamp(new Date(r.published_at))],
          components: [row]
        });
      } catch (e) { await i.editReply(`Couldn't reach GitHub (${e.message}). Releases: ${repoUrl()}/releases`); }
    }
  },
  {
    data: new SlashCommandBuilder().setName('changelog').setDescription('Show release notes')
      .addStringOption(o => o.setName('version').setDescription('e.g. 0.2.0 (default: latest)')),
    async run(i) {
      await i.deferReply();
      const v = i.options.getString('version');
      try {
        const r = v ? await github.byTag(v) : await github.latest();
        await i.editReply({ embeds: [new EmbedBuilder().setColor(BRAND).setTitle(`What's new in ${r.tag_name}`).setURL(r.html_url).setDescription((r.body || 'No notes.').slice(0, 4000))] });
      } catch { await i.editReply(`Release ${v || 'latest'} not found.`); }
    }
  },
  {
    data: new SlashCommandBuilder().setName('guide').setDescription('Setup help')
      .addStringOption(o => o.setName('topic').setDescription('What to set up').setRequired(true)
        .addChoices(...Object.entries(GUIDES).map(([k, [name]]) => ({ name, value: k })))),
    async run(i) {
      const [title, body] = GUIDES[i.options.getString('topic')];
      await i.reply({ embeds: [new EmbedBuilder().setColor(BRAND).setTitle(`Setup: ${title}`).setDescription(body).setFooter({ text: 'Press F1 in game to open the Vantage menu' })] });
    }
  },
  {
    data: new SlashCommandBuilder().setName('live').setDescription('Announce that you are live')
      .addStringOption(o => o.setName('url').setDescription('Your stream link').setRequired(true))
      .addStringOption(o => o.setName('title').setDescription('Stream title')),
    async run(i) {
      const url = i.options.getString('url');
      if (!/^https:\/\/(www\.)?(twitch\.tv|youtube\.com|youtu\.be|kick\.com|tiktok\.com)\//i.test(url)) return i.reply({ content: 'Use a Twitch, YouTube, Kick or TikTok link.', ...EPH });
      const channel = i.guild.channels.cache.find(c => c.name === 'go-live') || i.channel;
      const ping = i.guild.roles.cache.find(r => r.name === 'Go-live Pings');
      await channel.send({
        content: `🔴 ${i.user} is live! ${ping ? `<@&${ping.id}>` : ''}`,
        allowedMentions: { users: [i.user.id], roles: ping ? [ping.id] : [] },
        embeds: [new EmbedBuilder().setColor(LIVE).setTitle(i.options.getString('title') || 'Live on Kirka.io').setURL(url).setAuthor({ name: i.user.displayName, iconURL: i.user.displayAvatarURL() }).setTimestamp()],
        components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Watch').setURL(url))]
      });
      await i.reply({ content: `Announced in ${channel}.`, ...EPH });
    }
  },
  {
    data: new SlashCommandBuilder().setName('suggest').setDescription('Suggest a feature')
      .addStringOption(o => o.setName('idea').setDescription('Your idea').setRequired(true).setMaxLength(1000)),
    async run(i) {
      const ch = i.guild.channels.cache.get(env.SUGGESTIONS_CHANNEL_ID) || i.guild.channels.cache.find(c => c.name === 'suggestions');
      if (!ch) return i.reply({ content: 'No suggestions channel. Ask an admin to run /setup.', ...EPH });
      const msg = await ch.send({ embeds: [new EmbedBuilder().setColor(BRAND).setAuthor({ name: i.user.displayName, iconURL: i.user.displayAvatarURL() }).setTitle('💡 Suggestion').setDescription(i.options.getString('idea')).setTimestamp()] });
      await msg.react('👍'); await msg.react('👎');
      await msg.startThread({ name: 'Discussion' }).catch(() => {});
      await i.reply({ content: `Posted: ${msg.url}`, ...EPH });
    }
  },
  {
    data: new SlashCommandBuilder().setName('bug').setDescription('Report a bug'),
    async run(i) {
      const modal = new ModalBuilder().setCustomId('bug').setTitle('Bug report').addComponents(
        ...[
          new TextInputBuilder().setCustomId('title').setLabel('What happened?').setStyle(TextInputStyle.Short).setMaxLength(100).setRequired(true),
          new TextInputBuilder().setCustomId('steps').setLabel('Steps to reproduce').setStyle(TextInputStyle.Paragraph).setRequired(true),
          new TextInputBuilder().setCustomId('env').setLabel('Vantage version, OS, GPU').setStyle(TextInputStyle.Short).setPlaceholder('v0.1.0 · Windows 11 · RTX 3060').setRequired(false)
        ].map(t => new ActionRowBuilder().addComponents(t)));
      await i.showModal(modal);
    }
  },
  {
    data: new SlashCommandBuilder().setName('themes').setDescription('Browse community CSS themes (Kirka Community Hub)'),
    async run(i) { await i.reply(await themePage(0)); }
  },
  {
    data: new SlashCommandBuilder().setName('status').setDescription('Bot and client status'),
    async run(i) {
      let v = 'unknown';
      try { v = (await github.latest()).tag_name; } catch {}
      await i.reply({ embeds: [new EmbedBuilder().setColor(BRAND).setTitle('Vantage status').addFields(
        { name: 'Latest client', value: v, inline: true }, { name: 'Bot ping', value: `${i.client.ws.ping} ms`, inline: true },
        { name: 'Uptime', value: `<t:${Math.floor((Date.now() - i.client.uptime) / 1000)}:R>`, inline: true })] });
    }
  },
  {
    data: new SlashCommandBuilder().setName('panel').setDescription('Post the download + roles panel here')
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
    async run(i) {
      await i.channel.send({
        embeds: [new EmbedBuilder().setColor(BRAND).setTitle('Vantage Client').setDescription('The streamer-first Kirka.io client.\n\n🎥 OBS · Meld · TikTok LIVE Studio · Streamer.bot\n🎵 Spotify now-playing\n💬 Discord RPC + auto go-live posts\n⚡ Max-FPS profiles for desktops **and** laptops\n\nPick your roles below.')],
        components: [
          new ActionRowBuilder().addComponents(
            new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Download').setURL(`${repoUrl()}/releases/latest`),
            new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('GitHub').setURL(repoUrl())),
          new ActionRowBuilder().addComponents(
            ...SELF_ROLES.map(n => new ButtonBuilder().setCustomId('role:' + n).setLabel(n).setStyle(ButtonStyle.Secondary)))
        ]
      });
      await i.reply({ content: 'Panel posted.', ...EPH });
    }
  },
  {
    data: new SlashCommandBuilder().setName('setup').setDescription('Create Vantage channels, roles and webhooks')
      .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
    async run(i) {
      await i.deferReply(EPH);
      const out = await setupServer(i.guild, () => {});
      const hooks = Object.entries(out.webhooks).map(([k, u]) => `**${k} webhook**: ||${u}||`);
      await i.editReply({ content: [
        '✅ Server is set up: channels, roles, webhooks, posts' + (out.invite ? `, invite ${out.invite}` : '') + '.',
        ...hooks,
        'Paste Go-live / Clips / Stats into **Vantage → F1 → Discord**. Keep webhook URLs private.',
        ...out.warnings.map(w => '⚠️ ' + w)
      ].join('\n').slice(0, 2000) });
    }
  }
];

// ---------- Kirka Community Hub theme browser ----------
let hubCache = null;
async function themePage(page) {
  if (!hubCache || Date.now() - hubCache.t > 600000) {
    const r = await fetch('https://raw.githubusercontent.com/imnotkoolkid/KCH/refs/heads/main/data/css.json');
    hubCache = { t: Date.now(), items: (await r.json()).filter(x => x.downloadUrl) };
  }
  const items = hubCache.items;
  page = (page + items.length) % items.length;
  const it = items[page];
  const embed = new EmbedBuilder().setColor(BRAND).setTitle(it.title).setDescription(it.description || 'No description')
    .addFields({ name: 'By', value: it.owner || 'Unknown', inline: true }, { name: 'Tags', value: (it.tags || []).join(', ') || '—', inline: true })
    .setFooter({ text: `Theme ${page + 1}/${items.length} · Kirka Community Hub · apply in game: F1 → Community` });
  if (it.homeImage) embed.setImage(it.homeImage);
  return {
    embeds: [embed],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`hub:${page - 1}`).setLabel('◀').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(`hub:${page + 1}`).setLabel('▶').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('CSS file').setURL(it.downloadUrl))]
  };
}

// ---------- Component + modal handlers ----------
async function onComponent(i) {
  if (i.isButton() && i.customId.startsWith('role:')) {
    const name = i.customId.slice(5);
    if (!SELF_ROLES.includes(name)) return i.reply({ content: 'That role is not self-assignable.', ...EPH });
    const role = i.guild.roles.cache.find(r => r.name === name);
    if (!role) return i.reply({ content: 'That role no longer exists.', ...EPH });
    const has = i.member.roles.cache.has(role.id);
    await (has ? i.member.roles.remove(role) : i.member.roles.add(role));
    return i.reply({ content: `${has ? 'Removed' : 'Added'} **${name}**.`, ...EPH });
  }
  if (i.isButton() && i.customId.startsWith('hub:')) return i.update(await themePage(Number(i.customId.slice(4))));
  if (i.isModalSubmit() && i.customId === 'bug') {
    const ch = i.guild.channels.cache.get(env.SUPPORT_CHANNEL_ID) || i.guild.channels.cache.find(c => c.name === 'support');
    const f = k => i.fields.getTextInputValue(k);
    const msg = await ch.send({ embeds: [new EmbedBuilder().setColor(LIVE).setTitle('🐞 ' + f('title')).setAuthor({ name: i.user.displayName, iconURL: i.user.displayAvatarURL() })
      .addFields({ name: 'Steps', value: f('steps').slice(0, 1000) }, { name: 'Environment', value: f('env') || '—' }).setTimestamp()] });
    await msg.startThread({ name: f('title').slice(0, 90) }).catch(() => {});
    return i.reply({ content: `Thanks! Tracking it here: ${msg.url}`, ...EPH });
  }
}

module.exports = { commands, onComponent };
