import type { LatLng } from "../../lib/geo";
import type { RouteResult } from "../../lib/types";

export interface RouteOptions {
  /** เลี่ยงถนนเก็บค่าผ่านทาง */
  avoidTolls?: boolean;
}

/** ทุก routing provider ต้องมีรูปแบบนี้ เพื่อสลับ OSRM ↔ OpenRouteService ได้โดยไม่แก้ UI */
export interface RoutingProvider {
  name: string;
  route(from: LatLng, to: LatLng, signal?: AbortSignal, opts?: RouteOptions): Promise<RouteResult[]>;
}
