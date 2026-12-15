import { describe, expect, it } from "vitest";
import { CAR_MODELS, searchCars } from "../src/data/carModels";
import { effectiveEfficiency } from "../src/lib/efficiency";

describe("CAR_MODELS", () => {
  it("id ไม่ซ้ำ และทุกรุ่นมีแหล่งที่มา", () => {
    const ids = CAR_MODELS.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const m of CAR_MODELS) expect(m.source.url).toMatch(/^https:\/\//);
  });
  it("รถไฟฟ้าใช้เชื้อเพลิง EV และแปลง Wh/km ถูกต้อง", () => {
    const dolphin = CAR_MODELS.find((m) => m.id === "byd-dolphin-standard")!;
    expect(dolphin.fuel).toBe("EV");
    expect(dolphin.efficiency).toBe(7.9); // 1000 / 126
  });
  it("ค่า km/L อยู่ในช่วงที่สมเหตุสมผล", () => {
    for (const m of CAR_MODELS) {
      if (m.powertrain === "ev") expect(m.efficiency).toBeGreaterThan(4);
      else expect(m.efficiency).toBeGreaterThan(8);
      expect(m.efficiency).toBeLessThan(40);
    }
  });
});

describe("searchCars", () => {
  it("ค้นหาหลายคำแบบไม่สนตัวพิมพ์", () => {
    const r = searchCars("toyota HEV");
    expect(r.length).toBeGreaterThan(3);
    expect(r.every((m) => m.brand === "Toyota" && m.powertrain === "hybrid")).toBe(true);
  });
  it("คำค้นว่างคืนทุกรุ่น / ไม่เจอคืนอาร์เรย์ว่าง", () => {
    expect(searchCars("").length).toBe(CAR_MODELS.length);
    expect(searchCars("lamborghini")).toEqual([]);
  });
});

describe("effectiveEfficiency", () => {
  it("ลดตาม % เมื่อเปิดโหมดขับจริง", () => {
    expect(effectiveEfficiency(23.3, true, 15)).toBe(19.81);
    expect(effectiveEfficiency(23.3, false, 15)).toBe(23.3);
  });
  it("จำกัด % ไม่ให้ติดลบหรือมากเกินไป", () => {
    expect(effectiveEfficiency(20, true, -5)).toBe(20);
    expect(effectiveEfficiency(20, true, 90)).toBe(8);
  });
});
