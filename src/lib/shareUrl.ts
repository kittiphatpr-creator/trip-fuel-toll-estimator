import type { LatLng } from "./geo";
import type { FuelType, VehicleClass } from "./types";

/**
 * ลิงก์แชร์ทริป: เก็บสถานะทั้งหมดใน query string ไม่ต้องมีฐานข้อมูล
 * ตัวอย่าง: ?f=13.75,100.50&fn=สยาม&t=16.43,103.51&tn=กาฬสินธุ์&car=toyota-yaris-ativ-12-2026&eff=23.3&fuel=G91&pax=4&d=2026-12-31&rw=15&r=nt
 */
export interface SharedPin {
  name: string;
  position: LatLng;
}

export interface SharedTrip {
  from?: SharedPin;
  to?: SharedPin;
  modelId?: string;
  efficiency?: number;
  fuelType?: FuelType;
  unitPrice?: number; // มีเฉพาะเมื่อผู้ใช้แก้ราคาเอง
  vehicleClass?: VehicleClass;
  passengers?: number;
  roundTrip?: boolean;
  travelDate?: string;
  realWorld?: boolean;
  reducePct?: number;
  preferNoToll?: boolean;
}

const FUELS: FuelType[] = ["G95", "G91", "E20", "DIESEL", "B20", "EV"];
const CLASSES: VehicleClass[] = ["car4", "car6", "car10plus"];
const PCTS = [10, 15, 20, 25];
const MAX_NAME = 80;

const fmt = (n: number, d = 5) => String(Math.round(n * 10 ** d) / 10 ** d);

export function encodeTrip(t: SharedTrip): string {
  const p = new URLSearchParams();
  if (t.from) {
    p.set("f", `${fmt(t.from.position[0])},${fmt(t.from.position[1])}`);
    p.set("fn", t.from.name.slice(0, MAX_NAME));
  }
  if (t.to) {
    p.set("t", `${fmt(t.to.position[0])},${fmt(t.to.position[1])}`);
    p.set("tn", t.to.name.slice(0, MAX_NAME));
  }
  if (t.modelId) p.set("car", t.modelId);
  if (t.efficiency !== undefined) p.set("eff", fmt(t.efficiency, 2));
  if (t.fuelType) p.set("fuel", t.fuelType);
  if (t.unitPrice !== undefined) p.set("price", fmt(t.unitPrice, 2));
  if (t.vehicleClass && t.vehicleClass !== "car4") p.set("cls", t.vehicleClass);
  if (t.passengers && t.passengers > 1) p.set("pax", String(t.passengers));
  if (t.roundTrip) p.set("rt", "1");
  if (t.travelDate) p.set("d", t.travelDate);
  if (t.realWorld !== undefined) p.set("rw", t.realWorld ? String(t.reducePct ?? 15) : "0");
  if (t.preferNoToll) p.set("r", "nt");
  return p.toString();
}

function parsePin(coord: string | null, name: string | null): SharedPin | undefined {
  if (!coord) return undefined;
  const [lat, lng] = coord.split(",").map(Number);
  // รับเฉพาะพิกัดในกรอบประเทศไทยและใกล้เคียง กันลิงก์ที่ถูกแก้มั่ว
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 4 || lat > 22 || lng < 96 || lng > 107) return undefined;
  const clean = (name ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, MAX_NAME);
  return { name: clean || "จุดบนแผนที่", position: [lat, lng] };
}

function num(v: string | null, min: number, max: number): number | undefined {
  if (v === null || v.trim() === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
}

/** อ่านลิงก์แชร์: ค่าที่ผิดรูปแบบหรือเกินขอบเขตจะถูกข้ามไป ไม่ทำให้หน้าเว็บพัง */
export function decodeTrip(search: string): SharedTrip {
  const p = new URLSearchParams(search);
  const t: SharedTrip = {};
  const from = parsePin(p.get("f"), p.get("fn"));
  const to = parsePin(p.get("t"), p.get("tn"));
  if (from) t.from = from;
  if (to) t.to = to;
  const car = p.get("car");
  if (car && /^[a-z0-9-]{1,60}$/.test(car)) t.modelId = car;
  const eff = num(p.get("eff"), 1, 60);
  if (eff !== undefined) t.efficiency = eff;
  const fuel = p.get("fuel") as FuelType | null;
  if (fuel && FUELS.includes(fuel)) t.fuelType = fuel;
  const price = num(p.get("price"), 0, 500);
  if (price !== undefined) t.unitPrice = price;
  const cls = p.get("cls") as VehicleClass | null;
  if (cls && CLASSES.includes(cls)) t.vehicleClass = cls;
  const pax = num(p.get("pax"), 1, 10);
  if (pax !== undefined) t.passengers = Math.round(pax);
  if (p.get("rt") === "1") t.roundTrip = true;
  const d = p.get("d");
  if (d && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d))) t.travelDate = d;
  const rw = p.get("rw");
  if (rw === "0") t.realWorld = false;
  else if (rw && PCTS.includes(Number(rw))) {
    t.realWorld = true;
    t.reducePct = Number(rw);
  }
  if (p.get("r") === "nt") t.preferNoToll = true;
  return t;
}

/** ข้อความที่แนบไปกับลิงก์ตอนแชร์ */
export function shareText(fromName: string, toName: string, perPerson: string, total: string, passengers: number): string {
  const money = passengers > 1 ? `คนละ ${perPerson} บาท (รวม ${total} บาท หาร ${passengers} คน)` : `ประมาณ ${total} บาท`;
  return `ทริป ${fromName} → ${toName}: ค่าน้ำมันและค่าทางด่วน${money}`;
}
