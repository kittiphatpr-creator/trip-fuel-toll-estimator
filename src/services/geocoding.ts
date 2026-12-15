import type { LatLng } from "../lib/geo";

export interface Place {
  /** ชื่อหลัก เช่น "กาฬสินธุ์" */
  title: string;
  /** รายละเอียดที่อยู่ เช่น "อำเภอเมืองกาฬสินธุ์ กาฬสินธุ์" */
  subtitle: string;
  position: LatLng;
}

/** กรอบพิกัดประเทศไทย (minLon, minLat, maxLon, maxLat) */
const THAILAND_BBOX = "97.3,5.6,105.7,20.5";

// ---------------------------------------------------------------------------
// Autocomplete ระหว่างพิมพ์: Photon (komoot)
// ออกแบบมาสำหรับ search-as-you-type ใช้ข้อมูล OSM ชุดเดียวกับ Nominatim
// เซิร์ฟเวอร์สาธารณะให้ใช้ "ในปริมาณที่สมเหตุสมผล" จึงมี debounce + cache + ยกเลิก request เก่า
// production: ตั้ง VITE_PHOTON_URL ไปที่ Photon ที่รันเอง หรือเปลี่ยนเป็น Longdo Map API
// ---------------------------------------------------------------------------
const PHOTON = import.meta.env.VITE_PHOTON_URL ?? "https://photon.komoot.io";

export interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    name?: string;
    street?: string;
    housenumber?: string;
    district?: string;
    locality?: string;
    city?: string;
    county?: string;
    state?: string;
    osm_key?: string;
    osm_value?: string;
  };
}

/** แปลงผลจาก Photon เป็นชื่อ + ที่อยู่แบบไทย (ตัดคำซ้ำ เช่น ชื่อจังหวัดซ้ำกับชื่อสถานที่) */
export function formatPhotonFeature(f: PhotonFeature): Place | null {
  const p = f.properties;
  const title = p.name ?? [p.housenumber, p.street].filter(Boolean).join(" ");
  if (!title) return null;
  const parts = [p.street && p.street !== title ? p.street : "", p.district, p.locality, p.city, p.county, p.state]
    .filter((x): x is string => Boolean(x))
    .filter((x, i, arr) => arr.indexOf(x) === i);
  // ชื่อเหมือนจังหวัด/อำเภอ (เช่น "กาฬสินธุ์") ไม่ต้องแสดงซ้ำในบรรทัดที่อยู่ ถ้าเป็นคำเดียวกันทั้งคำ
  const subtitle = parts.filter((x) => x !== title).join(" ");
  const [lon, lat] = f.geometry.coordinates;
  return { title, subtitle, position: [lat, lon] };
}

/** ตัดรายการซ้ำ (ชื่อและที่อยู่เหมือนกัน) */
export function dedupePlaces(list: Place[]): Place[] {
  const seen = new Set<string>();
  return list.filter((p) => {
    const k = `${p.title}|${p.subtitle}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

const cache = new Map<string, Place[]>();

/** ถ้า Photon ไม่ตอบภายในเวลานี้ ถือว่าล่ม (เซิร์ฟเวอร์สาธารณะบางช่วงค้างนานเกิน 20 วินาที) */
export const PHOTON_TIMEOUT_MS = 3000;
/** Photon ล่มแล้ว หยุดเรียกช่วงหนึ่ง จะได้ไม่ต้องรอ timeout ทุกครั้งที่พิมพ์ */
const PHOTON_COOLDOWN_MS = 2 * 60 * 1000;
let photonDownUntil = 0;
export const photonAvailable = () => Date.now() >= photonDownUntil;

export async function suggestPlaces(query: string, signal?: AbortSignal, near?: LatLng): Promise<Place[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const key = q.toLowerCase();
  const hit = cache.get(key);
  if (hit) return hit;
  if (!photonAvailable()) throw new Error("photon-cooldown");

  const params = new URLSearchParams({ q, limit: "8", bbox: THAILAND_BBOX });
  if (near) {
    params.set("lat", String(near[0]));
    params.set("lon", String(near[1]));
  }
  // ยกเลิกเมื่อผู้ใช้พิมพ์ต่อ (signal) หรือเมื่อเกินเวลา (timeout) อย่างใดอย่างหนึ่ง
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, PHOTON_TIMEOUT_MS);
  signal?.addEventListener("abort", () => ctrl.abort(), { once: true });
  let res: Response;
  try {
    res = await fetch(`${PHOTON}/api/?${params}`, { signal: ctrl.signal });
  } catch (e) {
    if (timedOut || !signal?.aborted) photonDownUntil = Date.now() + PHOTON_COOLDOWN_MS;
    throw e;
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) photonDownUntil = Date.now() + PHOTON_COOLDOWN_MS;
  if (!res.ok) throw new Error(`ค้นหาสถานที่ไม่สำเร็จ (${res.status})`);
  const data = (await res.json()) as { features: PhotonFeature[] };
  const places = dedupePlaces(data.features.map(formatPhotonFeature).filter((p): p is Place => p !== null)).slice(0, 6);
  cache.set(key, places);
  return places;
}

// ---------------------------------------------------------------------------
// ค้นหาแบบเต็ม (กด Enter โดยไม่ได้เลือกรายการ): Nominatim
// นโยบาย Nominatim: ไม่เกิน 1 request/วินาที และห้ามใช้ทำ autocomplete
// ---------------------------------------------------------------------------
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  const q = query.trim();
  if (!q) return [];
  const url =
    "https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=th&limit=6&accept-language=th&q=" +
    encodeURIComponent(q);
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`ค้นหาสถานที่ไม่สำเร็จ (${res.status})`);
  const rows = (await res.json()) as { display_name: string; lat: string; lon: string }[];
  return rows.map((r) => {
    const [title, ...rest] = r.display_name.split(",").map((s) => s.trim());
    return { title, subtitle: rest.filter((x) => x !== "ประเทศไทย" && !/^\d{5}$/.test(x)).join(" "), position: [Number(r.lat), Number(r.lon)] };
  });
}

/** แบ่งข้อความเป็นส่วนที่ตรงกับคำค้น (ทำตัวหนา) และส่วนที่ไม่ตรง */
export function highlightParts(text: string, query: string): { text: string; match: boolean }[] {
  const q = query.trim();
  if (!q) return [{ text, match: false }];
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return [{ text, match: false }];
  return [
    { text: text.slice(0, i), match: false },
    { text: text.slice(i, i + q.length), match: true },
    { text: text.slice(i + q.length), match: false },
  ].filter((p) => p.text);
}
