import { describe, expect, it } from "vitest";
import { addTrip, loadHistory, monthlyTotals, thaiMonth, type TripRecord } from "../src/lib/history";

const rec = (p: Partial<TripRecord>): TripRecord => ({
  id: "x", date: "2026-12-10", from: "ก", to: "ข", km: 100, fuel: 200, toll: 50, total: 250, passengers: 1, roundTrip: false, ...p,
});

describe("history", () => {
  it("ทริปซ้ำวันเดียวกันแทนที่ของเดิม", () => {
    const l = addTrip(addTrip([], rec({ id: "1" })), rec({ id: "2", total: 300 }));
    expect(l).toHaveLength(1);
    expect(l[0].id).toBe("2");
  });
  it("รวมรายเดือน", () => {
    const l = [rec({ date: "2026-12-01" }), rec({ date: "2026-12-05", to: "ค" }), rec({ date: "2026-11-30" })];
    const m = monthlyTotals(l);
    expect(m[0]).toMatchObject({ month: "2026-12", trips: 2, total: 500, km: 200 });
    expect(m[1].month).toBe("2026-11");
  });
  it("ข้อมูลเสียไม่ทำให้พัง", () => {
    expect(loadHistory({ getItem: () => "{bad" })).toEqual([]);
    expect(loadHistory({ getItem: () => '[{"a":1}]' })).toEqual([]);
  });
  it("ชื่อเดือนไทย", () => {
    expect(thaiMonth("2026-12")).toBe("ธ.ค. 2569");
  });
});
