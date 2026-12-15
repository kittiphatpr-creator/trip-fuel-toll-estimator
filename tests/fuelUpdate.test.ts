import { describe, expect, it } from "vitest";
// @ts-expect-error สคริปต์ .mjs ไม่มี type declaration
import { parseBangchak, thaiDateToIso } from "../scripts/update-fuel-prices.mjs";

// รูปแบบเดียวกับที่ API บางจากตอบจริง (10 ธ.ค. 2569) ตัดฟิลด์ที่ไม่ใช้ออก
const oilList = [
  { OilName: "ดีเซล B20", PriceToday: 32.9 },
  { OilName: "ไฮดีเซล S", PriceToday: 39.34 },
  { OilName: "ไฮ พรีเมียม ดีเซล พลัส", PriceToday: 49.05 },
  { OilName: "ไฮ พรีเมียม 98 พลัส", PriceToday: 48.55 },
  { OilName: "แก๊สโซฮอล์ E85 S EVO", PriceToday: 31.38 },
  { OilName: "แก๊สโซฮอล์ E20 S EVO", PriceToday: 29.6 },
  { OilName: "แก๊สโซฮอล์ 91 S EVO", PriceToday: 37.82 },
  { OilName: "แก๊สโซฮอล์ 95 S EVO", PriceToday: 38.19 },
];
const api = [{ OilDateNow: "10/12/2569", OilRemark2: "ราคามีผล ณ วันที่ 3 ธ.ค. 69 เวลา 05.00 น.", OilList: JSON.stringify(oilList) }];

describe("thaiDateToIso", () => {
  it("แปลง พ.ศ. เป็น ค.ศ.", () => {
    expect(thaiDateToIso("10/12/2569")).toBe("2026-12-10");
    expect(thaiDateToIso("3/1/2570")).toBe("2027-01-03");
    expect(thaiDateToIso("2569-12-10")).toBeNull();
  });
});

describe("parseBangchak", () => {
  it("จับคู่ชื่อน้ำมันกับชนิดในแอป ไม่สับสน E20 กับ E85 หรือดีเซลพรีเมียม", () => {
    const r = parseBangchak(api);
    expect(r.date).toBe("2026-12-10");
    expect(r.prices).toEqual({ G95: 38.19, G91: 37.82, E20: 29.6, DIESEL: 39.34, B20: 32.9 });
  });
  it("ข้อมูลไม่ครบหรือราคาผิดปกติ = null (ไม่เขียนทับไฟล์)", () => {
    expect(parseBangchak([])).toBeNull();
    expect(parseBangchak([{ ...api[0], OilList: "not json" }])).toBeNull();
    const missing = oilList.filter((o) => !o.OilName.includes("91"));
    expect(parseBangchak([{ ...api[0], OilList: JSON.stringify(missing) }])).toBeNull();
    const weird = oilList.map((o) => (o.OilName.startsWith("ไฮดีเซล") ? { ...o, PriceToday: 0 } : o));
    expect(parseBangchak([{ ...api[0], OilList: JSON.stringify(weird) }])).toBeNull();
  });
});
