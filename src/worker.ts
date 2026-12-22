import type { Update } from "grammy/types";
import { bot } from "./telegram/telegram.bot.js";

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "POST") return new Response("ok");

    // نتأكد إنو الطلب جاي من تلغرام فعلاً (نفس كلمة السر اللي حطيتيها بـ setWebhook)
    const secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
    if (secret !== process.env.WEBHOOK_SECRET) {
      return new Response("forbidden", { status: 403 });
    }

    const update = (await request.json()) as Update;

    try {
      if (!bot.isInited()) await bot.init();
      // بنستنى البوت يخلص كل شغله (رد + تعديل الرسالة) قبل ما نرد على تلغرام
      await bot.handleUpdate(update);
    } catch (error) {
      console.error("[telegram] update error:", error);
    }

    return new Response("ok");
  },
};