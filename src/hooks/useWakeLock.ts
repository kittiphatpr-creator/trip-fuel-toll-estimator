import { useEffect } from "react";

/** กันจอดับระหว่างนำทาง (เบราว์เซอร์ที่ไม่รองรับจะข้ามไปเฉย ๆ) */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    const request = () =>
      navigator.wakeLock
        .request("screen")
        .then((l) => (lock = l))
        .catch(() => {});
    request();
    // กลับมาที่แท็บแล้ว lock หลุด ต้องขอใหม่
    const onVisible = () => document.visibilityState === "visible" && request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      lock?.release().catch(() => {});
    };
  }, [active]);
}
