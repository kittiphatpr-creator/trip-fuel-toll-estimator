/** ประวัติทริป เก็บในเบราว์เซอร์ของผู้ใช้ (localStorage) ไม่ส่งไปที่ไหน */
export interface TripRecord {
  id: string;
  /** วันที่เดินทาง YYYY-MM-DD */
  date: string;
  from: string;
  to: string;
  km: number;
  fuel: number;
  toll: number;
  total: number;
  passengers: number;
  roundTrip: boolean;
  /** query ของลิงก์แชร์ ใช้เปิดทริปเดิมอีกครั้ง */
  share?: string;
}

export const HISTORY_KEY = "tfte:history";
export const HISTORY_MAX = 200;

export function loadHistory(storage: Pick<Storage, "getItem"> | undefined = globalThis.localStorage): TripRecord[] {
  try {
    const raw = storage?.getItem(HISTORY_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((x) => x && typeof x.total === "number" && typeof x.date === "string") : [];
  } catch {
    return [];
  }
}

export function saveHistory(list: TripRecord[], storage: Pick<Storage, "setItem"> | undefined = globalThis.localStorage) {
  try {
    storage?.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, HISTORY_MAX)));
  } catch {
    /* พื้นที่เต็มหรือโหมดส่วนตัว: ข้ามไป */
  }
}

/** เพิ่มทริปไว้บนสุด ทริปเดิม (วันเดียวกัน ต้นทาง-ปลายทางเดียวกัน) แทนที่ของเก่า */
export function addTrip(list: TripRecord[], rec: TripRecord): TripRecord[] {
  const same = (x: TripRecord) => x.date === rec.date && x.from === rec.from && x.to === rec.to;
  return [rec, ...list.filter((x) => !same(x))].slice(0, HISTORY_MAX);
}

export interface MonthTotal {
  /** YYYY-MM */
  month: string;
  trips: number;
  km: number;
  fuel: number;
  toll: number;
  total: number;
}

/** รวมค่าใช้จ่ายรายเดือน เดือนล่าสุดก่อน */
export function monthlyTotals(list: TripRecord[]): MonthTotal[] {
  const map = new Map<string, MonthTotal>();
  for (const r of list) {
    const month = r.date.slice(0, 7);
    const m = map.get(month) ?? { month, trips: 0, km: 0, fuel: 0, toll: 0, total: 0 };
    m.trips += 1;
    m.km += r.km;
    m.fuel += r.fuel;
    m.toll += r.toll;
    m.total += r.total;
    map.set(month, m);
  }
  return [...map.values()].sort((a, b) => b.month.localeCompare(a.month));
}

const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
/** "2026-12" → "ธ.ค. 2569" */
export function thaiMonth(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return `${MONTHS[m - 1] ?? "?"} ${y + 543}`;
}
