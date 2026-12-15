import type { FuelType, VehicleClass } from "../lib/types";

/**
 * รุ่นรถพร้อมอัตราสิ้นเปลืองตาม ECO Sticker (ค่ารวม Combined)
 * - รายชื่อรุ่นอ้างอิงโครงสร้างจาก checkraka.com (แบรนด์ → รุ่น → รุ่นย่อย/ปี)
 *   แต่ checkraka ไม่มีอัตราสิ้นเปลือง จึงใช้ค่า ECO Sticker จากแหล่งใน `source`
 * - รถน้ำมัน: km/L, รถไฟฟ้า: km/kWh (แปลงจาก Wh/km: 1000 / Wh)
 * - ใส่เฉพาะรุ่นที่แหล่งข้อมูลระบุตัวเลขชัดเจน ไม่ใส่ค่าประมาณ
 * - ค่าทางการตรวจได้ที่ https://car.ecosticker.go.th
 */
export type Powertrain = "petrol" | "diesel" | "hybrid" | "ev";

export interface CarModel {
  id: string;
  brand: string;
  model: string;
  variant: string;
  year?: number;
  powertrain: Powertrain;
  efficiency: number;
  fuel: FuelType; // เชื้อเพลิงที่แนะนำ (เปลี่ยนเองได้ในฟอร์ม)
  vehicleClass: VehicleClass;
  source: { name: string; url: string };
}

const TALATA = { name: "Talata (รวมค่า ECO Sticker)", url: "https://talata.co.th/en/articles/fuel-efficient-cars" };
const car250 = (path: string) => ({ name: "car250 (ECO Sticker)", url: `https://www.car250.com/${path}` });
const SEAL = { name: "ecar24hr (ECO Sticker BYD Seal)", url: "https://www.ecar24hr.com/evcar/byd/seal/" };
const DOLPHIN = { name: "ecar24hr (ECO Sticker BYD Dolphin)", url: "https://www.ecar24hr.com/ev-car/byd/dolphin-news/eco-sticker-byd-dolphin/2023/" };
const whToKmPerKwh = (wh: number) => Math.round((1000 / wh) * 10) / 10;

const c = (m: Omit<CarModel, "vehicleClass"> & { vehicleClass?: VehicleClass }): CarModel => ({ vehicleClass: "car4", ...m });

