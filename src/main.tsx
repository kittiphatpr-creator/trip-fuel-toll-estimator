import React from "react";
import ReactDOM from "react-dom/client";
import "leaflet/dist/leaflet.css";
import "./styles.css";
import App from "./App";
import { applySharedTrip } from "./store/tripStore";

// เปิดจากลิงก์แชร์: โหลดทริปก่อนวาดหน้าเว็บ
applySharedTrip(location.search);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// PWA: ติดตั้งบนมือถือได้และเปิดได้แม้เน็ตหลุด (เฉพาะไฟล์ที่ build แล้ว ตอน dev ไม่ลงทะเบียน)
if (import.meta.env.PROD && "serviceWorker" in navigator && window.isSecureContext) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
