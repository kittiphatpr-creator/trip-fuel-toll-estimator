import { describe, expect, it } from "vitest";
import { railDistanceFare, transitOptions } from "../src/lib/transit";

describe("railDistanceFare", () => {
  it("คิดอัตราทีละช่วงระยะ", () => {
    expect(railDistanceFare(100, "c3")).toBeCloseTo(21.5, 5);
    expect(railDistanceFare(150, "c3")).toBeCloseTo(21.5 + 50 * 0.18, 5);
    expect(railDistanceFare(751, "c2")).toBeCloseTo(48.8 + 42 + 37.5 + 451 * 0.336, 3);
  });
});

describe("transitOptions", () => {
  it("กรุงเทพฯ–เชียงใหม่ ~751 กม. ใกล้เคียงราคาตั๋วจริง", () => {
    const o = Object.fromEntries(transitOptions(751).map((x) => [x.id, x.perPerson]));
    expect(o.train3).toBe(231);
    expect(o.train2ac).toBe(540);
    expect(o.bus).toBe(631);
  });
  it("ระยะสั้นกว่า 50 กม. ไม่เทียบ", () => {
    expect(transitOptions(30)).toEqual([]);
  });
});
