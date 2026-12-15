import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { localTitle, searchLocal, toPlace, type LocalPlace } from "../src/services/localPlaces";

const places = (JSON.parse(readFileSync("public/places-th.json", "utf-8")) as { places: LocalPlace[] }).places;

describe("places-th.json", () => {
  it("มีจังหวัด 77 และอำเภอ/เขต 928 พิกัดอยู่ในประเทศไทย", () => {
    expect(places.filter((p) => p.t === "p")).toHaveLength(77);
    expect(places.filter((p) => p.t === "d")).toHaveLength(928);
    for (const p of places) {
      expect(p.lat).toBeGreaterThan(5.5);
      expect(p.lat).toBeLessThan(20.6);
      expect(p.lon).toBeGreaterThan(97.3);
      expect(p.lon).toBeLessThan(105.7);
    }
  });
});

describe("searchLocal", () => {
  it('พิมพ์ไม่ครบ "กาฬสิ" ก็เจอจังหวัดกาฬสินธุ์เป็นอันดับแรก ตามด้วยอำเภอเมือง', () => {
    const r = searchLocal("กาฬสิ", places);
    expect(r[0]).toMatchObject({ t: "p", n: "กาฬสินธุ์" });
    expect(r.map(localTitle)).toContain("อำเภอเมืองกาฬสินธุ์");
  });
  it("ค้นด้วยภาษาอังกฤษและตัดคำนำหน้า จังหวัด/อำเภอ ได้", () => {
    expect(searchLocal("kalasin", places)[0].n).toBe("กาฬสินธุ์");
    expect(searchLocal("จังหวัดเชียงใหม่", places)[0].n).toBe("เชียงใหม่");
    expect(searchLocal("อำเภอหัวหิน", places)[0]).toMatchObject({ t: "d", n: "หัวหิน" });
  });
  it("กรุงเทพฯ ใช้คำว่าเขต และจำกัดจำนวนผลลัพธ์", () => {
    const bkk = places.find((p) => p.t === "d" && p.p === "กรุงเทพมหานคร")!;
    expect(localTitle(bkk).startsWith("เขต")).toBe(true);
    expect(toPlace(bkk).subtitle).toBe("กรุงเทพมหานคร");
    expect(searchLocal("เมือง", places, 4)).toHaveLength(4);
    expect(searchLocal("", places)).toEqual([]);
  });
});

import { nearestLabel } from "../src/services/localPlaces";
describe("nearestLabel", () => {
  it("ตั้งชื่อจุดที่คลิกจากอำเภอที่ใกล้ที่สุด", () => {
    const muang = places.find((p) => p.n === "เมืองกาฬสินธุ์")!;
    expect(nearestLabel(muang.lat + 0.01, muang.lon, places)).toBe("ใกล้อำเภอเมืองกาฬสินธุ์ จ.กาฬสินธุ์");
  });
  it("กรุงเทพฯ ใช้ชื่อเขต และจุดกลางทะเลไม่มีชื่อ", () => {
    expect(nearestLabel(13.7466, 100.5393, places)).toMatch(/^ใกล้เขต.+ กรุงเทพฯ$/);
    expect(nearestLabel(10.5, 104.5, places)).toBeNull();
  });
});
