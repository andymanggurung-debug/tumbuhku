import { Bot } from 'grammy';

const token = process.env.BOT_TOKEN;
const miniAppUrl = process.env.MINI_APP_URL;

if (!token || !miniAppUrl) {
  console.error('Error: BOT_TOKEN and MINI_APP_URL are required.');
  process.exit(1);
}

const urlWithSlash = miniAppUrl.endsWith('/') ? miniAppUrl : `${miniAppUrl}/`;
const bot = new Bot(token);

await bot.api.setChatMenuButton({
  menu_button: {
    type: 'web_app',
    text: 'Buka TumbuhKu',
    web_app: { url: urlWithSlash },
  },
});

console.log(`Chat menu button set to: ${urlWithSlash}`);
