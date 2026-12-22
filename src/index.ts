
import "dotenv/config";

import {
  startTelegramBot,
  stopTelegramBot,
} from "./telegram/telegram.bot.js";

startTelegramBot();

const shutdown = async () => {
  await stopTelegramBot();
  process.exit(0);
};

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
