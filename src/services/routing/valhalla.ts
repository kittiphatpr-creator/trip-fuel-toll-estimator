import type { LatLng } from "../../lib/geo";
import type { RouteStep } from "../../lib/navigation";
import type { RouteResult } from "../../lib/types";
import type { RouteOptions, RoutingProvider } from "./types";

/**
 * Valhalla (FOSSGIS, ข้อมูล OpenStreetMap ชุดเดียวกับ OSRM) ใช้เฉพาะเส้นเลี่ยงทางด่วน
 * เพราะ OSRM สาธารณะทั้ง project-osrm.org และ routing.openstreetmap.de ไม่รองรับ exclude=toll
 * ส่วน Valhalla มี exclude_tolls ที่ห้ามผ่านถนนเก็บเงินจริง (ไม่ใช่แค่พยายามเลี่ยง)
 * เซิร์ฟเวอร์สาธารณะให้ใช้แบบ fair use: production ควรตั้ง VITE_VALHALLA_URL ไปที่ Valhalla ของตัวเอง
 */
const BASE = import.meta.env.VITE_VALHALLA_URL ?? "https://valhalla1.openstreetmap.de";

/** ถอดรหัส encoded polyline (Valhalla ใช้ความละเอียด 6 ตำแหน่ง) เป็น [lat, lng][] */
export function decodePolyline(str: string, precision = 6): LatLng[] {
  const factor = 10 ** precision;
  const out: LatLng[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < str.length) {
    for (const which of [0, 1]) {
      let result = 0;
      let shift = 0;
      let b: number;
      do {
        b = str.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const delta = result & 1 ? ~(result >> 1) : result >> 1;
      if (which === 0) lat += delta;
      else lng += delta;
    }
    out.push([lat / factor, lng / factor]);
  }
  return out;
}

/** แปลงชนิดการเลี้ยวของ Valhalla เป็นรูปแบบเดียวกับ OSRM (type + modifier) ให้ป้ายบอกทางและเสียงใช้ร่วมกันได้ */
export function toOsrmManeuver(t: number): { type: string; modifier?: string } | null {
  const m: Record<number, [string, string?]> = {
    1: ["depart"], 2: ["depart"], 3: ["depart"],
    4: ["arrive"], 5: ["arrive"], 6: ["arrive"],
    7: ["new name", "straight"], 8: ["continue", "straight"], 22: ["continue", "straight"],
    9: ["turn", "slight right"], 10: ["turn", "right"], 11: ["turn", "sharp right"],
    12: ["turn", "uturn"], 13: ["turn", "uturn"],
    14: ["turn", "sharp left"], 15: ["turn", "left"], 16: ["turn", "slight left"],
    17: ["on ramp", "straight"], 18: ["on ramp", "slight right"], 19: ["on ramp", "slight left"],
    20: ["off ramp", "slight right"], 21: ["off ramp", "slight left"],
    23: ["fork", "slight right"], 24: ["fork", "slight left"],
    25: ["merge", "straight"], 37: ["merge", "slight right"], 38: ["merge", "slight left"],
    26: ["roundabout", "straight"],
  };
  const v = m[t];
  return v ? { type: v[0], modifier: v[1] } : null; // 27 ออกจากวงเวียน, 28–29 แพขนานยนต์: ไม่ต้องบอก
}

interface ValhallaResponse {
  trip?: {
    summary: { length: number; time: number };
    legs: {
      shape: string;
      maneuvers: { type: number; street_names?: string[]; begin_shape_index: number; length: number; roundabout_exit_count?: number }[];
    }[];
  };
  error?: string;
}

export const valhallaProvider: RoutingProvider = {
  name: "Valhalla",
  async route(from: LatLng, to: LatLng, signal?: AbortSignal, opts: RouteOptions = {}): Promise<RouteResult[]> {
    const body = {
      locations: [
        { lat: from[0], lon: from[1] },
        { lat: to[0], lon: to[1] },
      ],
      costing: "auto",
      costing_options: { auto: opts.avoidTolls ? { exclude_tolls: true } : {} },
      directions_options: { units: "kilometers" },
    };
    const res = await fetch(`${BASE}/route`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
    if (!res.ok) throw new Error(`หาเส้นทางเลี่ยงทางด่วนไม่สำเร็จ (${res.status})`);
    const data = (await res.json()) as ValhallaResponse;
    if (!data.trip) throw new Error(data.error ?? "หาเส้นทางเลี่ยงทางด่วนไม่เจอ");
    const leg = data.trip.legs[0];
    const coordinates = decodePolyline(leg.shape);
    const steps: RouteStep[] = [];
    for (const mv of leg.maneuvers) {
      const k = toOsrmManeuver(mv.type);
      if (!k) continue;
      steps.push({
        ...k,
        name: mv.street_names?.[0] ?? "",
        exit: mv.roundabout_exit_count,
        location: coordinates[Math.min(mv.begin_shape_index, coordinates.length - 1)],
        distanceM: mv.length * 1000,
      });
    }
    return [{ distanceM: data.trip.summary.length * 1000, durationS: data.trip.summary.time, coordinates, steps }];
  },
};
