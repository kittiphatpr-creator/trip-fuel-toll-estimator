import { describe, expect, it } from "vitest";
import { decodeTrip, encodeTrip, shareText, type SharedTrip } from "../src/lib/shareUrl";

const trip: SharedTrip = {
  from: { name: "สยามพารากอน", position: [13.746612345, 100.534912345] },
  to: { name: "กาฬสินธุ์", position: [16.43, 103.51] },
  modelId: "toyota-yaris-ativ-12-2026",
  efficiency: 23.3,
  fuelType: "G91",
  vehicleClass: "car4",
  passengers: 4,
  roundTrip: true,
  travelDate: "2026-12-31",
  realWorld: true,
  reducePct: 20,
  preferNoToll: true,
};

describe("encodeTrip / decodeTrip", () => {
  it("แปลงไปแล้วแปลงกลับได้ค่าเดิม (พิกัดปัด 5 ตำแหน่ง)", () => {
    const back = decodeTrip(encodeTrip(trip));
    expect(back).toEqual({ ...trip, vehicleClass: undefined, from: { ...trip.from!, position: [13.74661, 100.53491] } });
  });
  it("ชื่อภาษาไทยถูก encode ใน URL และไม่ใส่ค่าเริ่มต้นที่ไม่จำเป็น", () => {
    const q = encodeTrip({ from: trip.from, passengers: 1, vehicleClass: "car4" });
    expect(q).toContain("fn=%E0%B8%AA"); // "ส"
    expect(q).not.toContain("pax");
    expect(q).not.toContain("cls");
  });
  it("ราคาที่แก้เองและรถ 6 ล้อถูกเก็บด้วย", () => {
    const back = decodeTrip(encodeTrip({ unitPrice: 41.5, vehicleClass: "car6", realWorld: false }));
    expect(back).toEqual({ unitPrice: 41.5, vehicleClass: "car6", realWorld: false });
  });
});

describe("decodeTrip กับลิงก์ที่ผิดรูปแบบ", () => {
  it("ข้ามพิกัดนอกประเทศ ตัวเลขเกินขอบเขต และค่าที่ไม่รู้จัก", () => {
    const t = decodeTrip("?f=51.5,-0.12&t=abc&eff=999&fuel=JET&pax=50&cls=truck&d=2026-13-45&rw=33&car=<script>");
    expect(t).toEqual({});
  });
  it("ชื่อว่างใช้ค่าเริ่มต้น และตัดอักขระควบคุมออก", () => {
    expect(decodeTrip("?f=13.7,100.5").from?.name).toBe("จุดบนแผนที่");
    expect(decodeTrip("?f=13.7,100.5&fn=%0Aบ้าน%0D").from?.name).toBe("บ้าน");
  });
  it("query ว่างได้อ็อบเจกต์ว่าง", () => {
    expect(decodeTrip("")).toEqual({});
  });
});

describe("shareText", () => {
  it("หลายคนบอกยอดต่อคน / คนเดียวบอกยอดรวม", () => {
    expect(shareText("สยาม", "กาฬสินธุ์", "250", "1,000", 4)).toBe("ทริป สยาม → กาฬสินธุ์: ค่าน้ำมันและค่าทางด่วนคนละ 250 บาท (รวม 1,000 บาท หาร 4 คน)");
    expect(shareText("ก", "ข", "500", "500", 1)).toBe("ทริป ก → ข: ค่าน้ำมันและค่าทางด่วนประมาณ 500 บาท");
  });
});
