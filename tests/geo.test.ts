import { describe, expect, it } from "vitest";
import { angleDiff, bearing, haversine, pointToSegmentDistance } from "../src/lib/geo";

describe("haversine", () => {
  it("ระยะ 0 เมื่อเป็นจุดเดียวกัน", () => {
    expect(haversine([13.75, 100.5], [13.75, 100.5])).toBe(0);
  });
  it("1 องศาละติจูด ≈ 111.2 กม.", () => {
    expect(haversine([13, 100], [14, 100]) / 1000).toBeCloseTo(111.19, 1);
  });
});

describe("bearing", () => {
  it("ไปทางเหนือ = 0°, ไปทางตะวันออก ≈ 90°", () => {
    expect(bearing([13, 100], [14, 100])).toBeCloseTo(0, 5);
    expect(bearing([13, 100], [13, 101])).toBeCloseTo(90, 0);
  });
  it("angleDiff คิดมุมข้ามเลข 360", () => {
    expect(angleDiff(350, 10)).toBe(20);
    expect(angleDiff(0, 180)).toBe(180);
  });
});

describe("pointToSegmentDistance", () => {
  // เส้นยาว ~11 กม. จากใต้ไปเหนือ จุดตรงกลางห่างจากจุดยอดทั้งสองหลายกิโลเมตร
  const a: [number, number] = [13.0, 100.0];
  const b: [number, number] = [13.1, 100.0];
  it("จุดที่อยู่บนเส้นกลางช่วง ระยะ ≈ 0 แม้จะห่างจากจุดยอด", () => {
    expect(pointToSegmentDistance([13.05, 100.0], a, b)).toBeLessThan(1);
    expect(haversine([13.05, 100.0], a)).toBeGreaterThan(5000);
  });
  it("จุดที่อยู่ข้างเส้น 0.0005° (~54 ม.)", () => {
    expect(pointToSegmentDistance([13.05, 100.0005], a, b)).toBeCloseTo(54, 0);
  });
  it("จุดเลยปลายเส้น วัดไปยังปลายเส้น", () => {
    const d = pointToSegmentDistance([13.2, 100.0], a, b);
    expect(d).toBeCloseTo(haversine([13.2, 100.0], b), -1);
  });
});
