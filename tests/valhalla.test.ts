import { describe, expect, it } from "vitest";
import { decodePolyline, toOsrmManeuver } from "../src/services/routing/valhalla";

// เข้ารหัส polyline แบบเดียวกับ Valhalla ไว้ใช้สร้างข้อมูลทดสอบ
function encode(points: [number, number][], precision = 6): string {
  const f = 10 ** precision;
  let out = "";
  let pl = 0;
  let pg = 0;
  const enc = (v: number) => {
    let n = v < 0 ? ~(v << 1) : v << 1;
    let s = "";
    while (n >= 0x20) {
      s += String.fromCharCode((0x20 | (n & 0x1f)) + 63);
      n >>= 5;
    }
    return s + String.fromCharCode(n + 63);
  };
  for (const [lat, lng] of points) {
    const a = Math.round(lat * f);
    const b = Math.round(lng * f);
    out += enc(a - pl) + enc(b - pg);
    pl = a;
    pg = b;
  }
  return out;
}

describe("decodePolyline (precision 6)", () => {
  it("ถอดกลับได้พิกัดเดิม รวมค่าติดลบ", () => {
    const pts: [number, number][] = [
      [13.746612, 100.539312],
      [13.7, 100.6],
      [12.927601, 100.877101],
      [-33.86, 151.2],
    ];
    expect(decodePolyline(encode(pts))).toEqual(pts);
  });
  it("สตริงว่างได้อาร์เรย์ว่าง", () => {
    expect(decodePolyline("")).toEqual([]);
  });
});

describe("toOsrmManeuver", () => {
  it("แปลงชนิดการเลี้ยวของ Valhalla เป็นแบบ OSRM", () => {
    expect(toOsrmManeuver(1)).toEqual({ type: "depart", modifier: undefined });
    expect(toOsrmManeuver(10)).toEqual({ type: "turn", modifier: "right" });
    expect(toOsrmManeuver(16)).toEqual({ type: "turn", modifier: "slight left" });
    expect(toOsrmManeuver(20)).toEqual({ type: "off ramp", modifier: "slight right" });
    expect(toOsrmManeuver(26)?.type).toBe("roundabout");
    expect(toOsrmManeuver(4)?.type).toBe("arrive");
    expect(toOsrmManeuver(27)).toBeNull();
  });
});
