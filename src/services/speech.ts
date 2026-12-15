/**
 * พูดด้วย Web Speech API (มากับเบราว์เซอร์ ไม่ต้องใช้ API key)
 * - เลือกเสียงภาษาไทยถ้าเครื่องมี ถ้าไม่มีก็ยังตั้ง lang เป็น th-TH ให้ระบบเลือกเอง
 * - iOS ต้องเริ่มเสียงจากการแตะของผู้ใช้ จึงมี primeSpeech() ให้เรียกตอนกดปุ่ม "เริ่มเดินทาง"
 */
const STORAGE_KEY = "tfte:voice";

export const speechSupported = () => typeof window !== "undefined" && "speechSynthesis" in window;

let thaiVoice: SpeechSynthesisVoice | null = null;
function pickVoice() {
  if (!speechSupported()) return;
  const voices = window.speechSynthesis.getVoices();
  thaiVoice = voices.find((v) => v.lang?.toLowerCase().startsWith("th")) ?? null;
}
if (speechSupported()) {
  pickVoice();
  // บางเบราว์เซอร์โหลดรายชื่อเสียงทีหลัง
  window.speechSynthesis.addEventListener?.("voiceschanged", pickVoice);
}

/** เครื่องนี้มีเสียงภาษาไทยหรือไม่ (รายชื่อเสียงอาจยังโหลดไม่เสร็จในช่วงแรก) */
export const hasThaiVoice = () => {
  pickVoice();
  return thaiVoice !== null;
};

export function speak(text: string, opts: { urgent?: boolean; volume?: number } = {}) {
  if (!speechSupported()) return;
  const synth = window.speechSynthesis;
  // เสียงด่วน (ถึงจุดเลี้ยวแล้ว) แทรกเสียงที่ค้างอยู่
  if (opts.urgent) synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "th-TH";
  if (thaiVoice) u.voice = thaiVoice;
  u.rate = 1;
  u.volume = opts.volume ?? 1;
  synth.speak(u);
}

/** เรียกจากการแตะของผู้ใช้ เพื่อปลดล็อกเสียงบน iOS (พูดแบบไม่มีเสียง) */
export function primeSpeech() {
  if (!speechSupported()) return;
  speak(" ", { volume: 0 });
}

export function stopSpeech() {
  if (speechSupported()) window.speechSynthesis.cancel();
}

/** จำค่าเปิด/ปิดเสียงไว้ในเครื่อง (เข้าถึง localStorage ไม่ได้ก็ใช้ค่าเริ่มต้น = เปิด) */
export function loadVoicePref(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}
export function saveVoicePref(on: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
  } catch {
    /* ไม่เป็นไร */
  }
}
