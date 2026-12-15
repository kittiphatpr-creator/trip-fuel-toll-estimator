import { describe, expect, it } from "vitest";
import { compareSummary, mergeRoutes } from "../src/lib/routeCompare";
import type { RouteResult } from "../src/lib/types";

const r = (distanceM: number, durationS: number): RouteResult => ({ distanceM, durationS, coordinates: [] });

describe("mergeRoutes", () => {
  it("เพิ่มเส้นเลี่ยงทางด่วนต่อท้าย และติดป้ายเส้นแรกว่าเร็วที่สุด", () => {
    const m = mergeRoutes([r(98500, 4500), r(104200, 5600)], [r(112000, 6300)]);
    expect(m.map((x) => x.label)).toEqual(["เร็วที่สุด", "ทางเลือก 1", "เลี่ยงทางด่วน"]);
    expect(m[2].avoidsTolls).toBe(true);
  });
  it("เส้นเลี่ยงทางด่วนซ้ำกับทางเลือก ไม่เพิ่มซ้ำ แค่ติดป้าย", () => {
    const m = mergeRoutes([r(98500, 4500), r(104200, 5600)], [r(104500, 5650)]);
    expect(m).toHaveLength(2);
    expect(m[1]).toMatchObject({ label: "เลี่ยงทางด่วน", avoidsTolls: true });
  });
  it("เส้นเร็วที่สุดไม่ผ่านทางด่วนอยู่แล้ว / ไม่มีผลเลี่ยงทางด่วน", () => {
    expect(mergeRoutes([r(50000, 3000)], [r(50100, 3010)])[0].label).toBe("เร็วที่สุด ไม่ขึ้นทางด่วน");
    expect(mergeRoutes([r(50000, 3000)])).toHaveLength(1);
  });
});

describe("compareSummary", () => {
  const toll = { durationS: 4500, total: 261.69, tollCost: 45 };
  it("ขึ้นทางด่วนเร็วกว่าแต่แพงกว่า", () => {
    expect(compareSummary(toll, { durationS: 6300, total: 246.39, tollCost: 0 })).toBe("ขึ้นทางด่วนเร็วกว่า 30 นาที แต่จ่ายเพิ่ม 15.30 บาท");
    expect(compareSummary(toll, { durationS: 6300, total: 246.39, tollCost: 0 }, true)).toBe(
      "ขึ้นทางด่วนเร็วกว่า 30 นาทีต่อเที่ยว แต่จ่ายเพิ่ม 15.30 บาท",
    );
  });
  it("เส้นเลี่ยงอ้อมไกลจนค่าน้ำมันแพงกว่าค่าทางด่วน", () => {
    expect(compareSummary(toll, { durationS: 7000, total: 300, tollCost: 0 })).toBe(
      "ขึ้นทางด่วนเร็วกว่า 42 นาที และไม่ได้แพงกว่า เพราะเส้นเลี่ยงอ้อมไกล",
    );
  });
  it("เลี่ยงทางด่วนไม่ช้ากว่า / เส้นเร็วที่สุดไม่มีค่าทางด่วน", () => {
    expect(compareSummary(toll, { durationS: 4400, total: 240, tollCost: 0 })).toBe("เลี่ยงทางด่วนไม่ช้ากว่า และประหยัด 21.69 บาท");
    expect(compareSummary({ ...toll, tollCost: 0 }, { durationS: 6300, total: 246, tollCost: 0 })).toBeNull();
  });
});
