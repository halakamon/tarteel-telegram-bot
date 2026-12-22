import { Bot, Context, InlineKeyboard } from "grammy";
import { AZKAR } from "./azkar-data.js";
const token = process.env.TELEGRAM_BOT_TOKEN;

if (!token) {
  throw new Error("TELEGRAM_BOT_TOKEN is missing.");
}

export const bot = new Bot(token || "missing-token", {
  client: { canUseWebhookReply: () => false },
});

// بيطبع كل تحديث بيوصل للبوت: نوعه والـ callback_data تبع الزر
bot.use(async (ctx, next) => {
  console.log(
    "[update]",
    ctx.update.callback_query?.data ?? ctx.update.message?.text ?? "other",
  );
  await next();
});

// دالة وحدة لجلب أي JSON من الإنترنت
async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return (await res.json()) as T;
}

// تلغرام ما بيسمح برسالة أطول من 4096 حرف، فبنقسم النص لصفحات
function paginate(items: string[], separator: string, max = 3500): string[] {
  const pages: string[] = [];
  let current = "";
  for (const item of items) {
    if (current && current.length + separator.length + item.length > max) {
      pages.push(current);
      current = "";
    }
    current += (current ? separator : "") + item;
  }
  if (current) pages.push(current);
  return pages;
}

// أزرار السابق / التالي
function pageNav(
  prefix: string,
  page: number,
  total: number,
  backData: string,
  backLabel: string,
) {
  const kb = new InlineKeyboard();
  if (page > 0) kb.text("◀️ السابق", `${prefix}:${page - 1}`);
  if (page < total - 1) kb.text("التالي ▶️", `${prefix}:${page + 1}`);
  kb.row().text(backLabel, backData);
  return kb;
}

// يغلّف كل handler: يرد على الضغطة، وإذا صار خطأ ما بيوقع البوت
const safe = (fn: (ctx: Context) => Promise<void>) => async (ctx: Context) => {
  try {
    await ctx.answerCallbackQuery();
    await fn(ctx);
  } catch (error) {
    console.error("[telegram] handler error:", error);
    await ctx
      .editMessageText("⚠️ صار خطأ، جرّب مرة ثانية.", {
        reply_markup: mainMenu(),
      })
      .catch(() => {});
  }
};

/* ---------- القوائم ---------- */

const mainMenu = () =>
  new InlineKeyboard()
    .text("📖 القرآن الكريم", "quran")
    .text("🤍 الأذكار", "azkar")
    .row()
    // .text("👥 الحلقات", "circles")
    .text("🕌 مواقيت الصلاة", "prayer")
    .row()
    .text("⚙️ المساعدة", "help");

const azkarMenu = () =>
  new InlineKeyboard()
    .text("🌅 أذكار الصباح", "azkar_morning")
    .text("🌇 أذكار المساء", "azkar_evening")
    .row()
    .text("🌙 أذكار النوم", "azkar_sleep")
    .text("🕌 أذكار بعد الصلاة", "azkar_after-prayer")
    .row()
    .text("⬅️ القائمة الرئيسية", "home");

/* ---------- الأوامر الأساسية ---------- */

bot.command("start", async (ctx) => {
  await ctx.reply(
    "أهلاً بك في ترتيل 🌿\n\nرفيقك للقرآن الكريم والأذكار .\n\nاختر الخدمة التي تريدها:",
    { reply_markup: mainMenu() },
  );
});

bot.command("help", async (ctx) => {
  await ctx.reply("اختر الخدمة المناسبة من القائمة:", {
    reply_markup: mainMenu(),
  });
});

bot.callbackQuery(
  "home",
  safe(async (ctx) => {
    await ctx.editMessageText("أهلاً بك في ترتيل 🌿\nاختر الخدمة:", {
      reply_markup: mainMenu(),
    });
  }),
);

bot.callbackQuery(
  "help",
  safe(async (ctx) => {
    await ctx.editMessageText(
      "🌿 بوت ترتيل\n\nاستخدم الأزرار للتنقل بين خدمات البوت.",
      { reply_markup: mainMenu() },
    );
  }),
);

/* ---------- القرآن الكريم ---------- */

type Surah = {
  number: number;
  name: string;
  englishName: string;
  numberOfAyahs: number;
};
type Ayah = { numberInSurah: number; text: string };

