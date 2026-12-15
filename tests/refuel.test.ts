import { describe, expect, it } from "vitest";
import { pointAtKm, refuelPlan } from "../src/lib/refuel";

describe("refuelPlan", () => {
  it("น้ำมันเต็มถัง ระยะสั้น ไม่ต้องเติม", () => {
    const p = refuelPlan(300, 40, 1, 14)!;
    expect(p.rangeKm).toBeCloseTo(476, 0);
    expect(p.stopsKm).toEqual([]);
  });
  it("น้ำมันครึ่งถัง ไปเชียงใหม่ ต้องเติม", () => {
    const p = refuelPlan(700, 40, 0.5, 14)!;
    expect(p.rangeKm).toBeCloseTo(196, 0);
    expect(p.stopsKm[0]).toBe(176);
    expect(p.stopsKm.length).toBe(2);
  });
  it("ค่าไม่ถูกต้องคืน null", () => {
    expect(refuelPlan(100, 0, 1, 14)).toBeNull();
  });
});

describe("pointAtKm", () => {
  const line: [number, number][] = [[0, 0], [0, 1]]; // ~111 กม.
  it("หาจุดกลางทาง", () => {
    const p = pointAtKm(line, 55.6)!;
    expect(p[1]).toBeCloseTo(0.5, 1);
  });
  it("ขากลับใช้ตำแหน่งย้อน", () => {
    const p = pointAtKm(line, 111.2 + 27.8)!;
    expect(p[1]).toBeCloseTo(0.75, 1);
  });
});
