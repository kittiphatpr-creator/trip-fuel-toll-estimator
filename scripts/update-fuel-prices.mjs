#!/usr/bin/env node
/**
 * อัปเดต public/fuel-prices.json จาก API ราคาน้ำมันของบางจาก (ราคา กทม. ไม่รวมภาษีบำรุงท้องถิ่น)
 * รันโดย GitHub Action ทุกเช้า (.github/workflows/update-fuel-prices.yml) หรือรันเอง: node scripts/update-fuel-prices.mjs
 *
 * ปลอดภัยไว้ก่อน: ถ้าดึงไม่ได้ หาน้ำมันบางชนิดไม่เจอ หรือราคาผิดปกติ จะไม่เขียนทับไฟล์เดิม และจบด้วย exit code 1
 */
import { readFile, writeFile } from "node:fs/promises";

export const SOURCE_URL = "https://oil-price.bangchak.co.th/ApiOilPrice2/th";
const OUT = new URL("../public/fuel-prices.json", import.meta.url);

/** ชื่อน้ำมันของบางจาก → ชนิดเชื้อเพลิงในแอป (ใช้คำขึ้นต้น เพราะชื่อแบรนด์ต่อท้ายเปลี่ยนบ่อย เช่น "S EVO") */
const MAP = [
  ["G95", /^แก๊สโซฮอล์\s*95/],
  ["G91", /^แก๊สโซฮอล์\s*91/],
  ["E20", /^แก๊สโซฮอล์\s*E20/],
  ["DIESEL", /^ไฮดีเซล\s*S/],
  ["B20", /^ดีเซล\s*B20/],
];

/** "10/12/2569" (พ.ศ.) → "2026-12-10" */
export function thaiDateToIso(s) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(s).trim());
  if (!m) return null;
  const year = Number(m[3]) - 543;
  return `${year}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}

/** แปลงผลจาก API เป็นราคาที่แอปใช้ คืน null ถ้าข้อมูลไม่ครบหรือผิดปกติ */
export function parseBangchak(json) {
  const row = Array.isArray(json) ? json[0] : null;
  if (!row || typeof row.OilList !== "string") return null;
  let list;
  try {
    list = JSON.parse(row.OilList);
  } catch {
    return null;
  }
  const prices = {};
  for (const [key, re] of MAP) {
    const item = list.find((o) => re.test(String(o.OilName)));
    const price = Number(item?.PriceToday);
    if (!item || !Number.isFinite(price) || price < 10 || price > 100) return null;
    prices[key] = price;
  }
  const date = thaiDateToIso(row.OilDateNow);
  if (!date) return null;
  return { date, prices, effectiveNote: row.OilRemark2 ?? "" };
}

async function main() {
  const res = await fetch(SOURCE_URL, { headers: { "User-Agent": "trip-fuel-toll-estimator (github action)" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const parsed = parseBangchak(await res.json());
  if (!parsed) throw new Error("ข้อมูลจาก API ไม่ครบหรือผิดปกติ ไม่เขียนทับไฟล์เดิม");

  const current = JSON.parse(await readFile(OUT, "utf8"));
  const next = {
    updatedAt: parsed.date,
    source: `บางจาก (oil-price.bangchak.co.th) ราคา กทม. ไม่รวมภาษีบำรุงท้องถิ่น ${parsed.effectiveNote}`.trim(),
    unit: "THB/L",
    // ค่าไฟ EV ไม่ได้มาจาก API คงค่าเดิมไว้
    prices: { ...parsed.prices, EV: current.prices?.EV ?? 7.5 },
  };
  const changed = JSON.stringify(current.prices) !== JSON.stringify(next.prices) || current.updatedAt !== next.updatedAt;
  await writeFile(OUT, JSON.stringify(next, null, 2) + "\n");
  console.log(changed ? "อัปเดตราคาแล้ว:" : "ราคาเท่าเดิม:", next.updatedAt, next.prices);
}

// รันเมื่อเรียกไฟล์นี้ตรง ๆ (ไม่รันตอน test import)
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("update-fuel-prices.mjs")) {
  main().catch((e) => {
    console.error("อัปเดตราคาน้ำมันไม่สำเร็จ:", e.message);
    process.exit(1);
  });
}
