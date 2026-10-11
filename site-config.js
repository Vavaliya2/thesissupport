/* Public contact settings only. Do not put API keys or other secrets in this file. */
const tsrHostname = window.location.hostname.toLowerCase();
const tsrIsCloudflarePages =
  tsrHostname === 'thesis-support-riga-pages.pages.dev' ||
  tsrHostname.endsWith('.thesis-support-riga-pages.pages.dev');

window.TSR_CONFIG = {
  businessEmail: 'wallywest712@gmail.com',
  businessWhatsApp: '37126439993', // International format, digits only
  businessTelegram: '', // Add a public Telegram username without @ when ready
  // Keep the original widget on Netlify while using the Pages-specific widget on Cloudflare Pages.
  turnstileSiteKey: tsrIsCloudflarePages
    ? '0x4AAAAAAFT08LmwDdtt9NVU'
    : '0x4AAAAAAFSo3b-i2Y75VobS'
};
