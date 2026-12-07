// Applies layout.js to a guild. Idempotent: run it as often as you like.
const fs = require('fs');
const path = require('path');
const {
  ChannelType, PermissionFlagsBits: P, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  GuildDefaultMessageNotifications, GuildVerificationLevel, GuildSystemChannelFlags
} = require('discord.js');
const env = require('./env');
const L = require('./layout');

const ASSETS = path.join(__dirname, '..', 'assets');
const STATE_FILE = path.join(__dirname, '..', 'data', 'server.json');
const loadState = () => { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { return {}; } };
const saveState = s => { fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)); };
const asset = f => { const p = path.join(ASSETS, f); return fs.existsSync(p) ? p : null; };
const repoUrl = () => `https://github.com/${env.GITHUB_REPO}`;

async function setupServer(guild, log = console.log) {
  const me = await guild.members.fetchMe();
  const state = loadState();
  const out = { roles: {}, channels: {}, webhooks: {}, warnings: [] };
  const warn = m => { out.warnings.push(m); log('! ' + m); };
  const can = p => me.permissions.has(p);

  // ---- Roles ----
  await guild.roles.fetch();
  for (const spec of L.ROLES) {
    const opts = { colors: { primaryColor: spec.color }, hoist: !!spec.hoist, mentionable: false,
      permissions: spec.staff ? [P.ManageMessages] : [] };
    let role = guild.roles.cache.find(r => r.name === spec.name);
    if (role) { if (role.editable) await role.edit(opts); }
    else role = await guild.roles.create({ name: spec.name, ...opts, reason: 'Vantage server setup' });
    out.roles[spec.name] = role;
    log(`role ${spec.name}`);
  }
  // Keep our roles directly under the bot's own role so it can hand them out.
  try {
    const top = me.roles.highest.position;
    await guild.roles.setPositions(L.ROLES.map((r, i) => ({ role: out.roles[r.name].id, position: Math.max(1, top - 1 - i) })));
  } catch (e) { log('role order unchanged (' + e.message + '); the bot role already outranks its roles when it was added first'); }
  const staff = out.roles['Vantage Team'];

  // ---- Categories and channels ----
  await guild.channels.fetch();
  const readOnly = [
    { id: guild.roles.everyone.id, deny: [P.SendMessages, P.CreatePublicThreads, P.CreatePrivateThreads] },
    { id: staff.id, allow: [P.SendMessages] },
    { id: me.id, allow: [P.SendMessages, P.EmbedLinks, P.AttachFiles] }
  ];
  const all = () => [...guild.channels.cache.values()];
  for (const [ci, cat] of L.CATEGORIES.entries()) {
    let parent = all().find(c => c.type === ChannelType.GuildCategory && c.name === cat.name);
    if (!parent) parent = await guild.channels.create({ name: cat.name, type: ChannelType.GuildCategory });
    await parent.setPosition(ci).catch(() => {});
    for (const [i, spec] of cat.channels.entries()) {
      const type = spec.type === 'voice' ? ChannelType.GuildVoice : ChannelType.GuildText;
      // Reuse a channel with the same name anywhere (case-insensitive for the default "General" voice channel).
      let ch = all().find(c => c.type === type && c.name.toLowerCase() === spec.name.toLowerCase());
      const opts = { parent: parent.id, permissionOverwrites: spec.readOnly ? readOnly : [] };
      if (type === ChannelType.GuildText) opts.topic = spec.topic;
      if (ch) await ch.edit({ ...opts, name: spec.name, lockPermissions: false });
      else ch = await guild.channels.create({ name: spec.name, type, ...opts });
      out.channels[spec.name] = ch;
      if (spec.webhook) {
        const hooks = await ch.fetchWebhooks();
        const name = `Vantage ${spec.webhook}`;
        const hook = hooks.find(h => h.name === name) || await ch.createWebhook({ name, avatar: asset('logo.png') || undefined });
        out.webhooks[spec.webhook] = hook.url;
      }
    }
    await guild.channels.setPositions(cat.channels.map((spec, i) => ({ channel: out.channels[spec.name].id, position: i })));
    log(`category ${cat.name}`);
  }
  // Tidy up what a new server starts with: the empty default voice channel and old categories.
  for (const c of all().filter(c => c.type === ChannelType.GuildVoice && c.name === 'General' && c.members.size === 0)) {
    await c.delete('Replaced by Lounge'); log('removed default General voice channel');
  }
  for (const name of L.LEGACY_CATEGORIES) {
    const old = all().find(c => c.type === ChannelType.GuildCategory && c.name === name);
    if (old && !all().some(c => c.parentId === old.id)) { await old.delete('Replaced by Vantage layout'); log(`removed empty category ${name}`); }
  }

  // ---- Owner gets the staff role ----
  try { const owner = await guild.fetchOwner(); if (!owner.roles.cache.has(staff.id)) await owner.roles.add(staff); }
  catch (e) { warn('Could not give the owner the Vantage Team role: ' + e.message); }

  // ---- Server icon, emojis, settings ----
  if (can(P.ManageGuild)) {
    const edit = {
      systemChannel: out.channels.welcome.id,
      systemChannelFlags: [GuildSystemChannelFlags.SuppressGuildReminderNotifications],
      defaultMessageNotifications: GuildDefaultMessageNotifications.OnlyMentions,
      verificationLevel: Math.max(guild.verificationLevel, GuildVerificationLevel.Low)
    };
    if (!guild.icon && asset('logo.png')) edit.icon = asset('logo.png');
    await guild.edit(edit);
    log('server settings + icon');
  } else warn('Bot lacks Manage Server: skipped the icon and server settings.');

  if (can(P.ManageGuildExpressions)) {
    await guild.emojis.fetch();
    for (const e of L.EMOJIS) {
      if (!guild.emojis.cache.some(x => x.name === e.name) && asset(e.file)) await guild.emojis.create({ attachment: asset(e.file), name: e.name });
    }
    log('emojis');
  } else warn('Bot lacks Manage Expressions: skipped custom emojis.');

  // ---- Permanent invite ----
  if (can(P.CreateInstantInvite)) {
    const invites = await guild.invites.fetch().catch(() => null);
    let inv = invites?.find(i => i.inviterId === me.id && i.maxAge === 0 && i.channelId === out.channels.welcome.id);
    if (!inv) inv = await out.channels.welcome.createInvite({ maxAge: 0, maxUses: 0, unique: true, reason: 'Vantage public invite' });
    out.invite = inv.url;
  } else warn('Bot lacks Create Invite: no permanent invite made.');

  // ---- Posts (edited in place on re-runs) ----
  const emoji = guild.emojis.cache.find(x => x.name === 'vantage');
  const logo = emoji ? `${emoji} ` : '';
  const links = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Download').setURL(`${repoUrl()}/releases/latest`),
    new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('GitHub').setURL(repoUrl()));
  const posts = {
    welcome: { channel: 'welcome', embeds: [new EmbedBuilder().setColor(L.BRAND).setTitle(`${logo}Welcome to Vantage Client`)
      .setDescription([
        'The streamer-first client for **Kirka.io**.',
        '',
        '🎥 **Stream control in game**: OBS, Meld Studio, TikTok LIVE Studio, Streamlabs, Streamer.bot',
        '🎵 **Spotify** now-playing in game and on stream',
        '💬 **Discord** Rich Presence, go-live and clip posts',
        '🖼️ **Overlays** for any streaming app',
        '⚡ **Max-FPS profiles** for desktops *and* laptops',
        '🔄 **Updates itself** from GitHub',
        '',
        `**Get started:** download below, then press **F1** in game. Pick roles in ${out.channels['get-roles']}, read ${out.channels.rules}, and ask in ${out.channels.support} if you get stuck.`,
        '',
        '**Bot commands:** `/download` `/guide` `/themes` `/changelog` `/live` `/suggest` `/bug` `/status`'
      ].join('\n')).setThumbnail(guild.iconURL() || null)], components: [links] },
    rules: { channel: 'rules', embeds: [new EmbedBuilder().setColor(L.BRAND).setTitle('📜 Rules')
      .setDescription(L.RULES.map((r, i) => `**${i + 1}.** ${r}`).join('\n\n')).setFooter({ text: 'Staff have the final say. Breaking these can get you muted or removed.' })] },
    roles: { channel: 'get-roles', embeds: [new EmbedBuilder().setColor(L.BRAND).setTitle('🎭 Pick your roles')
      .setDescription([
        '**Vantage Streamer**: you stream with Vantage (shows on the member list)',
        '**Beta Tester**: try pre-releases and report bugs',
        '**Update Pings**: get pinged when a new version is out',
        '**Go-live Pings**: get pinged when a Vantage streamer goes live',
        '', 'Click again to remove a role.'
      ].join('\n'))],
      components: [new ActionRowBuilder().addComponents(...L.ROLES.filter(r => r.selfAssign)
        .map(r => new ButtonBuilder().setCustomId('role:' + r.name).setLabel(r.name).setStyle(ButtonStyle.Secondary)))] }
  };
  state.posts = state.posts || {};
  for (const [key, p] of Object.entries(posts)) {
    const ch = out.channels[p.channel];
    const body = { embeds: p.embeds, components: p.components || [] };
    let msg = state.posts[key] && await ch.messages.fetch(state.posts[key]).catch(() => null);
    if (msg) await msg.edit(body); else msg = await ch.send(body);
    state.posts[key] = msg.id;
  }
  log('posts');

  state.guildId = guild.id;
  state.channels = Object.fromEntries(Object.entries(out.channels).map(([k, c]) => [k, c.id]));
  state.roles = Object.fromEntries(Object.entries(out.roles).map(([k, r]) => [k, r.id]));
  state.webhooks = out.webhooks;
  if (out.invite) state.invite = out.invite;
  saveState(state);
  return out;
}

module.exports = { setupServer, loadState, saveState };
