# 🌿 بوت ترتيل على تلغرام

بوت تلغرام لتطبيق **ترتيل**: رفيقك للقرآن الكريم والأذكار ومواقيت الصلاة، مع أزرار تفاعلية وبدون أي أوامر معقدة.

يعمل على **Cloudflare Workers** باستخدام **Webhook**، ويمكن تشغيله محلياً للتجربة باستخدام **Polling**.

---

## ✨ الميزات

| الخدمة | الوصف | المصدر |
|---|---|---|
| 📖 القرآن الكريم | قائمة السور الـ 114 مع تصفّح الصفحات (السابق / التالي) | [AlQuran Cloud API](https://alquran.cloud/api) |
| 🤍 الأذكار | أذكار الصباح، المساء، النوم، وبعد الصلاة | [Adhkar-json](https://github.com/rn0x/Adhkar-json) (من حصن المسلم) |
| 🕌 مواقيت الصلاة | عمّان، دمشق، بيروت، القدس | [Aladhan API](https://aladhan.com/prayer-times-api) |
| 👥 الحلقات | قريباً، بانتظار ربطها بالـ API الخاص بالتطبيق | - |

---

## 🧰 التقنيات

- [Node.js](https://nodejs.org) 18 أو أحدث
- [TypeScript](https://www.typescriptlang.org)
- [grammY](https://grammy.dev): مكتبة بوتات تلغرام
- [Cloudflare Workers](https://workers.cloudflare.com) + [Wrangler](https://developers.cloudflare.com/workers/wrangler/)

---

## 📁 هيكل المشروع

```
tarteel-telegram-bot/
├── src/
│   ├── telegram/
│   │   ├── telegram.bot.ts   # منطق البوت: القوائم والأزرار والخدمات
│   │   └── azkar-data.ts     # بيانات الأذكار (ملف مولَّد، لا يُعدَّل يدوياً)
│   ├── index.ts              # تشغيل محلي (Polling)
│   └── worker.ts             # نقطة الدخول على Cloudflare (Webhook)
├── scripts/
│   └── build-azkar.mjs       # يولّد azkar-data.ts من مصدر الأذكار
├── wrangler.jsonc            # إعدادات Cloudflare Workers
├── tsconfig.json
├── package.json
├── .env.example              # نموذج المتغيرات البيئية
└── README.md
```

---

## 🚀 التشغيل المحلي

### المتطلبات
- Node.js 18+
- توكن بوت من [@BotFather](https://t.me/BotFather)

### الخطوات

```bash
# 1. تثبيت المكتبات
npm install

# 2. إنشاء ملف البيئة
cp .env.example .env
```

على Windows PowerShell استعمل `copy .env.example .env` بدل `cp`.

افتح `.env` وضع التوكن:

```
TELEGRAM_BOT_TOKEN=ضع_التوكن_هنا
```

```bash
# 3. تشغيل البوت
npm run dev
```

يجب أن ترى `[telegram] Bot started: @اسم_البوت`، ثم جرّب `/start` من تلغرام.

> ⚠️ **تنبيه:** لا يمكن تشغيل Polling محلياً وWebhook على Cloudflare في نفس الوقت بنفس التوكن (يظهر خطأ `409 Conflict`).
> قبل التجربة المحلية احذف الـ Webhook:
> ```powershell
> Invoke-RestMethod "https://api.telegram.org/bot<TOKEN>/deleteWebhook"
> ```

---

## ☁️ النشر على Cloudflare Workers

### 1. تسجيل الدخول ورفع الكود

```bash
npx wrangler login
npx wrangler deploy
```

بعد الرفع سيظهر رابط مثل:
`https://tarteel-telegram-bot.<اسم-حسابك>.workers.dev`

### 2. إضافة الأسرار

```bash
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put WEBHOOK_SECRET
```

- `TELEGRAM_BOT_TOKEN`: توكن البوت من BotFather.
- `WEBHOOK_SECRET`: كلمة سر من اختيارك (حروف وأرقام و`_` و`-` فقط)، تتأكد بها الـ Worker أن الطلب قادم من تلغرام فعلاً.

### 3. ربط تلغرام بالـ Worker

```powershell
$token  = "ضع_التوكن"
$secret = "نفس_قيمة_WEBHOOK_SECRET"
$url    = "https://tarteel-telegram-bot.<اسم-حسابك>.workers.dev"
Invoke-RestMethod "https://api.telegram.org/bot$token/setWebhook?url=$url&secret_token=$secret"
```

يجب أن يرجع `ok : True`.

### 4. المراقبة وتتبّع الأخطاء

```bash
npx wrangler tail
```

---

## 🔄 تحديث بيانات الأذكار

الأذكار مخزّنة داخل الكود (`src/telegram/azkar-data.ts`) بدل تحميلها من الإنترنت مع كل طلب، لأنّ هذا أسرع وأكثر استقراراً على Cloudflare.

لتحديثها من المصدر:

```bash
node scripts/build-azkar.mjs
npx wrangler deploy
```

> ملاحظة: أذكار الصباح والمساء قسم واحد في المصدر، لذلك يعرض الزران نفس المحتوى.

---

## 🛠 الأوامر المتاحة

| الأمر | الوظيفة |
|---|---|
| `npm run dev` | تشغيل البوت محلياً (Polling) مع إعادة تحميل تلقائي |
| `npm run build` | فحص الأخطاء وبناء TypeScript |
| `npx wrangler deploy` | رفع البوت على Cloudflare |
| `npx wrangler tail` | عرض سجلات البوت المباشرة |

---

## 🔐 الأمان

- **لا ترفع ملف `.env` على GitHub أبداً.** هو مُضاف في `.gitignore`.
- التوكن محفوظ في Cloudflare Secrets فقط.
- الـ Worker يرفض أي طلب لا يحمل `WEBHOOK_SECRET` الصحيح.
- إذا تسرّب التوكن: أرسل `/revoke` إلى [@BotFather](https://t.me/BotFather)، ثم حدّث السر بـ `wrangler secret put` وأعد تنفيذ `setWebhook`.

---

## 🗺 خطط مستقبلية

- [ ] ربط قسم **الحلقات** بالـ API الخاص بتطبيق ترتيل
- [ ] إضافة مدن أخرى لمواقيت الصلاة (أو تحديد الموقع)
- [ ] فصل أذكار الصباح عن أذكار المساء
- [ ] تفسير الآيات وخيارات إضافية للقرآن

---

#توقف البوت بسبب التعليمة RUN فبينمسح الرابط 
#الحل 
npm run webhook:set
npm run webhook:info 

## 🙏 شكر وتقدير

- [AlQuran Cloud](https://alquran.cloud) لواجهة القرآن الكريم
- [Aladhan](https://aladhan.com) لمواقيت الصلاة
- [rn0x/Adhkar-json](https://github.com/rn0x/Adhkar-json) لبيانات الأذكار
- [grammY](https://grammy.dev) لمكتبة البوتات