export const CAR_MODELS: CarModel[] = [
  // ---- อีโคคาร์ / เก๋ง น้ำมัน ----
  c({ id: "toyota-yaris-ativ-12-2026", brand: "Toyota", model: "Yaris Ativ", variant: "1.2", year: 2026, powertrain: "petrol", efficiency: 23.3, fuel: "G91", source: TALATA }),
  c({ id: "nissan-almera-10t-2025", brand: "Nissan", model: "Almera", variant: "1.0 Turbo", year: 2025, powertrain: "petrol", efficiency: 23.3, fuel: "G91", source: TALATA }),
  c({ id: "honda-city-10t-2027", brand: "Honda", model: "City", variant: "1.0 Turbo", year: 2027, powertrain: "petrol", efficiency: 22.7, fuel: "G95", source: TALATA }),
  c({ id: "mazda-2-15xd-2025", brand: "Mazda", model: "Mazda2", variant: "1.5 XD (ดีเซล)", year: 2025, powertrain: "diesel", efficiency: 26.3, fuel: "DIESEL", source: TALATA }),
  c({ id: "mazda-2-13", brand: "Mazda", model: "Mazda2", variant: "1.3 เบนซิน", powertrain: "petrol", efficiency: 23.3, fuel: "G91", source: { name: "one2car (ECO Sticker)", url: "https://www.one2car.com/en/news/which-used-fuel-efficient-car-is-interesting-cs-141169/141169" } }),
  c({ id: "mitsubishi-attrage-2026", brand: "Mitsubishi", model: "Attrage", variant: "1.2", year: 2026, powertrain: "petrol", efficiency: 20.8, fuel: "G91", source: TALATA }),

  // ---- เก๋ง / แฮทช์แบ็ก ไฮบริด ----
  c({ id: "toyota-yaris-ativ-hev-2025", brand: "Toyota", model: "Yaris Ativ", variant: "HEV", year: 2025, powertrain: "hybrid", efficiency: 27.8, fuel: "G91", source: TALATA }),
  c({ id: "honda-city-ehev-2027", brand: "Honda", model: "City", variant: "e:HEV", year: 2027, powertrain: "hybrid", efficiency: 27.8, fuel: "G95", source: TALATA }),
  c({ id: "toyota-camry-hev-2024", brand: "Toyota", model: "Camry", variant: "HEV", year: 2024, powertrain: "hybrid", efficiency: 25.0, fuel: "G95", source: TALATA }),
  c({ id: "toyota-altis-hev", brand: "Toyota", model: "Corolla Altis", variant: "HEV", powertrain: "hybrid", efficiency: 23.8, fuel: "G95", source: TALATA }),
  c({ id: "honda-civic-ehev-2027", brand: "Honda", model: "Civic", variant: "e:HEV", year: 2027, powertrain: "hybrid", efficiency: 23.3, fuel: "G95", source: TALATA }),
  c({ id: "mg-3-hybrid-2024", brand: "MG", model: "MG3", variant: "Hybrid+", year: 2024, powertrain: "hybrid", efficiency: 26.3, fuel: "G95", source: TALATA }),

  // ---- SUV ----
  c({ id: "toyota-yaris-cross-hev-2025", brand: "Toyota", model: "Yaris Cross", variant: "HEV", year: 2025, powertrain: "hybrid", efficiency: 26.3, fuel: "G91", source: TALATA }),
  c({ id: "honda-hrv-ehev-2026", brand: "Honda", model: "HR-V", variant: "e:HEV", year: 2026, powertrain: "hybrid", efficiency: 24.4, fuel: "G95", source: TALATA }),
  c({ id: "mg-vs-hev-2024", brand: "MG", model: "VS", variant: "HEV", year: 2024, powertrain: "hybrid", efficiency: 24.4, fuel: "G95", source: TALATA }),
  c({ id: "toyota-corolla-cross-hev-2026", brand: "Toyota", model: "Corolla Cross", variant: "HEV 1.8", year: 2026, powertrain: "hybrid", efficiency: 23.8, fuel: "G95", source: TALATA }),
  c({ id: "nissan-kicks-epower-2026", brand: "Nissan", model: "Kicks", variant: "e-Power", year: 2026, powertrain: "hybrid", efficiency: 22.7, fuel: "G95", source: TALATA }),
  c({ id: "haval-h6-hev", brand: "Haval", model: "H6", variant: "HEV", powertrain: "hybrid", efficiency: 19.2, fuel: "G95", source: TALATA }),
  c({ id: "honda-crv-ehev", brand: "Honda", model: "CR-V", variant: "e:HEV", powertrain: "hybrid", efficiency: 19.2, fuel: "G95", source: TALATA }),
  c({ id: "toyota-fortuner-24-legender-4wd", brand: "Toyota", model: "Fortuner", variant: "2.4 Legender 4WD", year: 2020, powertrain: "diesel", efficiency: 13.8, fuel: "DIESEL", source: car250("toyota-forutner-2-4-legender-4wd-eco-sticker-2020.html") }),

  // ---- 7 ที่นั่ง ----
  c({ id: "toyota-innova-zenix-hev-2025", brand: "Toyota", model: "Innova Zenix", variant: "HEV 2.0", year: 2025, powertrain: "hybrid", efficiency: 20.8, fuel: "G95", source: TALATA }),
  c({ id: "mitsubishi-xpander-hev-2026", brand: "Mitsubishi", model: "Xpander", variant: "HEV 1.6", year: 2026, powertrain: "hybrid", efficiency: 20.8, fuel: "G91", source: TALATA }),
  c({ id: "mitsubishi-xpander-hev-2025", brand: "Mitsubishi", model: "Xpander", variant: "HEV", year: 2025, powertrain: "hybrid", efficiency: 19.2, fuel: "G91", source: car250("mitsubishi-xpander-hev-eco.html") }),

  // ---- กระบะ ----
  c({ id: "isuzu-dmax-22-2026", brand: "Isuzu", model: "D-Max", variant: "2.2 Ddi", year: 2026, powertrain: "diesel", efficiency: 15.9, fuel: "DIESEL", source: TALATA }),
  c({ id: "isuzu-dmax-19-mhev-2024", brand: "Isuzu", model: "D-Max", variant: "1.9 Ddi Mild Hybrid", year: 2024, powertrain: "diesel", efficiency: 15.6, fuel: "DIESEL", source: TALATA }),
  c({ id: "toyota-revo-rocco-28-4wd", brand: "Toyota", model: "Hilux Revo", variant: "Rocco 2.8 4WD AT", powertrain: "diesel", efficiency: 13.5, fuel: "DIESEL", source: car250("?p=109248") }),
  c({ id: "mitsubishi-triton-athlete-2wd", brand: "Mitsubishi", model: "Triton", variant: "Athlete 2.4 Bi-Turbo 2WD", powertrain: "diesel", efficiency: 13.7, fuel: "DIESEL", source: car250("mitsubishi-triton-athlete-eco-sticker.html") }),
  c({ id: "mitsubishi-triton-athlete-4wd", brand: "Mitsubishi", model: "Triton", variant: "Athlete 2.4 Bi-Turbo 4WD", powertrain: "diesel", efficiency: 13.3, fuel: "DIESEL", source: car250("mitsubishi-triton-athlete-eco-sticker.html") }),

  // ---- รถไฟฟ้า (ECO Sticker เป็น Wh/km) ----
  c({ id: "byd-dolphin-standard", brand: "BYD", model: "Dolphin", variant: "Standard Range", powertrain: "ev", efficiency: whToKmPerKwh(126), fuel: "EV", source: DOLPHIN }),
  c({ id: "byd-dolphin-extended", brand: "BYD", model: "Dolphin", variant: "Extended Range", powertrain: "ev", efficiency: whToKmPerKwh(142), fuel: "EV", source: DOLPHIN }),
  c({ id: "byd-seal-dynamic", brand: "BYD", model: "Seal", variant: "Dynamic RWD", powertrain: "ev", efficiency: whToKmPerKwh(138), fuel: "EV", source: SEAL }),
  c({ id: "byd-seal-premium", brand: "BYD", model: "Seal", variant: "Premium RWD", powertrain: "ev", efficiency: whToKmPerKwh(146), fuel: "EV", source: SEAL }),
  c({ id: "byd-seal-awd", brand: "BYD", model: "Seal", variant: "AWD Performance", powertrain: "ev", efficiency: whToKmPerKwh(164), fuel: "EV", source: SEAL }),
];

export const carLabel = (m: CarModel) => `${m.brand} ${m.model} ${m.variant}${m.year ? ` (${m.year})` : ""}`;

/** ค้นหาแบบไม่สนตัวพิมพ์ ทุกคำต้องเจอ เช่น "toyota hev" */
export function searchCars(query: string, list: CarModel[] = CAR_MODELS): CarModel[] {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return list;
  return list.filter((m) => {
    const hay = `${carLabel(m)} ${m.powertrain}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}
