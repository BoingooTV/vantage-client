// Registers slash commands. With GUILD_ID they appear instantly in that server;
// without it they are registered globally (can take up to an hour).
const { REST, Routes } = require('discord.js');
const env = require('./env');
const { commands } = require('./commands');

(async () => {
  const rest = new REST().setToken(env.DISCORD_TOKEN);
  const body = commands.map(c => c.data.toJSON());
  const route = env.GUILD_ID ? Routes.applicationGuildCommands(env.DISCORD_CLIENT_ID, env.GUILD_ID) : Routes.applicationCommands(env.DISCORD_CLIENT_ID);
  await rest.put(route, { body });
  console.log(`Registered ${body.length} commands ${env.GUILD_ID ? 'in guild ' + env.GUILD_ID : 'globally'}.`);
})().catch(e => { console.error(e); process.exit(1); });
