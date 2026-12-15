import { describe, expect, it } from "vitest";
import {
  arrowAngle,
  cumulative,
  formatDistance,
  isOffRoute,
  locateOnRoute,
  nextStepIndex,
  stepPositions,
  thaiInstruction,
  type RouteStep,
} from "../src/lib/navigation";
import { haversine } from "../src/lib/geo";

// เส้นทางรูปตัว L: ขึ้นเหนือ ~1.1 กม. แล้วเลี้ยวขวาไปทางตะวันออก ~1.1 กม.
const route: [number, number][] = [
  [13.0, 100.0],
  [13.005, 100.0],
  [13.01, 100.0],
  [13.01, 100.005],
  [13.01, 100.01],
];
const cum = cumulative(route);

describe("cumulative", () => {
  it("ระยะสะสมเพิ่มขึ้นเรื่อย ๆ และจุดสุดท้ายเท่ากับความยาวทั้งเส้น", () => {
    expect(cum[0]).toBe(0);
    expect(cum[4]).toBeCloseTo(haversine(route[0], route[2]) + haversine(route[2], route[4]), 3);
  });
});

describe("locateOnRoute", () => {
  it("จุดกลาง segment แรก ได้ระยะประมาณครึ่งหนึ่งของ segment", () => {
    const p = locateOnRoute([13.0025, 100.0], route, cum);
    expect(p.alongM).toBeCloseTo(cum[1] / 2, -1);
    expect(p.offsetM).toBeLessThan(1);
  });
  it("จุดที่ห่างจากเส้นทาง 0.001° (~108 ม.) ได้ offset ถูกต้อง", () => {
    const p = locateOnRoute([13.01 + 0.001, 100.0075], route, cum);
    expect(p.offsetM).toBeCloseTo(111, -1);
    expect(p.segment).toBe(3);
  });
  it("ใช้ hint ค้นใกล้ ๆ ได้ผลเดียวกับค้นทั้งเส้น", () => {
    const full = locateOnRoute([13.01, 100.003], route, cum);
    const hinted = locateOnRoute([13.01, 100.003], route, cum, 2);
    expect(hinted.alongM).toBeCloseTo(full.alongM, 3);
  });
});

describe("isOffRoute", () => {
  it("ใช้ค่าที่มากกว่าระหว่าง 50 ม. กับ 1.5 เท่าของความคลาดเคลื่อน", () => {
    expect(isOffRoute(40, 10)).toBe(false);
    expect(isOffRoute(60, 10)).toBe(true);
    expect(isOffRoute(60, 50)).toBe(false); // GPS คลาด 50 ม. → ต้องห่างเกิน 75 ม.
  });
});

describe("steps", () => {
  const steps: RouteStep[] = [
    { type: "depart", name: "ถนนหนึ่ง", location: route[0], distanceM: 1100 },
    { type: "turn", modifier: "right", name: "ถนนสอง", location: route[2], distanceM: 1100 },
    { type: "arrive", name: "", location: route[4], distanceM: 0 },
  ];
  const along = stepPositions(steps, route, cum);
  it("ตำแหน่งจุดเลี้ยวบนเส้นทาง", () => {
    expect(along[0]).toBe(0);
    expect(along[1]).toBeCloseTo(cum[2], 0);
  });
  it("ขั้นตอนถัดไปเปลี่ยนเมื่อผ่านจุดเลี้ยว", () => {
    expect(nextStepIndex(along, 100)).toBe(1);
    expect(nextStepIndex(along, cum[2] + 20)).toBe(2);
  });
});

describe("thaiInstruction", () => {
  it("แปลงคำสั่งหลักเป็นภาษาไทย", () => {
    expect(thaiInstruction({ type: "turn", modifier: "left", name: "ถนนพหลโยธิน" })).toBe("เลี้ยวซ้าย เข้าถนนพหลโยธิน");
    expect(thaiInstruction({ type: "roundabout", modifier: "right", name: "", exit: 2 })).toBe("เข้าวงเวียน ออกทางออกที่ 2");
    expect(thaiInstruction({ type: "fork", modifier: "slight right", name: "" })).toBe("ชิดขวาที่ทางแยก");
    expect(thaiInstruction({ type: "new name", modifier: "straight", name: "" })).toBe("ไปต่อ ตามเส้นทาง");
    expect(thaiInstruction({ type: "depart", name: "ถนนมิตรภาพ" })).toBe("ออกเดินทางไปตามถนนมิตรภาพ");
    expect(thaiInstruction({ type: "arrive", name: "" })).toBe("ถึงปลายทาง");
  });
  it("มุมลูกศร และรูปแบบระยะ", () => {
    expect(arrowAngle("right")).toBe(90);
    expect(arrowAngle("slight left")).toBe(-45);
    expect(arrowAngle(undefined)).toBe(0);
    expect(formatDistance(347)).toBe("350 ม.");
    expect(formatDistance(1234)).toBe("1.2 กม.");
    expect(formatDistance(25600)).toBe("26 กม.");
  });
});
