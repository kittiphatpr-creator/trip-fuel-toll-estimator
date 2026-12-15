import type { Place } from "./geocoding";

/**
 * สถานที่ในเครื่อง: จังหวัด 77 + อำเภอ/เขต 928 จาก public/places-th.json
 * ค้นหาได้ทันทีระหว่างพิมพ์ ไม่ต้องรอ API และใช้ได้แม้ API ภายนอกล่ม
 * ที่มา: OpenGISData-Thailand (CC BY 4.0) สร้างด้วย scripts/build_places.py
 * หมายเหตุ: พิกัดเป็นจุดกึ่งกลางพื้นที่ อาจห่างจากตัวเมืองหลายกิโลเมตร
 */
export interface LocalPlace {
  t: "p" | "d"; // p = จังหวัด, d = อำเภอ/เขต
  n: string; // ชื่อไทย
  e: string; // ชื่ออังกฤษ
  p?: string; // จังหวัด (เฉพาะอำเภอ)
  lat: number;
  lon: number;
}

const BANGKOK = "กรุงเทพมหานคร";

/** ชื่อที่แสดง: จังหวัดใช้ชื่อตรง ๆ, อำเภอเติม "อำเภอ" (กรุงเทพฯ ใช้ "เขต") */
export function localTitle(x: LocalPlace): string {
  if (x.t === "p") return x.n;
  return `${x.p === BANGKOK ? "เขต" : "อำเภอ"}${x.n}`;
}

export function toPlace(x: LocalPlace): Place {
  return {
    title: localTitle(x),
    subtitle: x.t === "p" ? (x.n === BANGKOK ? "" : `จังหวัด${x.n}`) : x.p === BANGKOK ? BANGKOK : `จังหวัด${x.p}`,
    position: [x.lat, x.lon],
  };
}

const strip = (s: string) => s.toLowerCase().replace(/^(จังหวัด|จ\.|อำเภอ|อ\.|เขต)\s*/, "").trim();

/**
 * ค้นหาแบบขึ้นต้นด้วยคำค้นก่อน แล้วค่อยมีคำค้นอยู่ตรงไหนก็ได้
 * เรียงจังหวัดก่อนอำเภอ แล้วชื่อสั้นก่อน (ตรงกับที่คนพิมพ์มากกว่า)
 */
export function searchLocal(query: string, list: LocalPlace[], limit = 6): LocalPlace[] {
  const q = strip(query);
  if (q.length < 1) return [];
  const scored: { x: LocalPlace; s: number }[] = [];
  for (const x of list) {
    const th = x.n.toLowerCase();
    const en = x.e.toLowerCase();
    let s = -1;
    if (th.startsWith(q) || en.startsWith(q)) s = 0;
    else if (th.includes(q) || en.includes(q)) s = 2;
    // "เมืองกาฬ" ให้เจอ "เมืองกาฬสินธุ์" และ "กาฬ" ก็เจอ "เมืองกาฬสินธุ์" ผ่าน includes
    if (s < 0) continue;
    scored.push({ x, s: s + (x.t === "p" ? 0 : 1) });
  }
  scored.sort((a, b) => a.s - b.s || a.x.n.length - b.x.n.length);
  return scored.slice(0, limit).map((r) => r.x);
}

let loaded: Promise<LocalPlace[]> | null = null;

/** โหลดครั้งเดียว (ประมาณ 25 KB หลังบีบอัด) ถ้าโหลดไม่ได้คืนรายการว่าง */
export function loadLocalPlaces(): Promise<LocalPlace[]> {
  loaded ??= fetch(`${import.meta.env.BASE_URL}places-th.json`)
    .then((r) => (r.ok ? r.json() : { places: [] }))
    .then((d: { places: LocalPlace[] }) => d.places)
    .catch(() => {
      loaded = null; // ลองใหม่ครั้งหน้า
      return [];
    });
  return loaded;
}

/**
 * ชื่ออ่านง่ายสำหรับจุดที่คลิกบนแผนที่: อำเภอ/เขตที่จุดกึ่งกลางใกล้ที่สุด เช่น "ใกล้อำเภอบางพลี"
 * ใช้ระยะแบบ equirectangular ซึ่งพอสำหรับเทียบว่าจุดไหนใกล้กว่า
 */
export function nearestLabel(lat: number, lon: number, list: LocalPlace[]): string | null {
  let best: LocalPlace | null = null;
  let bestD = Infinity;
  const k = Math.cos((lat * Math.PI) / 180);
  for (const x of list) {
    if (x.t !== "d") continue;
    const d = (x.lat - lat) ** 2 + ((x.lon - lon) * k) ** 2;
    if (d < bestD) {
      bestD = d;
      best = x;
    }
  }
  // ไกลเกิน ~50 กม. (เช่น คลิกในทะเลหรือนอกประเทศ) ไม่ต้องตั้งชื่อ
  if (!best || Math.sqrt(bestD) * 111 > 50) return null;
  return `ใกล้${localTitle(best)} ${best.p === "กรุงเทพมหานคร" ? "กรุงเทพฯ" : `จ.${best.p}`}`;
}
