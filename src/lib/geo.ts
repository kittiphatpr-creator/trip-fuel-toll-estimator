/**
 * ฟังก์ชันคำนวณเชิงภูมิศาสตร์ (geospatial helpers)
 * พิกัดทั้งหมดใช้รูปแบบ [lat, lng] หน่วยองศา
 */
export type LatLng = [number, number];

const R = 6_371_000; // รัศมีโลก (เมตร)
const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

/** ระยะทางตามผิวโลกระหว่าง 2 จุด (เมตร) ด้วย Haversine formula */
export function haversine(a: LatLng, b: LatLng): number {
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** ทิศทางจาก a ไป b (องศา 0–360, 0 = ทิศเหนือ, ตามเข็มนาฬิกา) */
export function bearing(a: LatLng, b: LatLng): number {
  const φ1 = toRad(a[0]);
  const φ2 = toRad(b[0]);
  const Δλ = toRad(b[1] - a[1]);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** ผลต่างมุมที่สั้นที่สุดระหว่าง 2 ทิศ (0–180 องศา) */
export function angleDiff(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

/**
 * ระยะที่สั้นที่สุดจากจุด p ไปยังเส้นตรง a→b (เมตร)
 * ใช้ equirectangular projection รอบจุด p ซึ่งแม่นพอสำหรับระยะไม่กี่กิโลเมตร
 * สำคัญ: ถ้าวัดแค่ระยะถึง "จุดยอด" ของ polyline จะพลาดด่านที่อยู่กลางช่วงเส้นยาว ๆ
 */
export function pointToSegmentDistance(p: LatLng, a: LatLng, b: LatLng): number {
  const cosLat = Math.cos(toRad(p[0]));
  const project = (q: LatLng): [number, number] => [
    toRad(q[1] - p[1]) * cosLat * R, // x (ตะวันออก)
    toRad(q[0] - p[0]) * R, // y (เหนือ)
  ];
  const [ax, ay] = project(a);
  const [bx, by] = project(b);
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  // t = ตำแหน่งบนเส้นที่ใกล้ p ที่สุด (0 = a, 1 = b)
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return Math.hypot(cx, cy);
}
