import type { LatLng } from "../../lib/geo";
import type { RouteResult } from "../../lib/types";
import { osrmProvider } from "./osrm";
import type { RouteOptions } from "./types";
import { valhallaProvider } from "./valhalla";

/**
 * เลือก provider ตามงาน
 * - เส้นทางปกติ: OSRM (ได้รหัส node ของ OSM มาจับคู่ด่านแบบแม่นยำ + มีเส้นทางทางเลือก)
 * - เลี่ยงทางด่วน: Valhalla (exclude_tolls) เพราะ OSRM สาธารณะไม่รองรับ exclude=toll
 */
export function findRoutes(from: LatLng, to: LatLng, signal?: AbortSignal, opts: RouteOptions = {}): Promise<RouteResult[]> {
  return opts.avoidTolls ? valhallaProvider.route(from, to, signal, opts) : osrmProvider.route(from, to, signal, opts);
}
