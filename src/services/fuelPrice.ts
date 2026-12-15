import type { FuelType } from "../lib/types";

export interface FuelPrices {
  updatedAt: string;
  source: string;
  prices: Record<FuelType, number>;
}

/** ราคาสำรอง ใช้เมื่อโหลดไฟล์ราคาไม่สำเร็จ */
export const FALLBACK_PRICES: FuelPrices = {
  updatedAt: "2026-12-10",
  source: "ราคาสำรองในโค้ด (บางจาก 10 ธ.ค. 2569)",
  prices: { G95: 38.19, G91: 37.82, E20: 29.6, DIESEL: 39.34, B20: 32.9, EV: 7.5 },
};

/** โหลดราคาจาก /fuel-prices.json (GitHub Action อัปเดตไฟล์นี้ทุกเช้าจาก API ของบางจาก) */
export async function loadFuelPrices(): Promise<FuelPrices> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}fuel-prices.json`, { cache: "no-cache" });
    if (!res.ok) throw new Error(String(res.status));
    return (await res.json()) as FuelPrices;
  } catch {
    return FALLBACK_PRICES;
  }
}
