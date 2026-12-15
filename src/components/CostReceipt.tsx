import type { CostResult } from "../lib/costCalculator";
import type { RouteResult, TollCharge } from "../lib/types";
import { useTrip } from "../store/tripStore";
import { ShareButton } from "./ShareButton";
import { TransitCompare } from "./TransitCompare";
import { RefuelNote } from "./RefuelNote";
import { useHistory } from "../store/historyStore";
import { currentShare } from "../store/tripStore";
import { encodeTrip } from "../lib/shareUrl";
import { useState } from "react";
import { primeSpeech } from "../services/speech";

// จำนวนเต็มไม่ต้องมีทศนิยม ถ้ามีเศษสตางค์ให้แสดง 2 ตำแหน่งเสมอ (111.20 ไม่ใช่ 111.2)
export const baht = (n: number) => {
  const d = Number.isInteger(n) ? 0 : 2;
  return n.toLocaleString("th-TH", { minimumFractionDigits: d, maximumFractionDigits: d });
};
const km = (n: number) => n.toLocaleString("th-TH", { maximumFractionDigits: 1 });
const duration = (s: number) => {
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  return h ? `${h} ชม. ${m} นาที` : `${m} นาที`;
};

export interface RouteOption {
  label: string;
  distanceM: number;
  durationS: number;
  total: number;
  tollCost: number;
}

interface Props {
  cost: CostResult | null;
  tolls: TollCharge[];
  routes: RouteResult[];
  /** ค่าใช้จ่ายของแต่ละเส้นทาง (ใช้เทียบ) */
  options: RouteOption[];
  /** ประโยคสรุป เช่น "ขึ้นทางด่วนเร็วกว่า 30 นาที แต่จ่ายเพิ่ม 15 บาท" */
  summary: string | null;
  usedEfficiency: number;
  status: "idle" | "loading" | "error";
  error: string;
}

