/**
 * อัตราสิ้นเปลืองที่ใช้คำนวณจริง
 * ค่า ECO Sticker วัดในห้องทดลอง ขับจริงมักได้น้อยกว่า จึงลดลงตาม % ที่ผู้ใช้เลือก
 * เช่น 23.3 km/L ลด 15% → 19.8 km/L
 */
export function effectiveEfficiency(rated: number, realWorld: boolean, reducePct: number): number {
  if (!realWorld) return rated;
  const pct = Math.min(Math.max(reducePct, 0), 60);
  return Math.round(rated * (1 - pct / 100) * 100) / 100;
}
