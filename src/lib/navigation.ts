import { haversine, pointToSegmentDistance, type LatLng } from "./geo";

/** ขั้นตอนการขับจาก OSRM (steps=true) */
export interface RouteStep {
  type: string; // turn, depart, arrive, roundabout, merge, fork, on ramp, off ramp, continue, new name, end of road, rotary
  modifier?: string; // left, right, slight left, sharp right, straight, uturn
  name: string; // ชื่อถนนหลังเลี้ยว
  ref?: string; // รหัสถนน เช่น "7" (คั่นด้วย ; ถ้าหลายสาย)
  exit?: number; // ทางออกวงเวียน
  location: LatLng; // จุดที่ต้องเลี้ยว
  distanceM: number; // ระยะของช่วงนี้ (หลังเลี้ยว)
}

/** ระยะสะสมจากจุดเริ่มถึงแต่ละจุดยอดของเส้นทาง (เมตร) */
export function cumulative(coords: LatLng[]): number[] {
  const out = [0];
  for (let i = 1; i < coords.length; i++) out.push(out[i - 1] + haversine(coords[i - 1], coords[i]));
  return out;
}

export interface RouteProgress {
  /** ระยะที่วิ่งมาแล้วตามเส้นทาง (เมตร) */
  alongM: number;
  /** ระยะห่างจากเส้นทาง (เมตร) ใช้ตัดสินว่าออกนอกเส้นทางหรือไม่ */
  offsetM: number;
  segment: number;
}

/**
 * หาตำแหน่งของรถบนเส้นทาง: segment ที่ใกล้ที่สุด แล้วฉายจุดลงบน segment นั้น
 * ถ้ารู้ตำแหน่งเดิม (hint) จะค้นเฉพาะช่วงใกล้ ๆ เพื่อไม่ให้กระโดดไปถนนขาที่ขนานกัน
 */
export function locateOnRoute(pos: LatLng, coords: LatLng[], cum: number[], hint?: number): RouteProgress {
  const from = hint === undefined ? 0 : Math.max(0, hint - 5);
  const to = hint === undefined ? coords.length - 1 : Math.min(coords.length - 1, hint + 60);
  let best = { segment: 0, offsetM: Infinity };
  for (let i = from; i < to; i++) {
    const d = pointToSegmentDistance(pos, coords[i], coords[i + 1]);
    if (d < best.offsetM) best = { segment: i, offsetM: d };
  }
  // ช่วงใกล้ ๆ ไม่เจอเลย (เช่น GPS กระโดด) ค้นทั้งเส้น
  if (hint !== undefined && best.offsetM > 200) return locateOnRoute(pos, coords, cum);
  const a = coords[best.segment];
  const b = coords[best.segment + 1] ?? a;
  const segLen = cum[best.segment + 1] - cum[best.segment] || 1;
  const da = haversine(a, pos);
  const db = haversine(b, pos);
  // สัดส่วนบน segment จากกฎโคไซน์ (ไม่ต้องฉายพิกัด)
  const t = Math.min(1, Math.max(0, (da * da - db * db + segLen * segLen) / (2 * segLen * segLen)));
  return { alongM: cum[best.segment] + t * segLen, offsetM: best.offsetM, segment: best.segment };
}

/** ออกนอกเส้นทาง: ห่างเกิน 50 ม. หรือเกิน 1.5 เท่าของความคลาดเคลื่อน GPS (แล้วแต่ค่าไหนมากกว่า) */
export function isOffRoute(offsetM: number, accuracyM: number): boolean {
  return offsetM > Math.max(50, accuracyM * 1.5);
}

/** ระยะตามเส้นทางของจุดเลี้ยวแต่ละจุด */
export function stepPositions(steps: RouteStep[], coords: LatLng[], cum: number[]): number[] {
  return steps.map((s) => locateOnRoute(s.location, coords, cum).alongM);
}

/** ขั้นตอนถัดไปที่ยังไม่ถึง (เผื่อ 15 ม. ให้ถือว่าเลี้ยวไปแล้ว) */
export function nextStepIndex(stepAlong: number[], alongM: number): number {
  for (let i = 0; i < stepAlong.length; i++) if (stepAlong[i] > alongM + 15) return i;
  return stepAlong.length - 1;
}

const MOD: Record<string, string> = {
  uturn: "กลับรถ",
  "sharp right": "เลี้ยวขวาหักศอก",
  right: "เลี้ยวขวา",
  "slight right": "เบี่ยงขวา",
  straight: "ตรงไป",
  "slight left": "เบี่ยงซ้าย",
  left: "เลี้ยวซ้าย",
  "sharp left": "เลี้ยวซ้ายหักศอก",
};

/** แปลงคำสั่งของ OSRM เป็นภาษาไทย */
export function thaiInstruction(s: Pick<RouteStep, "type" | "modifier" | "name" | "exit">): string {
  const road = s.name ? ` เข้า${s.name}` : "";
  const mod = (s.modifier && MOD[s.modifier]) || "ตรงไป";
  switch (s.type) {
    case "depart":
      return `ออกเดินทาง${s.name ? `ไปตาม${s.name}` : ""}`;
    case "arrive":
      return "ถึงปลายทาง";
    case "roundabout":
    case "rotary":
      return `เข้าวงเวียน ออกทางออกที่ ${s.exit ?? 1}${road}`;
    case "fork":
      return `${s.modifier?.includes("left") ? "ชิดซ้าย" : s.modifier?.includes("right") ? "ชิดขวา" : "ตรงไป"}ที่ทางแยก${road}`;
    case "merge":
      return `เข้าร่วมเส้นทาง${road}`;
    case "on ramp":
      return `ขึ้นทางลาด${road}`;
    case "off ramp":
      return `ลงทางออก${road}`;
    case "continue":
    case "new name":
      return `${mod === "ตรงไป" ? "ไปต่อ" : mod}${road || " ตามเส้นทาง"}`;
    default: // turn, end of road
      return `${mod}${road}`;
  }
}

/** มุมของลูกศรตาม modifier (0 = ตรงไป, บวก = ขวา) */
export function arrowAngle(modifier?: string): number {
  const map: Record<string, number> = { uturn: 180, "sharp right": 135, right: 90, "slight right": 45, straight: 0, "slight left": -45, left: -90, "sharp left": -135 };
  return modifier ? map[modifier] ?? 0 : 0;
}

/** ระยะแบบอ่านง่าย: "350 ม." / "1.2 กม." */
export function formatDistance(m: number): string {
  if (m < 1000) return `${Math.max(0, Math.round(m / 10) * 10)} ม.`;
  return `${(m / 1000).toLocaleString("th-TH", { maximumFractionDigits: m < 10000 ? 1 : 0 })} กม.`;
}
