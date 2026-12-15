import { describe, expect, it } from "vitest";
import { calculateCost } from "../src/lib/costCalculator";

const toll = (amount: number) => ({ road: "x", label: "x", plazaIds: [], amount, waived: false });

describe("calculateCost", () => {
  it("คำนวณค่าน้ำมัน ค่าทางด่วน และยอดหารต่อคน", () => {
    // 150 กม. / 15 km/L = 10 ลิตร × 40 บาท = 400 บาท + ทางด่วน 100 = 500 / 4 คน = 125
    const r = calculateCost({ distanceKm: 150, efficiency: 15, fuelType: "G95", unitPrice: 40, tolls: [toll(50), toll(50)], passengers: 4, roundTrip: false });
    expect(r).toMatchObject({ energyUsed: 10, energyUnit: "L", fuelCost: 400, tollCost: 100, total: 500, perPerson: 125 });
  });
  it("ไป–กลับ คูณ 2 ทั้งค่าน้ำมันและค่าทางด่วน", () => {
    const r = calculateCost({ distanceKm: 150, efficiency: 15, fuelType: "G95", unitPrice: 40, tolls: [toll(100)], passengers: 1, roundTrip: true });
    expect(r.total).toBe(1000);
    expect(r.distanceKm).toBe(300);
  });
  it("EV ใช้หน่วย kWh", () => {
    const r = calculateCost({ distanceKm: 120, efficiency: 6, fuelType: "EV", unitPrice: 7.5, tolls: [], passengers: 2, roundTrip: false });
    expect(r).toMatchObject({ energyUsed: 20, energyUnit: "kWh", fuelCost: 150, perPerson: 75 });
  });
  it("ปฏิเสธค่าที่ไม่ถูกต้อง", () => {
    const base = { distanceKm: 10, efficiency: 10, fuelType: "G95" as const, unitPrice: 40, tolls: [], passengers: 1, roundTrip: false };
    expect(() => calculateCost({ ...base, efficiency: 0 })).toThrow();
    expect(() => calculateCost({ ...base, passengers: 0 })).toThrow();
  });
});