const Arrow = () => (
  <svg className="ticket__arrow" viewBox="0 0 24 24" aria-hidden>
    <path d="M4 12h14m-5-5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** แถบหัวตั๋ว: ต้นทาง → ปลายทาง แบบป้ายทางด่วน */
function TicketHead({ from, to }: { from?: string; to?: string }) {
  return (
    <div className="ticket__head">
      <span className="ticket__end">
        <span className="ticket__dot ticket__dot--from" aria-hidden>
          ก
        </span>
        <span className="ticket__place">{from ?? "ต้นทาง"}</span>
      </span>
      <Arrow />
      <span className="ticket__end">
        <span className="ticket__dot ticket__dot--to" aria-hidden>
          ข
        </span>
        <span className="ticket__place">{to ?? "ปลายทาง"}</span>
      </span>
    </div>
  );
}

const Perforation = () => <div className="ticket__perf" aria-hidden />;

export function CostReceipt({ cost, tolls, routes, options, summary, usedEfficiency, status, error }: Props) {
  const { selectedRoute, set, roundTrip, passengers, fuelType, from, to } = useTrip();
  const unit = fuelType === "EV" ? "km/kWh" : "km/L";
  const addTrip = useHistory((h) => h.add);
  const [saved, setSaved] = useState(false);
  const travelDate = useTrip((t) => t.travelDate);
  const routeKey = `${from?.name}|${to?.name}|${selectedRoute}|${cost?.total}`;
  const [savedKey, setSavedKey] = useState("");
  if (saved && savedKey !== routeKey) setSaved(false);
  const saveTrip = () => {
    if (!cost) return;
    addTrip({
      id: `${Date.now()}`,
      date: travelDate,
      from: from?.name ?? "ต้นทาง",
      to: to?.name ?? "ปลายทาง",
      km: cost.distanceKm,
      fuel: cost.fuelCost,
      toll: cost.tollCost,
      total: cost.total,
      passengers,
      roundTrip,
      share: encodeTrip(currentShare()),
    });
    setSaved(true);
    setSavedKey(routeKey);
  };

  if (!cost || !routes[selectedRoute]) {
    return (
      <section className="ticket ticket--empty" id="receipt" aria-live="polite">
        <TicketHead from={from?.name} to={to?.name} />
        <Perforation />
        <div className="ticket__body">
          {status === "loading" && <p className="ticket__state">กำลังหาเส้นทาง…</p>}
          {status === "error" && <p className="ticket__state error">{error}</p>}
          {status === "idle" && (
            <>
              <p className="ticket__state">ยังไม่มีเส้นทาง</p>
              <p className="ticket__help">
                {!from ? "ค้นหาต้นทาง หรือคลิกบนแผนที่เพื่อปักหมุด ก" : "ปักปลายทาง ข แล้วค่าใช้จ่ายจะขึ้นตรงนี้"}
              </p>
            </>
          )}
        </div>
      </section>
    );
  }

  const route = routes[selectedRoute];
  const fuelShare = cost.total > 0 ? (cost.fuelCost / cost.total) * 100 : 100;
  const fuelWord = cost.energyUnit === "kWh" ? "ค่าไฟ" : "ค่าน้ำมัน";

  return (
    <section className="ticket" id="receipt" aria-label="สรุปค่าใช้จ่าย" aria-live="polite">
      <TicketHead from={from?.name} to={to?.name} />

      <div className="ticket__body">
        {options.length > 1 && (
          <div className="route-opts" role="radiogroup" aria-label="เลือกเส้นทาง">
            {options.map((o, i) => (
              <button key={i} type="button" role="radio" aria-checked={i === selectedRoute} className="route-opt" onClick={() => set({ selectedRoute: i })}>
                <span className="route-opt__main">
                  <span className="route-opt__label">{o.label}</span>
                  <span className="route-opt__meta">
                    {duration(o.durationS)}, {km(o.distanceM / 1000)} กม.
                  </span>
                </span>
                <span className="route-opt__side">
                  <span className="route-opt__total">{baht(Math.round(o.total))} บาท</span>
                  <span className={`route-opt__toll ${o.tollCost > 0 ? "" : "route-opt__toll--none"}`}>
                    {o.tollCost > 0 ? `ทางด่วน ${baht(o.tollCost)}` : "ไม่เสียค่าทางด่วน"}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
        {summary && <p className="route-summary">{summary}</p>}

        <div className="ticket__total">
          <span className="ticket__caption">{passengers > 1 ? `ตกคนละ (หาร ${passengers} คน)` : "ค่าใช้จ่ายทั้งหมด"}</span>
          <span className="ticket__big">
            {baht(cost.perPerson)}
            <small>บาท</small>
          </span>
          <span className="ticket__sub">
            {km(cost.distanceKm)} กม.{roundTrip ? " ไป–กลับ" : ""}, ขับประมาณ {duration(route.durationS)}
            {roundTrip ? " ต่อเที่ยว" : ""}
          </span>
        </div>
      </div>

      <Perforation />

      <div className="ticket__body">
        <div className="split" role="img" aria-label={`${fuelWord} ${Math.round(fuelShare)}% ค่าทางด่วน ${Math.round(100 - fuelShare)}% ของทั้งทริป`}>
          <span className="split__fuel" style={{ width: `${fuelShare}%` }} />
          <span className="split__toll" style={{ width: `${100 - fuelShare}%` }} />
        </div>

        <dl className="ticket__lines">
          <div>
            <dt>
              <span className="key key--fuel" aria-hidden />
              {fuelWord}
              <small>
                {baht(cost.energyUsed)} {cost.energyUnit === "kWh" ? "kWh" : "ลิตร"} ที่ {usedEfficiency} {unit}
              </small>
            </dt>
            <dd>{baht(cost.fuelCost)} บาท</dd>
          </div>
          <div>
            <dt>
              <span className="key key--toll" aria-hidden />
              ค่าทางด่วน
              {roundTrip && <small>คิดสองเที่ยว</small>}
            </dt>
            <dd>{baht(cost.tollCost)} บาท</dd>
          </div>
        </dl>

        {tolls.length > 0 ? (
          <ul className="ticket__tolls">
            {tolls.map((t) => (
              <li key={t.plazaIds.join("-")}>
                <span>
                  {t.road}: {t.label}
                  {t.waived && <em className="free">{t.waivedNote}</em>}
                {t.estimated && <em className="est">ประมาณจากระยะทาง</em>}
                </span>
                <span>
                {t.waived ? "ฟรี" : `${t.estimated ? "≈ " : ""}${baht(t.amount)} บาท`}
              </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ticket__note">เส้นทางนี้ไม่ผ่านด่านที่มีในฐานข้อมูล</p>
        )}

        <div className="ticket__sum">
          <span>รวมทั้งทริป</span>
          <strong>{baht(cost.total)} บาท</strong>
        </div>

        {cost.energyUnit !== "kWh" && (
          <RefuelNote coords={route.coordinates} tripKm={cost.distanceKm} kmPerL={usedEfficiency} />
        )}

        <TransitCompare routeKm={route.distanceM / 1000} carPerPerson={cost.perPerson} passengers={passengers} roundTrip={roundTrip} />

        <button type="button" className="btn-primary btn-start" onClick={() => {
            primeSpeech(); // iOS: เสียงต้องเริ่มจากการแตะของผู้ใช้
            saveTrip();
            set({ navigating: true });
          }}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M12 2 4.5 20.3l.7.7L12 18l6.8 3 .7-.7Z" fill="currentColor" />
          </svg>
          เริ่มเดินทาง
        </button>
        <div className="ticket__actions">
          <ShareButton perPerson={baht(cost.perPerson)} total={baht(cost.total)} />
          <button type="button" className="btn-secondary" onClick={saveTrip} aria-live="polite">
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M6 3h12v18l-6-4-6 4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
            </svg>
            {saved ? "บันทึกแล้ว" : "บันทึกทริป"}
          </button>
        </div>
        <p className="ticket__note ticket__note--center">ใช้ GPS นำทางไปปลายทาง ควรวางมือถือไว้กับที่ยึด</p>
      </div>
    </section>
  );
}
