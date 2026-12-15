import { useRef, useState } from "react";
import { shareText } from "../lib/shareUrl";
import { shareUrl, useTrip } from "../store/tripStore";

interface Props {
  perPerson: string;
  total: string;
}

/**
 * แชร์ทริป
 * - มือถือ: เปิดเมนูแชร์ของเครื่อง (LINE, Messenger ฯลฯ) ผ่าน Web Share API
 * - คอม: คัดลอกข้อความ + ลิงก์ ถ้าคัดลอกไม่ได้จะแสดงลิงก์ให้คัดลอกเอง
 */
export function ShareButton({ perPerson, total }: Props) {
  const { from, to, passengers } = useTrip();
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  const [link, setLink] = useState("");
  const timer = useRef<number>();

  async function onShare() {
    const url = shareUrl();
    const text = shareText(from?.name ?? "ต้นทาง", to?.name ?? "ปลายทาง", perPerson, total, passengers);
    const touch = window.matchMedia("(pointer: coarse)").matches;
    if (touch && navigator.share) {
      try {
        await navigator.share({ title: "ทริปนี้ค่าน้ำมันเท่าไหร่", text, url });
        return;
      } catch (e) {
        if ((e as DOMException).name === "AbortError") return; // ผู้ใช้กดยกเลิกเอง
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setState("copied");
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setState("idle"), 2500);
    } catch {
      setLink(url);
      setState("manual");
    }
  }

  return (
    <div className="share">
      <button type="button" className="btn-secondary" onClick={onShare} aria-live="polite">
        <svg viewBox="0 0 24 24" aria-hidden>
          {state === "copied" ? (
            <path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          ) : (
            <path
              d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </svg>
        {state === "copied" ? "คัดลอกลิงก์แล้ว ส่งให้เพื่อนได้เลย" : "แชร์ทริปนี้ให้เพื่อน"}
      </button>
      {state === "manual" && (
        <label className="share__manual">
          <span>คัดลอกลิงก์นี้ไปส่งให้เพื่อน</span>
          <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} autoFocus />
        </label>
      )}
    </div>
  );
}
