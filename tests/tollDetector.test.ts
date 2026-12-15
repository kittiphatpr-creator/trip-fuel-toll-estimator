import { describe, expect, it } from "vitest";
import { computeTolls, detectPlazas } from "../src/lib/tollDetector";
import type { TollData } from "../src/lib/types";

// ข้อมูลสมมติสำหรับทดสอบเท่านั้น
const data: TollData = {
  version: "test",
  verified: false,
  note: "",
  plazas: [
    { id: "A", name: "ด่าน A", road: "Expressway X", system: "open", lat: 13.02, lng: 100.0, bearing: 0, fare: { car4: 50, car6: 75, car10plus: 110 } },
    { id: "A-S", name: "ด่าน A (ขาใต้)", road: "Expressway X", system: "open", lat: 13.02, lng: 100.0001, bearing: 180, fare: { car4: 50, car6: 75, car10plus: 110 } },
    { id: "M1", name: "เข้า M", road: "M-Test", system: "closed", lat: 13.05, lng: 100.0 },
    { id: "M2", name: "ออก M", road: "M-Test", system: "closed", lat: 13.09, lng: 100.0 },
    { id: "FAR", name: "ด่านไกล", road: "Expressway X", system: "open", lat: 13.05, lng: 100.01, fare: { car4: 40, car6: 60, car10plus: 90 } },
  ],
  closedFares: [{ road: "M-Test", entry: "M1", exit: "M2", fare: { car4: 45, car6: 70, car10plus: 100 } }],
  freePeriods: [{ roads: ["M-Test"], from: "2026-12-30", to: "2027-01-04", note: "ปีใหม่" }],
};

// เส้นทางวิ่งขึ้นเหนือ 3 จุด (segment ยาว ~5.5 กม.)
const northbound: [number, number][] = [
  [13.0, 100.0],
  [13.05, 100.0],
  [13.1, 100.0],
];

describe("detectPlazas", () => {
  it("เจอด่านที่อยู่กลาง segment และเรียงตามลำดับที่ผ่าน", () => {
    const ids = detectPlazas(northbound, data.plazas).map((h) => h.plaza.id);
    expect(ids).toEqual(["A", "M1", "M2"]);
  });
  it("ไม่นับด่านฝั่งตรงข้าม (bearing ต่างกัน 180°)", () => {
    const ids = detectPlazas(northbound, data.plazas).map((h) => h.plaza.id);
    expect(ids).not.toContain("A-S");
  });
  it("ขาใต้ต้องเจอ A-S แทน A", () => {
    const ids = detectPlazas([...northbound].reverse(), data.plazas).map((h) => h.plaza.id);
    expect(ids).toContain("A-S");
    expect(ids).not.toContain("A");
  });
  it("ไม่นับด่านที่ห่างเกิน threshold", () => {
    const ids = detectPlazas(northbound, data.plazas).map((h) => h.plaza.id);
    expect(ids).not.toContain("FAR");
  });
});

describe("computeTolls", () => {
  const hits = detectPlazas(northbound, data.plazas);
  it("ระบบเปิดคิดต่อด่าน + ระบบปิดคิดตามคู่เข้า–ออก", () => {
    const charges = computeTolls(hits, data, "car4");
    expect(charges.map((c) => c.amount)).toEqual([50, 45]);
    expect(charges[1].label).toBe("เข้า M → ออก M");
  });
  it("ใช้ราคาตามประเภทรถ", () => {
    const total = computeTolls(hits, data, "car6").reduce((s, c) => s + c.amount, 0);
    expect(total).toBe(145);
  });
  it("ยกเว้นค่าผ่านทางในช่วง freePeriod เฉพาะถนนที่ระบุ", () => {
    const charges = computeTolls(hits, data, "car4", "2026-12-31");
    expect(charges.find((c) => c.road === "M-Test")).toMatchObject({ amount: 0, waived: true });
    expect(charges.find((c) => c.road === "Expressway X")?.amount).toBe(50);
  });
});
