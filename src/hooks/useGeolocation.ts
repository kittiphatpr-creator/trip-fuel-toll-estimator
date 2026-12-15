import { useEffect, useState } from "react";
import type { LatLng } from "../lib/geo";

export interface GeoFix {
  position: LatLng;
  accuracyM: number;
  /** ทิศที่รถวิ่ง (องศา) มีเฉพาะตอนเคลื่อนที่ */
  heading: number | null;
  /** ความเร็ว (m/s) */
  speed: number | null;
  timestamp: number;
}

/** ข้อความผิดพลาดของ GPS ที่บอกวิธีแก้ */
export function geoErrorMessage(err: GeolocationPositionError | { code: number }): string {
  if (!window.isSecureContext) return "ต้องเปิดเว็บผ่าน https หรือ localhost จึงจะใช้ GPS ได้";
  switch (err.code) {
    case 1:
      return "เบราว์เซอร์ไม่อนุญาตให้ใช้ตำแหน่ง เปิดสิทธิ์ตำแหน่งในการตั้งค่าเบราว์เซอร์แล้วลองใหม่";
    case 3:
      return "หาตำแหน่งไม่ทัน ลองออกไปที่โล่งหรือเปิด GPS ของเครื่อง";
    default:
      return "หาตำแหน่งไม่ได้ ตรวจว่าเปิด GPS หรือบริการตำแหน่งของเครื่องแล้ว";
  }
}

const toFix = (p: GeolocationPosition): GeoFix => ({
  position: [p.coords.latitude, p.coords.longitude],
  accuracyM: p.coords.accuracy,
  heading: Number.isFinite(p.coords.heading) && (p.coords.speed ?? 0) > 0.5 ? p.coords.heading : null,
  speed: p.coords.speed,
  timestamp: p.timestamp,
});

/** ขอตำแหน่งครั้งเดียว */
export function getCurrentFix(): Promise<GeoFix> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) return reject({ code: 2 });
    navigator.geolocation.getCurrentPosition((p) => resolve(toFix(p)), reject, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 10000,
    });
  });
}

/** ติดตามตำแหน่งต่อเนื่องเมื่อ enabled (ใช้ตอนนำทาง) */
export function useGeolocation(enabled: boolean) {
  const [fix, setFix] = useState<GeoFix | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    if (!("geolocation" in navigator)) {
      setError("เบราว์เซอร์นี้ไม่รองรับ GPS");
      return;
    }
    const id = navigator.geolocation.watchPosition(
      (p) => {
        setFix(toFix(p));
        setError(null);
      },
      (e) => setError(geoErrorMessage(e)),
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [enabled]);

  return { fix, error, reset: () => setFix(null) };
}
