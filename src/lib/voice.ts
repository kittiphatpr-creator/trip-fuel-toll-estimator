import { thaiInstruction, type RouteStep } from "./navigation";

/**
 * เสียงบอกทาง: ตัดสินใจว่าจะพูดอะไร เมื่อไหร่ (ไม่ผูกกับ Web Speech API จึงเขียน test ได้)
 *
 * พูดเป็นช่วงแบบแอปนำทางทั่วไป
 *   far  : เหลือ 600–1,200 ม.  "อีก 1 กิโลเมตร เลี้ยวขวา เข้าถนน…"
 *   near : เหลือ 120–400 ม.   "อีก 300 เมตร เลี้ยวขวา เข้าถนน…"
 *   now  : เหลือไม่เกิน 60 ม.  "เลี้ยวขวา เข้าถนน…"
 * แต่ละช่วงของแต่ละทางเลี้ยวพูดครั้งเดียว ถ้าข้ามช่วงไป (เช่น เริ่มนำทางตอนเหลือ 200 ม.) จะพูดเฉพาะช่วงปัจจุบัน
 */
export type Stage = "far" | "near" | "now";

const STAGES: { stage: Stage; max: number; min: number }[] = [
  { stage: "now", max: 60, min: -Infinity },
  { stage: "near", max: 400, min: 120 },
  { stage: "far", max: 1200, min: 600 },
];

/** ระยะแบบพูด: ปัดให้ฟังง่าย "300 เมตร", "1 กิโลเมตร", "1.5 กิโลเมตร" */
export function spokenDistance(m: number): string {
  if (m >= 950) {
    const km = Math.round(m / 500) / 2; // ปัดทีละครึ่งกิโลเมตร
    return `${km.toLocaleString("th-TH", { maximumFractionDigits: 1 })} กิโลเมตร`;
  }
  const step = m >= 200 ? 100 : 50;
  return `${Math.max(step, Math.round(m / step) * step)} เมตร`;
}

export interface Announcement {
  key: string; // ใช้กันพูดซ้ำ
  text: string;
  /** พูดทันทีแทรกเสียงที่ค้างอยู่ (ช่วง now) */
  urgent: boolean;
}

export function nextAnnouncement(stepIndex: number, step: RouteStep | undefined, distanceM: number, spoken: Set<string>): Announcement | null {
  if (!step || stepIndex < 0) return null;
  const hit = STAGES.find((s) => distanceM <= s.max && distanceM > s.min);
  if (!hit) return null;
  const key = `${stepIndex}:${hit.stage}`;
  if (spoken.has(key)) return null;
  // ถ้าพูดช่วงที่ใกล้กว่าไปแล้ว ไม่ย้อนไปพูดช่วงที่ไกลกว่า (GPS กระตุกถอยหลัง)
  const order: Stage[] = ["far", "near", "now"];
  const later = order.slice(order.indexOf(hit.stage) + 1);
  if (later.some((st) => spoken.has(`${stepIndex}:${st}`))) return null;

  const what = step.type === "arrive" ? "ถึงปลายทาง" : thaiInstruction(step);
  const text = hit.stage === "now" ? (step.type === "arrive" ? "ถึงปลายทางแล้ว" : what) : `อีก ${spokenDistance(distanceM)} ${what}`;
  return { key, text, urgent: hit.stage === "now" };
}

/** ประโยคตอนเริ่มนำทาง */
export function startAnnouncement(firstStep: RouteStep | undefined, nextStep: RouteStep | undefined, toNextM: number): string {
  const head = firstStep?.type === "depart" && firstStep.name ? `เริ่มนำทาง ไปตาม${firstStep.name}` : "เริ่มนำทาง";
  if (!nextStep || nextStep.type === "arrive") return head;
  return `${head} อีก ${spokenDistance(toNextM)} ${thaiInstruction(nextStep)}`;
}
