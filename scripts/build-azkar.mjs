import { writeFileSync } from "node:fs";

const URL = "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/adhkar.json";
// كل نوع بنبحث له عن أول قسم اسمه فيه هالكلمة
const WANTED = { morning: "الصباح", sleep: "النوم", "after-prayer": "بعد السلام" };

const data = await (await fetch(URL)).json();
const out = {};

for (const [kind, word] of Object.entries(WANTED)) {
  const cat = data.find((c) => String(c.category ?? "").includes(word));
  if (!cat) throw new Error(`ما لقيت قسم لـ ${kind}`);
  out[kind] = cat.array.map((z) => ({ text: z.text, count: z.count }));
  console.log(kind, "=>", cat.category, `(${out[kind].length} ذكر)`);
}

const file =
  `export const AZKAR: Record<string, { text: string; count?: number | string }[]> = ` +
  JSON.stringify(out, null, 1) + ";\n";

writeFileSync("src/telegram/azkar-data.ts", file);
console.log("تم إنشاء src/telegram/azkar-data.ts");