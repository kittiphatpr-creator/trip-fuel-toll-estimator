import { useEffect, useMemo, useRef, useState } from "react";
import { useGeolocation } from "../hooks/useGeolocation";
import { useWakeLock } from "../hooks/useWakeLock";
import type { PlazaHit } from "../lib/tollDetector";
import type { TollCharge } from "../lib/types";
import {
  arrowAngle,
  cumulative,
  formatDistance,
  isOffRoute,
  locateOnRoute,
  nextStepIndex,
  stepPositions,
  thaiInstruction,
} from "../lib/navigation";
import { findRoutes } from "../services/routing";
import { useNav } from "../store/navStore";
import { useTrip } from "../store/tripStore";
import { baht } from "./CostReceipt";
import { nextAnnouncement, startAnnouncement } from "../lib/voice";
import { refuelPlan } from "../lib/refuel";
import { effectiveEfficiency } from "../lib/efficiency";
import { hasThaiVoice, speak, speechSupported, stopSpeech } from "../services/speech";

interface Props {
  /** ค่าน้ำมันต่อกิโลเมตร (บาท) */
  fuelPerKm: number;
  hits: PlazaHit[];
  tolls: TollCharge[];
}

const REROUTE_COOLDOWN_MS = 15000;

function Maneuver({ type, modifier }: { type: string; modifier?: string }) {
  if (type === "arrive") {
    return (
      <svg className="maneuver" viewBox="0 0 48 48" aria-hidden>
        <path d="M24 4a13 13 0 0 0-13 13c0 9.7 13 27 13 27s13-17.3 13-27A13 13 0 0 0 24 4Zm0 18a5 5 0 1 1 0-10 5 5 0 0 1 0 10Z" fill="currentColor" />
      </svg>
    );
  }
  const angle = type === "roundabout" || type === "rotary" ? 90 : arrowAngle(modifier);
  return (
    <svg className="maneuver" viewBox="0 0 48 48" aria-hidden style={{ transform: `rotate(${angle}deg)` }}>
      <path d="M24 44V12m0 0-11 11m11-11 11 11" fill="none" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const clock = (secondsFromNow: number) =>
  new Date(Date.now() + secondsFromNow * 1000).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });
const minutes = (s: number) => {
  const m = Math.max(1, Math.round(s / 60));
  return m >= 60 ? `${Math.floor(m / 60)} ชม. ${m % 60} นาที` : `${m} นาที`;
};

