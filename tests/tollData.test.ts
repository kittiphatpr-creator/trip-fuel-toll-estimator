import { describe, expect, it } from "vitest";
import tollJson from "../src/data/tolls.json";
import { computeTolls, detectPlazas, fareOn } from "../src/lib/tollDetector";
import type { TollData, TollPlaza } from "../src/lib/types";

const data = tollJson as TollData;
const byName = (name: string) => data.plazas.filter((p) => p.name === name);
const one = (name: string): TollPlaza => {
  const p = byName(name)[0];
  if (!p) throw new Error(`ไม่มีด่าน ${name}`);
  return p;
};

describe("ข้อมูลด่านจริง (tolls.json)", () => {
  it("ครอบคลุม 8 สายทาง พิกัดอยู่ในกรุงเทพฯ–ชลบุรี และทุกด่านมีรหัส OSM", () => {
    expect(data.verified).toBe(true);
    expect(data.coverage).toHaveLength(8);
    for (const p of data.plazas) {
      expect(p.lat).toBeGreaterThan(12.6);
      expect(p.lat).toBeLessThan(14.3);
      expect(p.osmId).toBeGreaterThan(0);
      if (p.system === "open") expect(p.fare?.car4).toBeGreaterThan(0);
    }
  });
  it("ราคาตามตาราง กทพ.", () => {
    expect(one("ด่านดินแดง").fare).toEqual({ car4: 50, car6: 75, car10plus: 110 });
    expect(one("ด่านบางจาก").fare?.car4).toBe(5);
    expect(one("ด่านพระราม 9").fare?.car4).toBe(25);
    expect(one("ด่านจตุโชติ").fare?.car4).toBe(45);
    expect(one("ด่านบางปะอิน (ขาเข้า)").fare?.car4).toBe(55);
  });
});

describe("ราคาเปลี่ยนตามวันเดินทาง (ประจิมรัถยา 15 ธ.ค. 2569)", () => {
  const p = one("ด่านตลิ่งชัน");
  it("ก่อนวันที่ 15 ราคาเดิม, ตั้งแต่วันที่ 15 ราคาใหม่", () => {
    expect(fareOn(p, "car4", "2026-12-14")).toBe(65);
    expect(fareOn(p, "car4", "2026-12-15")).toBe(80);
    expect(fareOn(p, "car10plus", "2027-01-20")).toBe(185);
    expect(fareOn(p, "car4")).toBe(65);
  });
});

describe("จับคู่ด่านด้วยรหัส node ของ OSM", () => {
  const dd = one("ด่านดินแดง");
  const route: [number, number][] = [
    [dd.lat - 0.002, dd.lng],
    [dd.lat, dd.lng],
    [dd.lat + 0.002, dd.lng],
  ];
  it("node ของด่านอยู่บนเส้นทาง = ผ่านด่าน", () => {
    const hits = detectPlazas(route, data.plazas, {}, [1, dd.osmId!, 2]);
    expect(hits.map((h) => h.plaza.name)).toEqual(["ด่านดินแดง"]);
    expect(hits[0].byNode).toBe(true);
  });
  it("ถนนด้านล่างที่ลอดใต้ด่านพอดี แต่ไม่ได้ผ่าน node ของด่าน = ไม่นับ", () => {
    expect(detectPlazas(route, data.plazas, {}, [1, 2, 3])).toEqual([]);
    // ถ้าไม่มีรหัส node จะวัดจากระยะ ซึ่งนับผิด: นี่คือเหตุผลที่ต้องใช้รหัส node
    expect(detectPlazas(route, data.plazas, { thresholdM: 40 }).length).toBeGreaterThan(0);
  });
  it("ด่านเดียวกันหลาย node (ลาดกระบัง 4 node) นับครั้งเดียว", () => {
    const lk = byName("ด่านลาดกระบัง");
    expect(lk.length).toBeGreaterThan(1);
    const r: [number, number][] = lk.map((p) => [p.lat, p.lng]);
    const hits = detectPlazas(r, data.plazas, {}, lk.map((p) => p.osmId!));
    expect(hits).toHaveLength(1);
  });
});

describe("ระบบตามระยะทาง", () => {
  it("บูรพาวิถี บางนา กม.6 → ชลบุรี ใช้ราคาในตาราง 80 บาท", () => {
    const a = one("ด่านบางนา กม.6 (ขาออก)");
    const b = one("ด่านชลบุรี");
    const route: [number, number][] = [
      [a.lat, a.lng],
      [b.lat, b.lng],
    ];
    const charges = computeTolls(detectPlazas(route, data.plazas, {}, [a.osmId!, b.osmId!]), data, "car4", "2026-12-20");
    expect(charges).toHaveLength(1);
    expect(charges[0]).toMatchObject({ road: "บูรพาวิถี", amount: 80 });
    expect(charges[0].estimated).toBeFalsy();
  });
  it("M7 ทับช้าง → พัทยา ไม่มีในตาราง ประมาณจากระยะทาง ปัดทีละ 5 บาท ไม่เกินค่าสูงสุด", () => {
    const a = one("ด่านทับช้าง");
    const b = one("ด่านทางหลวงพิเศษพัทยา");
    const route: [number, number][] = [
      [a.lat, a.lng],
      [b.lat, b.lng],
    ];
    const [c] = computeTolls(detectPlazas(route, data.plazas, {}, [a.osmId!, b.osmId!]), data, "car4", "2026-12-20");
    expect(c.road).toBe("M7");
    expect(c.estimated).toBe(true);
    expect(c.amount % 5).toBe(0);
    expect(c.amount).toBeGreaterThanOrEqual(80);
    expect(c.amount).toBeLessThanOrEqual(130);
  });
  it("ช่วงปีใหม่ M7 ฟรี", () => {
    const a = one("ด่านทับช้าง");
    const b = one("ด่านทางหลวงพิเศษพัทยา");
    const [c] = computeTolls(detectPlazas([[a.lat, a.lng], [b.lat, b.lng]], data.plazas, {}, [a.osmId!, b.osmId!]), data, "car4", "2027-01-01");
    expect(c).toMatchObject({ amount: 0, waived: true, estimated: false });
  });
});

describe("M7 คิดจากระยะที่วิ่งบนถนนรหัส 7 จริง", () => {
  it("สยาม → พัทยา (ข้อมูลจาก OSRM จริง: ถนนรหัส 7 รวม 126 กม., จับด่านได้แค่ลาดกระบัง) ≈ 105 บาท", () => {
    const lk = one("ด่านลาดกระบัง");
    const hits = detectPlazas([[lk.lat, lk.lng], [lk.lat - 0.01, lk.lng]], data.plazas, {}, [lk.osmId!, 0]);
    const steps = [
      { type: "depart", name: "ทางพิเศษศรีรัช", location: [13.75, 100.56] as [number, number], distanceM: 8000 },
      { type: "merge", name: "ถนนกรุงเทพฯ-ชลบุรี", ref: "7", location: [13.7, 100.7] as [number, number], distanceM: 79000 },
      { type: "continue", name: "ชลบุรี-พัทยา", ref: "7", location: [13.3, 101.0] as [number, number], distanceM: 47000 },
      { type: "off ramp", name: "ถนนสุขุมวิท", ref: "3;36", location: [12.95, 100.93] as [number, number], distanceM: 3000 },
    ];
    const [c] = computeTolls(hits, data, "car4", "2026-12-20", steps);
    expect(c.road).toBe("M7");
    expect(c.estimated).toBe(true);
    expect(c.amount).toBe(105); // 126 × 0.83 = 104.6 → ปัดเป็น 105
  });
});
