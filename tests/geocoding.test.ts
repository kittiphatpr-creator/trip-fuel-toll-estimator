import { describe, expect, it } from "vitest";
import { dedupePlaces, formatPhotonFeature, highlightParts, type PhotonFeature } from "../src/services/geocoding";

const f = (properties: PhotonFeature["properties"], lon = 103.5, lat = 16.43): PhotonFeature => ({
  geometry: { coordinates: [lon, lat] },
  properties,
});

describe("formatPhotonFeature", () => {
  it("ชื่อเป็นบรรทัดหลัก ที่อยู่เป็นบรรทัดรอง และสลับพิกัดเป็น [lat, lng]", () => {
    const p = formatPhotonFeature(f({ name: "โรงเรียนกาฬสินธุ์มอนเทสซอรี่", street: "ถนนเกษตรสมบูรณ์", district: "กาฬสินธุ์", state: "จังหวัดกาฬสินธุ์" }));
    expect(p).toEqual({
      title: "โรงเรียนกาฬสินธุ์มอนเทสซอรี่",
      subtitle: "ถนนเกษตรสมบูรณ์ กาฬสินธุ์ จังหวัดกาฬสินธุ์",
      position: [16.43, 103.5],
    });
  });
  it("ตัดคำที่ซ้ำกับชื่อหลักและซ้ำกันเองออก", () => {
    const p = formatPhotonFeature(f({ name: "กาฬสินธุ์", city: "อำเภอเมืองกาฬสินธุ์", county: "อำเภอเมืองกาฬสินธุ์", state: "กาฬสินธุ์" }));
    expect(p?.subtitle).toBe("อำเภอเมืองกาฬสินธุ์");
  });
  it("ไม่มีชื่อ ใช้บ้านเลขที่ + ถนน / ไม่มีอะไรเลยคืน null", () => {
    expect(formatPhotonFeature(f({ housenumber: "12", street: "ถนนสมเด็จ" }))?.title).toBe("12 ถนนสมเด็จ");
    expect(formatPhotonFeature(f({ state: "กาฬสินธุ์" }))).toBeNull();
  });
});

describe("dedupePlaces", () => {
  it("ตัดรายการที่ชื่อและที่อยู่ซ้ำกัน", () => {
    const a = { title: "ก", subtitle: "x", position: [1, 1] as [number, number] };
    expect(dedupePlaces([a, { ...a, position: [2, 2] }, { ...a, subtitle: "y" }])).toHaveLength(2);
  });
});

describe("highlightParts", () => {
  it("แยกส่วนที่ตรงกับคำค้นเพื่อทำตัวหนา ไม่สนตัวพิมพ์", () => {
    expect(highlightParts("ตำบลกาฬสินธุ์", "กาฬ")).toEqual([
      { text: "ตำบล", match: false },
      { text: "กาฬ", match: true },
      { text: "สินธุ์", match: false },
    ]);
    expect(highlightParts("Central World", "central")[0]).toEqual({ text: "Central", match: true });
  });
  it("ไม่เจอคำค้น คืนข้อความเดิมทั้งหมด", () => {
    expect(highlightParts("เซ็นทรัล", "xyz")).toEqual([{ text: "เซ็นทรัล", match: false }]);
  });
});
