// The Vantage community server, described once. /setup and `npm run setup-server` both apply it,
// and both are safe to run again: existing channels, roles, webhooks and posts are reused or updated.
const BRAND = 0x7c5cff;
const LIVE = 0xff3b5c;

const ROLES = [
  { name: 'Vantage Team', color: 0xffffff, hoist: true, staff: true },
  { name: 'Vantage Streamer', color: LIVE, hoist: true, selfAssign: true },
  { name: 'Beta Tester', color: 0x22d3a6, selfAssign: true },
  { name: 'Update Pings', color: BRAND, selfAssign: true },
  { name: 'Go-live Pings', color: 0xffb547, selfAssign: true }
];

// type: text (default) | voice. readOnly: only staff and the bot can post.
const CATEGORIES = [
  { name: '📌 START HERE', channels: [
    { name: 'welcome', topic: 'Start here: download Vantage and read the basics', readOnly: true },
    { name: 'rules', topic: 'Server rules', readOnly: true },
    { name: 'announcements', topic: 'Official Vantage news', readOnly: true },
    { name: 'releases', topic: 'New versions, posted automatically', readOnly: true, webhook: 'Releases' },
    { name: 'get-roles', topic: 'Pick your roles', readOnly: true }
  ] },
  { name: '🎥 VANTAGE', channels: [
    { name: 'go-live', topic: 'Vantage streamers going live (posted by the client)', webhook: 'Go-live' },
    { name: 'clips', topic: 'Clips saved with the clip hotkey', webhook: 'Clips' },
    { name: 'session-stats', topic: 'Stream recaps', webhook: 'Stats' },
    { name: 'themes-and-crosshairs', topic: 'Share CSS themes, crosshairs and swapper packs' }
  ] },
  { name: '💬 COMMUNITY', channels: [
    { name: 'general', topic: 'Talk about anything' },
    { name: 'media', topic: 'Screenshots, edits and highlights' },
    { name: 'looking-to-play', topic: 'Find people to queue with' }
  ] },
  { name: '🛠 SUPPORT', channels: [
    { name: 'support', topic: 'Ask for help, or use /bug to file a report' },
    { name: 'suggestions', topic: 'Use /suggest. Vote with reactions' }
  ] },
  { name: '🔊 VOICE', channels: [
    { name: 'Lounge', type: 'voice' },
    { name: 'Streaming', type: 'voice' }
  ] }
];

// Old layout, from the first version of /setup. Moved into the new categories.
const LEGACY_CATEGORIES = ['VANTAGE CLIENT', 'Text Channels', 'Voice Channels'];

const EMOJIS = [
  { name: 'vantage', file: 'logo.png' },
  { name: 'vlive', file: 'live.png' }
];

const RULES = [
  'Be respectful. No harassment, hate speech or slurs.',
  'No cheats, exploits or gameplay automation. Vantage is a clean client and so is this server.',
  'No NSFW, gore or shock content.',
  'No spam or unsolicited ads. Self-promo goes in #go-live and #clips only.',
  'Keep webhook URLs private, and never share your Discord or OBS passwords.',
  'Use #support or /bug for problems, and #suggestions or /suggest for ideas.',
  'Follow Discord\'s Terms of Service and Community Guidelines.'
];

module.exports = { BRAND, LIVE, ROLES, CATEGORIES, LEGACY_CATEGORIES, EMOJIS, RULES };
