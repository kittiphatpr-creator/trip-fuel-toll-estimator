import { angleDiff, bearing, haversine, pointToSegmentDistance, type LatLng } from "./geo";
import type { TollCharge, TollData, TollPlaza, VehicleClass } from "./types";
import type { RouteStep } from "./navigation";

export interface DetectOptions {
  /** ระยะสูงสุดจากเส้นทางถึงด่าน (เมตร) ใช้เมื่อไม่มีรหัส node */
  thresholdM?: number;
  /** ผลต่างทิศทางสูงสุดที่ยอมรับว่ารถวิ่งผ่านด่านในทิศที่ต้องจ่าย (องศา) */
  maxBearingDiff?: number;
}

export interface PlazaHit {
  plaza: TollPlaza;
  /** ลำดับ segment บนเส้นทาง ใช้เรียงว่าผ่านด่านไหนก่อน */
  segmentIndex: number;
  distanceM: number;
  /** ระยะตามเส้นทางจากจุดเริ่มถึงด่าน (เมตร) ใช้ประมาณค่าผ่านทางระบบตามระยะทาง */
  alongM: number;
  /** จับคู่ได้จากรหัส node ของ OSM (แม่นที่สุด) */
  byNode: boolean;
}

const groupOf = (p: TollPlaza) => `${p.road}|${p.group ?? p.id}`;

function cumulative(route: LatLng[]): number[] {
  const out = [0];
  for (let i = 1; i < route.length; i++) out.push(out[i - 1] + haversine(route[i - 1], route[i]));
  return out;
}

/**
 * หาด่านที่เส้นทางวิ่งผ่าน
 * A) ถ้ามีรหัส node ของ OSM ตามเส้นทาง (OSRM annotations=nodes): ด่านที่เป็น node บนเส้นทาง = ผ่านแน่นอน
 *    แม่นกว่าการวัดระยะ เพราะไม่นับด่านบนทางด่วนที่อยู่เหนือถนนด้านล่างพอดี
 * B) ถ้าไม่มี: วัดระยะจากด่านถึงแต่ละ segment (ไม่ใช่แค่จุดยอด) และเช็กทิศทางถ้าด่านระบุไว้
 * ทั้งสองแบบ: ด่านเดียวกันที่มีหลาย node (กลุ่มเดียวกัน) นับครั้งเดียว
 */
export function detectPlazas(
  route: LatLng[],
  plazas: TollPlaza[],
  { thresholdM = 50, maxBearingDiff = 60 }: DetectOptions = {},
  nodeIds?: number[],
): PlazaHit[] {
  const cum = cumulative(route);
  const raw: PlazaHit[] = [];

  if (nodeIds && nodeIds.length) {
    const index = new Map<number, number>();
    nodeIds.forEach((id, i) => index.has(id) || index.set(id, i));
    for (const plaza of plazas) {
      if (plaza.osmId === undefined) continue;
      const i = index.get(plaza.osmId);
      if (i === undefined) continue;
      const seg = Math.min(i, route.length - 1);
      raw.push({ plaza, segmentIndex: seg, distanceM: 0, alongM: cum[seg] ?? 0, byNode: true });
    }
  } else {
    for (const plaza of plazas) {
      const p: LatLng = [plaza.lat, plaza.lng];
      let best: PlazaHit | null = null;
      for (let i = 0; i < route.length - 1; i++) {
        const a = route[i];
        const b = route[i + 1];
        const d = pointToSegmentDistance(p, a, b);
        if (d > thresholdM) continue;
        if (plaza.bearing !== undefined && angleDiff(bearing(a, b), plaza.bearing) > maxBearingDiff) continue;
        if (!best || d < best.distanceM) {
          const t = Math.min(1, haversine(a, p) / (cum[i + 1] - cum[i] || 1));
          best = { plaza, segmentIndex: i, distanceM: d, alongM: cum[i] + t * (cum[i + 1] - cum[i]), byNode: false };
        }
      }
      if (best) raw.push(best);
    }
  }

  // ด่านเดียวกันหลาย node: เก็บตัวแรกที่ผ่าน (หรือตัวที่ใกล้ที่สุดถ้าตำแหน่งเดียวกัน)
  const byGroup = new Map<string, PlazaHit>();
  for (const h of raw) {
    const k = groupOf(h.plaza);
    const cur = byGroup.get(k);
    if (!cur || h.segmentIndex < cur.segmentIndex || (h.segmentIndex === cur.segmentIndex && h.distanceM < cur.distanceM)) byGroup.set(k, h);
  }
  return [...byGroup.values()].sort((x, y) => x.alongM - y.alongM);
}

