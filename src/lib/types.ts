import type { LatLng } from "./geo";
import type { RouteStep } from "./navigation";

export type VehicleClass = "car4" | "car6" | "car10plus";

export type FuelType = "G95" | "G91" | "E20" | "DIESEL" | "B20" | "EV";

export interface TollPlaza {
  id: string;
  name: string;
  road: string;
  /** open = จ่ายราคาเหมาที่ด่าน, closed = จ่ายตามคู่ด่านเข้า–ออก (เช่น M7) */
  system: "open" | "closed";
  lat: number;
  lng: number;
  /** ทิศทางของรถที่ต้องจ่ายที่ด่านนี้ (องศา) ไม่ระบุ = จ่ายทั้งสองทิศ */
  bearing?: number;
  fare?: Record<VehicleClass, number>;
  /** รหัส node ใน OpenStreetMap ใช้จับคู่กับ node ที่ OSRM บอกว่าเส้นทางวิ่งผ่าน (แม่นที่สุด) */
  osmId?: number;
  /** ด่านเดียวกันที่มีหลาย node (หลายช่อง / ขาเข้า-ขาออก) นับครั้งเดียว และใช้เป็นชื่อจุดเข้า-ออกของระบบตามระยะทาง */
  group?: string;
  /** ราคาที่เปลี่ยนตามวันที่ (เช่น ประจิมรัถยา 15 ธ.ค. 2569) */
  fareChanges?: { from: string; fare: Record<VehicleClass, number> }[];
}

/** ประมาณค่าผ่านทางระบบตามระยะทาง เมื่อไม่มีคู่ด่านในตาราง */
export interface ClosedRate {
  road: string;
  /** รหัสถนนใน OSM (เช่น "7" = M7) ใช้รวมระยะที่วิ่งบนถนนนี้จากข้อมูลทางเลี้ยวของ OSRM */
  refs?: string[];
  ratePerKm: Record<VehicleClass, number>;
  min: Record<VehicleClass, number>;
  max: Record<VehicleClass, number>;
}

export interface ClosedSystemFare {
  road: string;
  entry: string; // TollPlaza.id
  exit: string; // TollPlaza.id
  fare: Record<VehicleClass, number>;
}

export interface FreePeriod {
  roads: string[];
  /** วันที่แบบ YYYY-MM-DD (รวมวันแรกและวันสุดท้าย) */
  from: string;
  to: string;
  note: string;
}

export interface TollData {
  version: string;
  verified: boolean;
  note: string;
  plazas: TollPlaza[];
  closedFares: ClosedSystemFare[];
  closedRates?: ClosedRate[];
  freePeriods: FreePeriod[];
  coverage?: string[];
  notCovered?: string[];
}

export interface TollCharge {
  road: string;
  label: string;
  plazaIds: string[];
  amount: number;
  waived: boolean;
  waivedNote?: string;
  /** ประมาณจากระยะทาง (ไม่มีคู่ด่านในตารางราคา) */
  estimated?: boolean;
}

export interface RouteResult {
  distanceM: number;
  durationS: number;
  coordinates: LatLng[];
  /** ทางเลี้ยวแต่ละจุด (ใช้ในโหมดนำทาง) */
  steps?: RouteStep[];
  /** ป้ายชื่อเส้นทาง เช่น "เร็วที่สุด", "เลี่ยงทางด่วน" */
  label?: string;
  /** ได้มาจากการขอเส้นทางแบบเลี่ยงทางด่วน (OSRM exclude=toll) */
  avoidsTolls?: boolean;
  /** รหัส node ของ OSM ตามลำดับพิกัด (OSRM annotations=nodes) */
  nodeIds?: number[];
}