export function NavigationMode({ fuelPerKm, hits, tolls }: Props) {
  const { routes, selectedRoute, to, passengers, set } = useTrip();
  const nav = useNav();
  const { fix, error } = useGeolocation(true);
  useWakeLock(true);

  const route = routes[selectedRoute];
  const cum = useMemo(() => cumulative(route.coordinates), [route]);
  const stepAlong = useMemo(() => stepPositions(route.steps ?? [], route.coordinates, cum), [route, cum]);
  const totalM = cum[cum.length - 1] || route.distanceM;

  const offCount = useRef(0);
  const spoken = useRef(new Set<string>());
  const started = useRef(false);
  const lastReroute = useRef(0);
  const [rerouting, setRerouting] = useState(false);

  // ทุกครั้งที่ได้ตำแหน่งใหม่: หาตำแหน่งบนเส้นทาง และเช็กว่าออกนอกเส้นทางหรือไม่
  useEffect(() => {
    if (!fix) return;
    const p = locateOnRoute(fix.position, route.coordinates, cum, nav.segment || undefined);
    nav.set({ fix, alongM: p.alongM, segment: p.segment });

    if (isOffRoute(p.offsetM, fix.accuracyM)) offCount.current += 1;
    else offCount.current = 0;

    // ออกนอกเส้นทาง 2 ครั้งติดกัน: หาเส้นทางใหม่จากตำแหน่งปัจจุบัน (เว้นระยะ 15 วินาที)
    if (offCount.current >= 2 && to && !rerouting && Date.now() - lastReroute.current > REROUTE_COOLDOWN_MS) {
      lastReroute.current = Date.now();
      setRerouting(true);
      findRoutes(fix.position, to.position, undefined, { avoidTolls: route.avoidsTolls })
        .then((r) => {
          set({ routes: [{ ...r[0], label: route.label, avoidsTolls: route.avoidsTolls }], selectedRoute: 0 });
          nav.set({ segment: 0 });
          offCount.current = 0;
          spoken.current = new Set(); // ทางเลี้ยวชุดใหม่ เริ่มนับใหม่
          if (useNav.getState().voiceOn) speak("หาเส้นทางใหม่แล้ว", { urgent: true });
        })
        .catch(() => {})
        .finally(() => setRerouting(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fix]);

  // ออกจากโหมดนำทางแล้วล้างสถานะ และหยุดเสียง
  useEffect(
    () => () => {
      nav.reset();
      stopSpeech();
    },
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const stop = () => set({ navigating: false });
  const remainingM = Math.max(0, totalM - nav.alongM);
  const remainingS = route.durationS * (remainingM / totalM);
  const arrived = !!fix && remainingM < 40;

  const steps = route.steps ?? [];
  const si = nextStepIndex(stepAlong, nav.alongM);
  const step = steps[si];
  const toStepM = stepAlong[si] !== undefined ? stepAlong[si] - nav.alongM : remainingM;

  // เสียงบอกทาง: ประโยคเริ่มนำทางครั้งแรก แล้วพูดตามช่วงระยะของแต่ละทางเลี้ยว
  // ใช้ nav.fix (อัปเดตพร้อมกับ alongM) ไม่ใช่ fix จาก GPS ตรง ๆ เพื่อให้ระยะเป็นค่าของตำแหน่งล่าสุด
  useEffect(() => {
    if (!nav.fix || !nav.voiceOn || !speechSupported()) return;
    const ann = nextAnnouncement(si, step, toStepM, spoken.current);
    if (!started.current) {
      started.current = true;
      if (ann) spoken.current.add(ann.key); // ประโยคเริ่มต้นบอกทางเลี้ยวแรกไปแล้ว ไม่ต้องพูดซ้ำ
      speak(startAnnouncement(steps[0], step, toStepM));
      return;
    }
    if (ann) {
      spoken.current.add(ann.key);
      speak(ann.text, { urgent: ann.urgent });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nav.fix, nav.alongM, nav.voiceOn]);

  // เตือนแวะเติมน้ำมันเมื่อจุดที่ควรเติมอยู่ข้างหน้าไม่เกิน 25 กม.
  const trip = useTrip();
  const refuel = useMemo(
    () =>
      trip.fuelType === "EV"
        ? null
        : refuelPlan(totalM / 1000, trip.tankL, trip.fuelLevel, effectiveEfficiency(trip.efficiency, trip.realWorld, trip.reducePct)),
    [totalM, trip.fuelType, trip.tankL, trip.fuelLevel, trip.efficiency, trip.realWorld, trip.reducePct],
  );
  const nextRefuelKm = refuel?.stopsKm.find((k) => k * 1000 > nav.alongM - 2000);
  const toRefuelKm = nextRefuelKm !== undefined ? nextRefuelKm - nav.alongM / 1000 : null;
  const refuelSoon = toRefuelKm !== null && toRefuelKm <= 25 && !!nav.fix;
  const refuelSpoken = useRef(new Set<number>());
  useEffect(() => {
    if (!refuelSoon || nextRefuelKm === undefined || refuelSpoken.current.has(nextRefuelKm)) return;
    refuelSpoken.current.add(nextRefuelKm);
    if (nav.voiceOn && speechSupported()) speak("น้ำมันใกล้ถึงระดับไฟเตือน แนะนำแวะเติมที่ปั๊มถัดไป");
  }, [refuelSoon, nextRefuelKm, nav.voiceOn]);

  const noThaiVoice = nav.voiceOn && speechSupported() && fix !== null && !hasThaiVoice();

  // ค่าใช้จ่ายสะสม: ค่าน้ำมันตามระยะที่วิ่งไปแล้ว + ด่านที่ผ่านแล้ว (คิดเที่ยวเดียว)
  const passedTolls = hits.filter((h) => h.segmentIndex <= nav.segment).map((h) => h.plaza.id);
  const tollSoFar = tolls.filter((t) => t.plazaIds.every((id) => passedTolls.includes(id))).reduce((s, t) => s + t.amount, 0);
  const tollTotal = tolls.reduce((s, t) => s + t.amount, 0);
  const spent = (nav.alongM / 1000) * fuelPerKm + tollSoFar;
  const tripTotal = (totalM / 1000) * fuelPerKm + tollTotal;
  const nextToll = hits.find((h) => h.segmentIndex > nav.segment);
  const toTollM = nextToll ? cum[nextToll.segmentIndex] - nav.alongM : null;

  return (
    <>
      <div className="nav-top" role="status" aria-live="polite">
        {error ? (
          <div className="nav-sign nav-sign--error">
            <p className="nav-sign__text">{error}</p>
          </div>
        ) : !fix ? (
          <div className="nav-sign">
            <span className="nav-spin" aria-hidden />
            <p className="nav-sign__text">กำลังหาตำแหน่ง GPS…</p>
          </div>
        ) : arrived ? (
          <div className="nav-sign">
            <Maneuver type="arrive" />
            <div>
              <p className="nav-sign__dist">ถึงแล้ว</p>
              <p className="nav-sign__text">{to?.name ?? "ปลายทาง"}</p>
            </div>
          </div>
        ) : (
          <div className="nav-sign">
            {step && <Maneuver type={step.type} modifier={step.modifier} />}
            <div>
              <p className="nav-sign__dist">{formatDistance(toStepM)}</p>
              <p className="nav-sign__text">{rerouting ? "กำลังหาเส้นทางใหม่…" : step ? thaiInstruction(step) : "ตามเส้นทาง"}</p>
            </div>
          </div>
        )}
      </div>

      {!nav.follow && fix && (
        <button type="button" className="nav-recenter" onClick={() => nav.set({ follow: true })}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M12 2 4.5 20.3l.7.7L12 18l6.8 3 .7-.7Z" fill="currentColor" />
          </svg>
          กลับไปที่ตำแหน่งรถ
        </button>
      )}

      <section className="nav-sheet" aria-label="สถานะการเดินทาง">
        {arrived ? (
          <div className="nav-sheet__row">
            <div>
              <p className="nav-sheet__big">ถึงปลายทางแล้ว</p>
              <p className="nav-sheet__meta">
                ค่าใช้จ่ายเที่ยวนี้ประมาณ <span className="nowrap">{baht(Math.round(tripTotal))} บาท</span>
                {passengers > 1 && (
                  <>
                    , คนละ <span className="nowrap">{baht(Math.round(tripTotal / passengers))} บาท</span>
                  </>
                )}
              </p>
            </div>
            <button type="button" className="btn-primary" onClick={stop}>
              เสร็จสิ้น
            </button>
          </div>
        ) : (
          <>
            <div className="nav-sheet__row">
              <p className="nav-sheet__big">{minutes(remainingS)}</p>
              <div className="nav-actions">
                {speechSupported() && (
                  <button
                    type="button"
                    className="btn-icon"
                    aria-pressed={nav.voiceOn}
                    aria-label={nav.voiceOn ? "ปิดเสียงบอกทาง" : "เปิดเสียงบอกทาง"}
                    title={nav.voiceOn ? "ปิดเสียงบอกทาง" : "เปิดเสียงบอกทาง"}
                    onClick={nav.toggleVoice}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden>
                      <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
                      {nav.voiceOn ? (
                        <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                      ) : (
                        <path d="m16 9 6 6m0-6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                      )}
                    </svg>
                  </button>
                )}
                <button type="button" className="btn-stop" onClick={stop}>
                  จบการเดินทาง
                </button>
              </div>
            </div>
            <p className="nav-sheet__meta">
              <span className="nowrap">{formatDistance(remainingM)}</span>, ถึงประมาณ <span className="nowrap">{clock(remainingS)} น.</span>
            </p>
            {refuelSoon && (
              <p className="nav-note nav-note--fuel">
                {toRefuelKm! > 1 ? `อีกราว ${Math.round(toRefuelKm!)} กม. ` : ""}ควรแวะเติมน้ำมัน (คิดจากความจุถังและน้ำมันตอนออกเดินทาง)
              </p>
            )}
            {noThaiVoice && <p className="nav-note">เครื่องนี้ไม่มีเสียงภาษาไทย ติดตั้งได้ที่การตั้งค่า → ภาษา → แปลงข้อความเป็นเสียง</p>}
            <dl className="nav-stats">
              <div>
                <dt>ใช้ไปแล้ว</dt>
                <dd>
                  {baht(Math.round(spent))} <small>/ {baht(Math.round(tripTotal))} บาท</small>
                </dd>
              </div>
              <div>
                <dt>ด่านถัดไป</dt>
                <dd>
                  {nextToll && toTollM !== null ? (
                    <>
                      {nextToll.plaza.name} <small>อีก {formatDistance(Math.max(0, toTollM))}</small>
                    </>
                  ) : (
                    <small>ไม่มีด่านข้างหน้า</small>
                  )}
                </dd>
              </div>
            </dl>
          </>
        )}
      </section>
    </>
  );
}