function isWaived(road: string, travelDate: string | undefined, data: TollData) {
  if (!travelDate) return undefined;
  return data.freePeriods.find((fp) => fp.roads.includes(road) && travelDate >= fp.from && travelDate <= fp.to);
}

/** ราคาของด่าน ณ วันเดินทาง (ใช้ราคาที่ประกาศล่าสุดก่อนหรือในวันนั้น) */
export function fareOn(plaza: TollPlaza, vehicle: VehicleClass, travelDate?: string): number {
  let fare = plaza.fare?.[vehicle] ?? 0;
  if (travelDate && plaza.fareChanges) {
    const applicable = plaza.fareChanges.filter((c) => c.from <= travelDate).sort((a, b) => a.from.localeCompare(b.from));
    const last = applicable[applicable.length - 1];
    if (last) fare = last.fare[vehicle];
  }
  return fare;
}

const round5 = (n: number) => Math.round(n / 5) * 5;

/**
 * แปลงด่านที่ตรวจเจอเป็นรายการค่าผ่านทาง
 * - ระบบเปิด: บวกราคาของแต่ละด่าน (ตามวันเดินทาง)
 * - ระบบตามระยะทาง: ด่านแรกบนถนนนั้น = ทางเข้า, ด่านสุดท้าย = ทางออก
 *   มีคู่ด่านในตาราง → ใช้ราคาในตาราง, ไม่มี → ประมาณจากระยะทางที่วิ่งจริงระหว่างสองด่าน
 */
/** ระยะที่วิ่งบนถนนที่มีรหัสตรงกับ refs (กม.) จากข้อมูลทางเลี้ยวของ OSRM */
export function kmOnRefs(steps: RouteStep[] | undefined, refs: string[] | undefined): number {
  if (!steps || !refs?.length) return 0;
  return steps.filter((s) => s.ref?.split(";").some((r) => refs.includes(r.trim()))).reduce((sum, s) => sum + s.distanceM, 0) / 1000;
}

export function computeTolls(
  hits: PlazaHit[],
  data: TollData,
  vehicle: VehicleClass = "car4",
  travelDate?: string,
  steps?: RouteStep[],
): TollCharge[] {
  const charges: TollCharge[] = [];
  const closedByRoad = new Map<string, PlazaHit[]>();

  for (const hit of hits) {
    const { plaza } = hit;
    if (plaza.system === "open") {
      const free = isWaived(plaza.road, travelDate, data);
      charges.push({
        road: plaza.road,
        label: plaza.name,
        plazaIds: [plaza.id],
        amount: free ? 0 : fareOn(plaza, vehicle, travelDate),
        waived: Boolean(free),
        waivedNote: free?.note,
      });
    } else {
      const list = closedByRoad.get(plaza.road) ?? [];
      list.push(hit);
      closedByRoad.set(plaza.road, list);
    }
  }

  for (const [road, list] of closedByRoad) {
    const entry = list[0];
    const exit = list[list.length - 1];
    const eg = entry.plaza.group ?? entry.plaza.id;
    const xg = exit.plaza.group ?? exit.plaza.id;
    let amount = 0;
    let estimated = false;
    const rate = data.closedRates?.find((r) => r.road === road);
    const estimate = (km: number) => {
      estimated = true;
      return rate ? Math.min(rate.max[vehicle], Math.max(rate.min[vehicle], round5(km * rate.ratePerKm[vehicle]))) : 0;
    };
    const row =
      eg !== xg
        ? data.closedFares.find((f) => f.road === road && ((f.entry === eg && f.exit === xg) || (f.entry === xg && f.exit === eg)))
        : undefined;
    const refKm = kmOnRefs(steps, rate?.refs);
    if (row) amount = row.fare[vehicle];
    else if (refKm > 0) amount = estimate(refKm); // ระยะที่วิ่งบนถนนนั้นจริง (แม่นกว่าเมื่อจับด่านได้ไม่ครบ)
    else if (eg !== xg) amount = estimate(Math.abs(exit.alongM - entry.alongM) / 1000);
    else {
      // ผ่านด่านเดียวและไม่รู้ระยะ: ใช้ราคาที่ด่าน (ถ้ามี) หรือค่าต่ำสุด
      amount = entry.plaza.fare?.[vehicle] ?? rate?.min[vehicle] ?? 0;
      estimated = !entry.plaza.fare;
    }
    const free = isWaived(road, travelDate, data);
    charges.push({
      road,
      label: eg === xg ? entry.plaza.name : `${entry.plaza.name} → ${exit.plaza.name}`,
      plazaIds: list.map((h) => h.plaza.id),
      amount: free ? 0 : amount,
      waived: Boolean(free),
      waivedNote: free?.note,
      estimated: estimated && !free,
    });
  }

  return charges;
}
