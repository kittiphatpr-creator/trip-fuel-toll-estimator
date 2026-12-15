/**
 * ประมาณค่าโดยสารรถสาธารณะต่อคน (เที่ยวเดียว) จากระยะทาง เพื่อเทียบกับการขับรถไปเอง
 *
 * รถไฟ (รฟท.): คิดอัตราต่อ กม. ทีละช่วงระยะ แล้วบวกค่าธรรมเนียมขบวน/ปรับอากาศ
 *   อัตราจาก stationsdatabase.com/fare.html (เว็บไซต์ข้อมูลรถไฟที่ไม่ใช่ของ รฟท. จึงเป็นค่าประมาณ)
 *   ตรวจสอบ: กรุงเทพฯ–เชียงใหม่ 751 กม. ชั้น 3 รถเร็ว ≈ 231 บาท, ชั้น 2 ปรับอากาศ รถด่วน ≈ 540 บาท
 * รถทัวร์ ป.1: ~0.84 บาท/กม. คิดจากค่าโดยสารจริงของ บขส. ปี 2569 (กรุงเทพฯ–ลำปาง 610 กม. = 511 บาท)
 * ระยะที่ใช้คือระยะตามถนน ระยะรถไฟจริงอาจต่างไปเล็กน้อย
 */
const BANDS: { upTo: number; c2: number; c3: number }[] = [
  { upTo: 100, c2: 0.488, c3: 0.215 },
  { upTo: 200, c2: 0.42, c3: 0.18 },
  { upTo: 300, c2: 0.375, c3: 0.16 },
  { upTo: Infinity, c2: 0.336, c3: 0.145 },
];

/** ค่าโดยสารตามระยะ (ไม่รวมค่าธรรมเนียม) คิดทีละช่วง */
export function railDistanceFare(km: number, cls: "c2" | "c3"): number {
  let fare = 0;
  let prev = 0;
  for (const b of BANDS) {
    if (km <= prev) break;
    const seg = Math.min(km, b.upTo) - prev;
    fare += seg * b[cls];
    prev = b.upTo;
  }
  return fare;
}

/** ค่าธรรมเนียมรถเร็วตามระยะ */
const rapidFee = (km: number) => (km <= 50 ? 20 : km <= 150 ? 30 : km <= 300 ? 50 : 110);
/** ค่าธรรมเนียมปรับอากาศ ชั้น 2 ตามระยะ */
const acFeeC2 = (km: number) => (km <= 300 ? 60 : km <= 500 ? 70 : 110);
const EXPRESS_FEE = 150;
export const BUS_RATE_PER_KM = 0.84;

export interface TransitOption {
  id: "bus" | "train3" | "train2ac";
  label: string;
  detail: string;
  perPerson: number;
}

export function transitOptions(km: number): TransitOption[] {
  if (km < 50) return []; // ระยะสั้นมีตัวเลือกอื่นมากกว่า (รถเมล์ รถไฟฟ้า) ไม่เทียบ
  return [
    {
      id: "bus",
      label: "รถทัวร์ ป.1",
      detail: "อ้างอิงค่าโดยสาร บขส. ปี 2569",
      perPerson: Math.round(km * BUS_RATE_PER_KM),
    },
    {
      id: "train3",
      label: "รถไฟชั้น 3 (รถเร็ว)",
      detail: "ถ้ามีรถไฟไปถึง",
      perPerson: Math.round(railDistanceFare(km, "c3") + rapidFee(km)),
    },
    {
      id: "train2ac",
      label: "รถไฟชั้น 2 ปรับอากาศ (รถด่วน)",
      detail: "ถ้ามีรถไฟไปถึง",
      perPerson: Math.round(railDistanceFare(km, "c2") + acFeeC2(km) + EXPRESS_FEE),
    },
  ];
}
