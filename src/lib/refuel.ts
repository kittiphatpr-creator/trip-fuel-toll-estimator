import type { LatLng } from "./geo";
import { cumulative } from "./navigation";

/** เผื่อน้ำมันก้นถังไว้ 15% (ไฟเตือนน้ำมันใกล้หมดของรถส่วนใหญ่ติดราว 10–15%) */
export const RESERVE = 0.15;

export interface RefuelPlan {
  /** ระยะที่วิ่งได้จากน้ำมันที่มีตอนนี้จนถึงระดับเผื่อ (กม.) */
  rangeKm: number;
  /** ตำแหน่ง (กม. นับจากจุดเริ่ม) ที่ควรเติมน้ำมันแต่ละครั้ง */
  stopsKm: number[];
}

/**
 * วางแผนแวะเติมน้ำมัน
 * @param tripKm ระยะทั้งหมด (รวมขากลับถ้าไป–กลับ)
 * @param tankL ความจุถัง (ลิตร)
 * @param level น้ำมันตอนออกเดินทาง 0–1
 * @param kmPerL อัตราสิ้นเปลืองที่ใช้คำนวณ
 */
export function refuelPlan(tripKm: number, tankL: number, level: number, kmPerL: number): RefuelPlan | null {
  if (!(tankL > 0) || !(kmPerL > 0) || !(tripKm > 0)) return null;
  const lvl = Math.min(1, Math.max(0, level));
  const rangeKm = Math.max(0, (lvl - RESERVE) * tankL * kmPerL);
  const fullLegKm = (1 - RESERVE) * tankL * kmPerL;
  const stopsKm: number[] = [];
  let at = rangeKm;
  // เติมก่อนถึงระดับเผื่อเล็กน้อย (ปัดลง 10%) เพราะปั๊มไม่ได้อยู่ตรงจุดพอดี
  while (at < tripKm && stopsKm.length < 20) {
    stopsKm.push(Math.max(0, Math.floor(at * 0.9)));
    at = stopsKm[stopsKm.length - 1] + fullLegKm;
  }
  return { rangeKm, stopsKm };
}

/** พิกัดบนเส้นทางที่ระยะ km (ไป–กลับ: ระยะเกินเที่ยวเดียวคือขากลับ ใช้ตำแหน่งย้อนกลับ) */
export function pointAtKm(coords: LatLng[], km: number, cum = cumulative(coords)): LatLng | null {
  if (coords.length < 2) return coords[0] ?? null;
  const total = cum[cum.length - 1];
  let m = km * 1000;
  if (m > total) m = Math.max(0, 2 * total - m);
  let i = 1;
  while (i < cum.length - 1 && cum[i] < m) i++;
  const seg = cum[i] - cum[i - 1] || 1;
  const t = Math.min(1, Math.max(0, (m - cum[i - 1]) / seg));
  const [a, b] = [coords[i - 1], coords[i]];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}
