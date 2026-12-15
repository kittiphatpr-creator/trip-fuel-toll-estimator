import { describe, expect, it } from "vitest";
import { nextAnnouncement, spokenDistance, startAnnouncement } from "../src/lib/voice";
import type { RouteStep } from "../src/lib/navigation";

const turn: RouteStep = { type: "turn", modifier: "right", name: "ถนนสุขุมวิท", location: [13.76, 100.5], distanceM: 1000 };
const arrive: RouteStep = { type: "arrive", name: "", location: [13.76, 100.51], distanceM: 0 };

describe("spokenDistance", () => {
  it("ปัดระยะให้ฟังง่าย", () => {
    expect(spokenDistance(1040)).toBe("1 กิโลเมตร");
    expect(spokenDistance(1480)).toBe("1.5 กิโลเมตร");
    expect(spokenDistance(310)).toBe("300 เมตร");
    expect(spokenDistance(140)).toBe("150 เมตร");
    expect(spokenDistance(20)).toBe("50 เมตร");
  });
});

describe("nextAnnouncement", () => {
  it("พูดสามช่วงตามระยะ และไม่พูดซ้ำ", () => {
    const spoken = new Set<string>();
    const say = (d: number) => {
      const a = nextAnnouncement(1, turn, d, spoken);
      if (a) spoken.add(a.key);
      return a?.text ?? null;
    };
    expect(say(1500)).toBeNull(); // ยังไกลเกิน
    expect(say(1000)).toBe("อีก 1 กิโลเมตร เลี้ยวขวา เข้าถนนสุขุมวิท");
    expect(say(900)).toBeNull(); // พูดช่วงนี้แล้ว
    expect(say(500)).toBeNull(); // ระหว่างช่วง เงียบ
    expect(say(300)).toBe("อีก 300 เมตร เลี้ยวขวา เข้าถนนสุขุมวิท");
    expect(say(40)).toBe("เลี้ยวขวา เข้าถนนสุขุมวิท");
    expect(say(30)).toBeNull();
  });
  it("ช่วง now เป็นเสียงด่วน และ GPS ถอยหลังไม่ทำให้พูดช่วงไกลอีก", () => {
    const spoken = new Set(["2:near"]);
    expect(nextAnnouncement(2, turn, 1000, spoken)).toBeNull();
    expect(nextAnnouncement(2, turn, 50, spoken)).toMatchObject({ urgent: true, key: "2:now" });
  });
  it("ปลายทาง", () => {
    expect(nextAnnouncement(3, arrive, 280, new Set())?.text).toBe("อีก 300 เมตร ถึงปลายทาง");
    expect(nextAnnouncement(3, arrive, 30, new Set())?.text).toBe("ถึงปลายทางแล้ว");
    expect(nextAnnouncement(3, undefined, 30, new Set())).toBeNull();
  });
});

describe("startAnnouncement", () => {
  it("บอกถนนที่ออกเดินทางและทางเลี้ยวแรก", () => {
    const depart: RouteStep = { type: "depart", name: "ถนนพระราม 4", location: [13.75, 100.5], distanceM: 1100 };
    expect(startAnnouncement(depart, turn, 1100)).toBe("เริ่มนำทาง ไปตามถนนพระราม 4 อีก 1 กิโลเมตร เลี้ยวขวา เข้าถนนสุขุมวิท");
    expect(startAnnouncement(undefined, arrive, 300)).toBe("เริ่มนำทาง");
  });
});