let surahsCache: Surah[] | null = null;
const surahPagesCache = new Map<number, { name: string; pages: string[] }>();

async function getSurahs(): Promise<Surah[]> {
  if (!surahsCache) {
    const res = await getJson<{ data: Surah[] }>(
      "https://api.alquran.cloud/v1/surah",
    );
    surahsCache = res.data;
  }
  return surahsCache;
}

async function getSurahPages(n: number) {
  let cached = surahPagesCache.get(n);
  if (!cached) {
    const res = await getJson<{ data: { name: string; ayahs: Ayah[] } }>(
      `https://api.alquran.cloud/v1/surah/${n}/quran-uthmani`,
    );
    const items = res.data.ayahs.map((a) => `${a.text} ﴿${a.numberInSurah}﴾`);
    cached = { name: res.data.name, pages: paginate(items, " ") };
    surahPagesCache.set(n, cached);
  }
  return cached;
}

const SURAHS_PER_PAGE = 20;

async function showSurahList(ctx: Context, page: number) {
  const surahs = await getSurahs();
  const totalPages = Math.ceil(surahs.length / SURAHS_PER_PAGE);
  const slice = surahs.slice(
    page * SURAHS_PER_PAGE,
    (page + 1) * SURAHS_PER_PAGE,
  );

  const kb = new InlineKeyboard();
  slice.forEach((s, i) => {
    kb.text(`${s.number}. ${s.name}`, `surah:${s.number}:0`);
    if (i % 2 === 1) kb.row();
  });
  kb.row();
  if (page > 0) kb.text("◀️ السابق", `quran_list:${page - 1}`);
  if (page < totalPages - 1) kb.text("التالي ▶️", `quran_list:${page + 1}`);
  kb.row().text("⬅️ القائمة الرئيسية", "home");

  await ctx.editMessageText(`📖 اختر السورة (${page + 1}/${totalPages}):`, {
    reply_markup: kb,
  });
}

bot.callbackQuery(
  "quran",
  safe((ctx) => showSurahList(ctx, 0)),
);

bot.callbackQuery(
  /^quran_list:(\d+)$/,
  safe(async (ctx) => {
    const m = ctx.match as RegExpMatchArray;
    await showSurahList(ctx, Number(m[1]));
  }),
);

bot.callbackQuery(
  /^surah:(\d+):(\d+)$/,
  safe(async (ctx) => {
    const m = ctx.match as RegExpMatchArray;
    const n = Number(m[1]);
    const page = Number(m[2]);
    const { name, pages } = await getSurahPages(n);

    const text = `${name}\n\n${pages[page]}\n\n(${page + 1}/${pages.length})`;
    await ctx.editMessageText(text, {
      reply_markup: pageNav(
        `surah:${n}`,
        page,
        pages.length,
        "quran",
        "⬅️ قائمة السور",
      ),
    });
  }),
);

/* ---------- الأذكار ---------- */

const AZKAR_URL =
  "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/adhkar.json";

const AZKAR_KEYWORDS: Record<string, string[]> = {
  morning: ["الصباح"],
  evening: ["المساء"],
  sleep: ["النوم"],
  "after-prayer": ["بعد السلام", "بعد الصلاة"],
};

function normalizeAzkar(data: any): { title: string; items: any[] }[] {
  if (Array.isArray(data)) {
    return data.map((c) => ({
      title: String(c.category ?? c.title ?? c.name ?? ""),
      items: c.array ?? c.items ?? c.content ?? [],
    }));
  }
  return Object.entries(data).map(([title, items]) => ({
    title,
    items: Array.isArray(items) ? items.flat() : [],
  }));
}

let azkarCache: { title: string; items: any[] }[] | null = null;

async function loadAzkar() {
  if (!azkarCache) {
    const raw = await getJson<unknown>(AZKAR_URL);
    azkarCache = normalizeAzkar(raw);
  }
  return azkarCache;
}
async function getAzkarPages(kind: string): Promise<string[]> {
  // المساء والصباح قسم واحد بالملف
  const list = AZKAR[kind === "evening" ? "morning" : kind] ?? [];

  const items = list.map((z) => {
    const count =
      z.count && String(z.count) !== "1" ? `\n🔁 التكرار: ${z.count}` : "";
    return `${z.text}${count}`;
  });

  return paginate(items, "\n\n〰️〰️〰️\n\n");
}

