import type { LatLng } from "../../lib/geo";
import type { RouteResult } from "../../lib/types";
import type { RouteOptions, RoutingProvider } from "./types";
import type { RouteStep } from "../../lib/navigation";

/**
 * OSRM demo server ใช้ได้เฉพาะตอนพัฒนา (ห้ามใช้หนัก ไม่รับประกัน uptime)
 * production: ตั้ง VITE_OSRM_URL ให้ชี้ไปยัง OSRM ที่รันเอง หรือเปลี่ยน provider
 */
const BASE = import.meta.env.VITE_OSRM_URL ?? "https://router.project-osrm.org";

interface OsrmResponse {
  code: string;
  message?: string;
  routes: {
    distance: number;
    duration: number;
    geometry: { coordinates: [number, number][] };
    legs?: {
      annotation?: { nodes?: number[] };
      steps?: {
        name: string;
        ref?: string;
        distance: number;
        maneuver: { type: string; modifier?: string; exit?: number; location: [number, number] };
      }[];
    }[];
  }[];
}

export const osrmProvider: RoutingProvider = {
  name: "OSRM",
  async route(from: LatLng, to: LatLng, signal?: AbortSignal, opts: RouteOptions = {}): Promise<RouteResult[]> {
    // OSRM รับพิกัดเป็น lng,lat
    const coords = `${from[1]},${from[0]};${to[1]},${to[0]}`;
    const url = `${BASE}/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true&annotations=nodes${
      // exclude=toll ใช้ได้เฉพาะ OSRM ที่รันเองและเปิด exclude ไว้ (เซิร์ฟเวอร์สาธารณะไม่รองรับ จึงใช้ Valhalla แทน)
      opts.avoidTolls ? "&exclude=toll&alternatives=false" : "&alternatives=true"
    }`;
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error(`บริการหาเส้นทางตอบกลับ ${res.status} ลองใหม่อีกครั้งในอีกสักครู่`);
    const data = (await res.json()) as OsrmResponse;
    if (data.code !== "Ok" || data.routes.length === 0) {
      throw new Error("หาเส้นทางระหว่างสองจุดนี้ไม่เจอ ลองย้ายหมุดไปใกล้ถนนมากขึ้น");
    }
    return data.routes.map((r) => ({
      distanceM: r.distance,
      durationS: r.duration,
      // GeoJSON เป็น [lng, lat] แปลงกลับเป็น [lat, lng]
      coordinates: r.geometry.coordinates.map(([lng, lat]) => [lat, lng] as LatLng),
      // รหัส node ของ OSM ตามลำดับพิกัด ใช้จับคู่ด่านแบบแม่นยำ (ขาต่อขาใช้ node ร่วมกัน จึงตัดตัวซ้ำที่รอยต่อ)
      nodeIds: (r.legs ?? []).reduce<number[]>((all, leg, i) => all.concat((leg.annotation?.nodes ?? []).slice(i === 0 ? 0 : 1)), []),
      steps: (r.legs ?? []).flatMap((leg) =>
        (leg.steps ?? []).map(
          (st): RouteStep => ({
            type: st.maneuver.type,
            modifier: st.maneuver.modifier,
            exit: st.maneuver.exit,
            name: st.name,
            ref: st.ref,
            location: [st.maneuver.location[1], st.maneuver.location[0]],
            distanceM: st.distance,
          }),
        ),
      ),
    }));
  },
};
