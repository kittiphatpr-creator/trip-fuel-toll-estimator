import type { RouteResult } from "./types";

/**
 * รวมผล OSRM แบบปกติ (เส้นเร็วที่สุด + ทางเลือก) กับแบบเลี่ยงทางด่วน (exclude=toll)
 * - เส้นแรกของแบบปกติ = "เร็วที่สุด"
 * - ถ้าเส้นเลี่ยงทางด่วนแทบเหมือนเส้นที่มีอยู่แล้ว (ระยะต่างกันไม่ถึง 1%) ไม่เพิ่มซ้ำ แค่ติดป้ายว่าเลี่ยงทางด่วน
 */
export function mergeRoutes(normal: RouteResult[], noToll: RouteResult[] = []): RouteResult[] {
  const out: RouteResult[] = normal.map((r, i) => ({ ...r, label: i === 0 ? "เร็วที่สุด" : `ทางเลือก ${i}` }));
  const nt = noToll[0];
  if (!nt) return out;
  const same = out.find((r) => Math.abs(r.distanceM - nt.distanceM) / nt.distanceM < 0.01);
  if (same) {
    same.avoidsTolls = true;
    same.label = same === out[0] ? "เร็วที่สุด ไม่ขึ้นทางด่วน" : "เลี่ยงทางด่วน";
  } else {
    out.push({ ...nt, label: "เลี่ยงทางด่วน", avoidsTolls: true });
  }
  return out;
}

export interface RouteCost {
  durationS: number;
  total: number; // ค่าใช้จ่ายทั้งทริป (บาท)
  tollCost: number;
}

const bahtText = (n: number) => {
  const d = Number.isInteger(n) ? 0 : 2;
  return n.toLocaleString("th-TH", { minimumFractionDigits: d, maximumFractionDigits: d });
};

/**
 * ประโยคสรุปเปรียบเทียบเส้นทางขึ้นทางด่วน (a) กับเลี่ยงทางด่วน (b)
 * เช่น "ขึ้นทางด่วนเร็วกว่า 30 นาที แต่จ่ายเพิ่ม 15.30 บาท"
 */
export function compareSummary(a: RouteCost, b: RouteCost, perTrip = false): string | null {
  const mins = Math.round((b.durationS - a.durationS) / 60);
  const diff = Math.round((a.total - b.total) * 100) / 100;
  const trip = perTrip ? "ต่อเที่ยว" : "";
  if (a.tollCost === 0) return null; // เส้นที่เร็วที่สุดไม่มีค่าทางด่วนอยู่แล้ว ไม่มีอะไรให้เทียบ
  if (mins <= 0 && diff >= 0) return `เลี่ยงทางด่วนไม่ช้ากว่า และประหยัด ${bahtText(diff)} บาท`;
  if (mins > 0 && diff > 0) return `ขึ้นทางด่วนเร็วกว่า ${mins} นาที${trip} แต่จ่ายเพิ่ม ${bahtText(diff)} บาท`;
  if (mins > 0 && diff <= 0) return `ขึ้นทางด่วนเร็วกว่า ${mins} นาที${trip} และไม่ได้แพงกว่า เพราะเส้นเลี่ยงอ้อมไกล`;
  return `เลี่ยงทางด่วนเร็วกว่า ${-mins} นาที${trip}`;
}
