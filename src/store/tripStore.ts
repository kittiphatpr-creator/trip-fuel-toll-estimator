import { create } from "zustand";
import type { LatLng } from "../lib/geo";
import type { FuelType, RouteResult, VehicleClass } from "../lib/types";
import { CAR_MODELS, type CarModel } from "../data/carModels";
import { decodeTrip, encodeTrip, type SharedTrip } from "../lib/shareUrl";

export interface Pin {
  name: string;
  position: LatLng;
}

/** ช่องไหนถูกกรอกจากรุ่นรถ (ใช้แสดงป้าย "จากรุ่นรถ" และรู้ว่าผู้ใช้แก้เองหรือยัง) */
export interface AutoFlags {
  efficiency: boolean;
  fuelType: boolean;
  unitPrice: boolean;
  vehicleClass: boolean;
}

interface TripState {
  from: Pin | null;
  to: Pin | null;
  activePin: "from" | "to";

  modelId: string | null;
  efficiency: number; // ค่าที่ระบุ (ECO Sticker หรือกรอกเอง)
  fuelType: FuelType;
  unitPrice: number | null; // null = ใช้ราคาจากไฟล์ราคาน้ำมัน
  vehicleClass: VehicleClass;
  auto: AutoFlags;
  realWorld: boolean;
  reducePct: number;
  /** ความจุถังน้ำมัน (ลิตร) ใช้วางแผนแวะเติม */
  tankL: number;
  /** น้ำมันตอนออกเดินทาง 0–1 */
  fuelLevel: number;

  passengers: number;
  roundTrip: boolean;
  travelDate: string;
  routes: RouteResult[];
  selectedRoute: number;
  /** อยู่ในโหมดนำทาง (แผนที่เต็มจอ ติดตาม GPS) */
  navigating: boolean;
  /** มาจากลิงก์แชร์ที่เลือกเส้นเลี่ยงทางด่วน: เลือกให้หลังได้เส้นทาง แล้วล้างค่า */
  preferNoToll: boolean;

  setPin: (which: "from" | "to", pin: Pin | null) => void;
  setActivePin: (which: "from" | "to") => void;
  swap: () => void;
  selectModel: (m: CarModel | null) => void;
  /** แก้ช่องเอง: ปิดป้าย "จากรุ่นรถ" ของช่องนั้น */
  editField: <K extends keyof AutoFlags>(key: K, value: TripState[K]) => void;
  set: (patch: Partial<TripState>) => void;
}

// วันที่ตามเวลาท้องถิ่น (toISOString เป็น UTC ซึ่งช้ากว่าไทย 7 ชม.)
const today = () => new Date().toLocaleDateString("sv-SE");
const initial = CAR_MODELS[0];
const ALL_AUTO: AutoFlags = { efficiency: true, fuelType: true, unitPrice: true, vehicleClass: true };

export const useTrip = create<TripState>((set) => ({
  from: null,
  to: null,
  activePin: "from",

  modelId: initial.id,
  efficiency: initial.efficiency,
  fuelType: initial.fuel,
  unitPrice: null,
  vehicleClass: initial.vehicleClass,
  auto: ALL_AUTO,
  realWorld: true,
  reducePct: 15,
  tankL: 40,
  fuelLevel: 1,

  passengers: 1,
  roundTrip: false,
  travelDate: today(),
  routes: [],
  selectedRoute: 0,
  navigating: false,
  preferNoToll: false,

  setPin: (which, pin) =>
    set((s) => ({
      [which]: pin,
      // ตั้งต้นทางเสร็จ ให้คลิกถัดไปเป็นปลายทางอัตโนมัติ
      activePin: which === "from" && pin && !s.to ? "to" : s.activePin,
    })),
  setActivePin: (activePin) => set({ activePin }),
  swap: () => set((s) => ({ from: s.to, to: s.from })),
  selectModel: (m) =>
    set(
      m
        ? { modelId: m.id, efficiency: m.efficiency, fuelType: m.fuel, vehicleClass: m.vehicleClass, unitPrice: null, auto: ALL_AUTO }
        : { modelId: null, auto: { efficiency: false, fuelType: false, unitPrice: true, vehicleClass: false } },
    ),
  editField: (key, value) =>
    set((s) => ({
      [key]: value,
      auto: { ...s.auto, [key]: false, ...(key === "fuelType" ? { unitPrice: true } : {}) },
      ...(key === "fuelType" ? { unitPrice: null } : {}),
    })),
  set: (patch) => set(patch),
}));

/** โหลดทริปจากลิงก์แชร์ (เรียกครั้งเดียวก่อน render) */
export function applySharedTrip(search: string) {
  const t = decodeTrip(search);
  const st = useTrip.getState();
  const model = t.modelId ? CAR_MODELS.find((m) => m.id === t.modelId) : undefined;
  if (model) st.selectModel(model);
  else if (t.efficiency !== undefined) st.selectModel(null);
  const s2 = useTrip.getState();
  // ค่าที่ต่างจากรุ่นรถ = ผู้แชร์แก้เอง ให้แสดงเป็นช่องที่แก้แล้ว
  if (t.efficiency !== undefined && t.efficiency !== s2.efficiency) s2.editField("efficiency", t.efficiency);
  if (t.fuelType && t.fuelType !== useTrip.getState().fuelType) useTrip.getState().editField("fuelType", t.fuelType);
  if (t.unitPrice !== undefined) useTrip.getState().editField("unitPrice", t.unitPrice);
  if (t.vehicleClass && t.vehicleClass !== useTrip.getState().vehicleClass) useTrip.getState().editField("vehicleClass", t.vehicleClass);
  useTrip.setState({
    ...(t.from ? { from: t.from } : {}),
    ...(t.to ? { to: t.to } : {}),
    ...(t.from && !t.to ? { activePin: "to" as const } : {}),
    ...(t.passengers ? { passengers: t.passengers } : {}),
    ...(t.roundTrip ? { roundTrip: true } : {}),
    ...(t.travelDate ? { travelDate: t.travelDate } : {}),
    ...(t.realWorld !== undefined ? { realWorld: t.realWorld } : {}),
    ...(t.reducePct ? { reducePct: t.reducePct } : {}),
    preferNoToll: !!t.preferNoToll,
  });
}

/** สถานะปัจจุบันในรูปที่แชร์ได้ */
export function currentShare(): SharedTrip {
  const s = useTrip.getState();
  return {
    from: s.from ?? undefined,
    to: s.to ?? undefined,
    modelId: s.modelId ?? undefined,
    efficiency: s.efficiency,
    fuelType: s.fuelType,
    unitPrice: s.unitPrice ?? undefined,
    vehicleClass: s.vehicleClass,
    passengers: s.passengers,
    roundTrip: s.roundTrip,
    travelDate: s.travelDate,
    realWorld: s.realWorld,
    reducePct: s.reducePct,
    preferNoToll: !!s.routes[s.selectedRoute]?.avoidsTolls,
  };
}

/** ลิงก์เต็มของทริปนี้ */
export function shareUrl(): string {
  const q = encodeTrip(currentShare());
  return `${location.origin}${location.pathname}${q ? `?${q}` : ""}`;
}
