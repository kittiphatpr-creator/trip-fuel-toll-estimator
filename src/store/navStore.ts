import { create } from "zustand";
import type { GeoFix } from "../hooks/useGeolocation";
import { loadVoicePref, saveVoicePref, stopSpeech } from "../services/speech";

/** สถานะสดระหว่างนำทาง: NavigationMode เขียน, MapView อ่าน */
interface NavState {
  fix: GeoFix | null;
  alongM: number;
  segment: number;
  /** แผนที่เลื่อนตามรถ (ปิดเองเมื่อผู้ใช้ลากแผนที่) */
  follow: boolean;
  /** เสียงบอกทาง (จำค่าไว้ในเครื่อง) */
  voiceOn: boolean;
  toggleVoice: () => void;
  set: (p: Partial<NavState>) => void;
  reset: () => void;
}

export const useNav = create<NavState>((set) => ({
  fix: null,
  alongM: 0,
  segment: 0,
  follow: true,
  voiceOn: loadVoicePref(),
  toggleVoice: () =>
    set((s) => {
      const on = !s.voiceOn;
      saveVoicePref(on);
      if (!on) stopSpeech();
      return { voiceOn: on };
    }),
  set: (p) => set(p),
  reset: () => set({ fix: null, alongM: 0, segment: 0, follow: true }),
}));