bot.callbackQuery(
  "azkar",
  safe(async (ctx) => {
    await ctx.editMessageText("🤍 اختر قسم الأذكار:", {
      reply_markup: azkarMenu(),
    });
  }),
);

bot.callbackQuery(
  /^azkar_(morning|evening|sleep|after-prayer)(?::(\d+))?$/,
  safe(async (ctx) => {
    const m = ctx.match as RegExpMatchArray;
    const kind = m[1];
    const page = Number(m[2] ?? 0);

    const pages = await getAzkarPages(kind);
    if (pages.length === 0) {
      await ctx.editMessageText("ما لقيت أذكار لهالقسم حالياً.", {
        reply_markup: azkarMenu(),
      });
      console.log("[azkar]", kind, "pages:", pages.length);
      return;
    }
    await ctx.editMessageText(
      `${pages[page]}\n\n(${page + 1}/${pages.length})`,
      {
        reply_markup: pageNav(
          `azkar_${kind}`,
          page,
          pages.length,
          "azkar",
          "⬅️ الأذكار",
        ),
      },
    );
  }),
);

/* ---------- مواقيت الصلاة ---------- */

const CITIES: { label: string; city: string; country: string }[] = [
  { label: "عمّان", city: "Amman", country: "Jordan" },
  { label: "دمشق", city: "Damascus", country: "Syria" },
  { label: "بيروت", city: "Beirut", country: "Lebanon" },
  { label: "القدس", city: "Jerusalem", country: "Palestine" },
];

const PRAYER_NAMES: [string, string][] = [
  ["Fajr", "🌌 الفجر"],
  ["Sunrise", "🌅 الشروق"],
  ["Dhuhr", "☀️ الظهر"],
  ["Asr", "🌤 العصر"],
  ["Maghrib", "🌇 المغرب"],
  ["Isha", "🌙 العشاء"],
];

bot.callbackQuery(
  "prayer",
  safe(async (ctx) => {
    const kb = new InlineKeyboard();
    CITIES.forEach((c, i) => {
      kb.text(c.label, `prayer_city:${c.city}:${c.country}`);
      if (i % 2 === 1) kb.row();
    });
    kb.row().text("⬅️ القائمة الرئيسية", "home");
    await ctx.editMessageText("🕌 اختر مدينتك:", { reply_markup: kb });
  }),
);

bot.callbackQuery(
  /^prayer_city:([^:]+):([^:]+)$/,
  safe(async (ctx) => {
    const m = ctx.match as RegExpMatchArray;
    const [city, country] = [m[1], m[2]];
    const label = CITIES.find((c) => c.city === city)?.label ?? city;

    const res = await getJson<{ data: { timings: Record<string, string> } }>(
      `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}&method=4`,
    );
    const t = res.data.timings;

    const lines = PRAYER_NAMES.map(
      ([key, name]) => `${name}: ${t[key].split(" ")[0]}`,
    );
    const kb = new InlineKeyboard()
      .text("⬅️ المدن", "prayer")
      .row()
      .text("🏠 القائمة الرئيسية", "home");

    await ctx.editMessageText(
      `🕌 مواقيت الصلاة - ${label}\n\n${lines.join("\n")}`,
      { reply_markup: kb },
    );
  }),
);

/* ---------- الحلقات (لسا قريباً) ---------- */

// bot.callbackQuery("circles", async (ctx) => {
//   await ctx.answerCallbackQuery("الحلقات - قريباً");
// });

/* ---------- تشغيل وإيقاف ---------- */

bot.catch((err) => {
  console.error("[telegram] Bot error:", err);
});

export function startTelegramBot(): void {
  if (!token) {
    throw new Error("[telegram] TELEGRAM_BOT_TOKEN is missing.");
  }
  bot
    .start({
      onStart: (botInfo) => {
        console.log(`[telegram] Bot started: @${botInfo.username}`);
      },
    })
    .catch((error) => {
      console.error("[telegram] Failed to start bot:", error);
    });
}

export async function stopTelegramBot(): Promise<void> {
  await bot.stop();
}
