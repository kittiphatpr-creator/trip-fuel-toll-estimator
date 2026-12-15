import { useEffect, useMemo, useState } from "react";
import { MapView } from "./components/MapView";
import { PlaceSearch } from "./components/PlaceSearch";
import { VehicleForm } from "./components/VehicleForm";
import { TripOptions } from "./components/TripOptions";
import { TripHistory } from "./components/TripHistory";
import { CostReceipt, baht } from "./components/CostReceipt";
import { NavigationMode } from "./components/NavigationMode";
import { calculateCost } from "./lib/costCalculator";
import { effectiveEfficiency } from "./lib/efficiency";
import { computeTolls, detectPlazas } from "./lib/tollDetector";
import type { TollData } from "./lib/types";
import tollJson from "./data/tolls.json";
import { FALLBACK_PRICES, loadFuelPrices, type FuelPrices } from "./services/fuelPrice";
import { findRoutes } from "./services/routing";
import { compareSummary, mergeRoutes } from "./lib/routeCompare";
import type { RouteResult } from "./lib/types";
import { currentShare, useTrip } from "./store/tripStore";
import { encodeTrip } from "./lib/shareUrl";

const tollData = tollJson as TollData;
// ใช้เมื่อเส้นทางไม่มีรหัส node (provider อื่น): ด่านจาก OSM อยู่บนช่องจราจร ห่างเส้นกลางถนนได้ราว 30–50 ม.
const TOLL_THRESHOLD_M = tollData.verified ? 50 : 150;

export default function App() {
  const s = useTrip();
  const [prices, setPrices] = useState<FuelPrices>(FALLBACK_PRICES);
  const [routeStatus, setRouteStatus] = useState<"idle" | "loading" | "error">("idle");
  const [routeError, setRouteError] = useState("");

  useEffect(() => {
    loadFuelPrices().then(setPrices);
  }, []);

  // เก็บทริปไว้ใน URL เสมอ: รีเฟรชแล้วไม่หาย และกดแชร์ได้ทันที (หน่วงไว้เล็กน้อย Safari จำกัดจำนวนครั้ง)
  useEffect(() => {
    const t = setTimeout(() => {
      const q = s.from || s.to ? encodeTrip(currentShare()) : "";
      const next = `${location.pathname}${q ? `?${q}` : ""}`;
      if (next !== `${location.pathname}${location.search}`) history.replaceState(null, "", next);
    }, 400);
    return () => clearTimeout(t);
  }, [s.from, s.to, s.modelId, s.efficiency, s.fuelType, s.unitPrice, s.vehicleClass, s.passengers, s.roundTrip, s.travelDate, s.realWorld, s.reducePct, s.selectedRoute, s.routes]);

  // ซ่อนแถบยอดเงินด้านล่าง (มือถือ) เมื่อใบเสร็จอยู่บนจอแล้ว
  const [receiptVisible, setReceiptVisible] = useState(false);
  useEffect(() => {
    const el = document.getElementById("receipt");
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => setReceiptVisible(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  });

  // หาเส้นทางใหม่ทุกครั้งที่หมุดเปลี่ยน และยกเลิก request เก่าที่ยังค้างอยู่
  useEffect(() => {
    if (!s.from || !s.to) {
      s.set({ routes: [], selectedRoute: 0 });
      setRouteStatus("idle");
      return;
    }
    const ctrl = new AbortController();
    setRouteStatus("loading");
    // ขอสองแบบพร้อมกัน: ปกติ (เร็วที่สุด + ทางเลือก) และเลี่ยงทางด่วน
    // ถ้าแบบเลี่ยงทางด่วนล้มเหลว ยังแสดงแบบปกติได้
    Promise.allSettled([
      findRoutes(s.from.position, s.to.position, ctrl.signal),
      findRoutes(s.from.position, s.to.position, ctrl.signal, { avoidTolls: true }),
    ])
      .then(([normal, noToll]) => {
        if (normal.status === "rejected") throw normal.reason;
        return mergeRoutes(normal.value, noToll.status === "fulfilled" ? noToll.value : []);
      })
      .then((routes) => {
        const st = useTrip.getState();
        const nt = st.preferNoToll ? routes.findIndex((r) => r.avoidsTolls) : -1;
        s.set({ routes, selectedRoute: Math.max(0, nt), preferNoToll: false });
        setRouteStatus("idle");
      })
      .catch((err: Error) => {
        if (ctrl.signal.aborted) return;
        s.set({ routes: [] });
        setRouteError(err.message);
        setRouteStatus("error");
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.from, s.to]);

  const route = s.routes[s.selectedRoute];
  const used = effectiveEfficiency(s.efficiency, s.realWorld, s.reducePct);
  const unitPrice = s.unitPrice ?? prices.prices[s.fuelType];

  // คิดด่านและค่าใช้จ่ายของทุกเส้นทาง เพื่อเทียบกัน
  const perRoute = useMemo(
    () =>
      s.routes.map((r: RouteResult) => {
        // เส้นเลี่ยงทางด่วนจาก Valhalla (exclude_tolls) ไม่ผ่านถนนเก็บเงินแน่นอน และไม่มีรหัส node
        // ถ้าวัดจากระยะจะนับด่านบนทางด่วนที่อยู่เหนือถนนผิด จึงข้ามการตรวจ
        const hits = r.avoidsTolls && !r.nodeIds?.length ? [] : detectPlazas(r.coordinates, tollData.plazas, { thresholdM: TOLL_THRESHOLD_M }, r.nodeIds);
        const tolls = computeTolls(hits, tollData, s.vehicleClass, s.travelDate, r.steps);
        const cost =
          used > 0
            ? calculateCost({
                distanceKm: r.distanceM / 1000,
                efficiency: used,
                fuelType: s.fuelType,
                unitPrice,
                tolls,
                passengers: s.passengers,
                roundTrip: s.roundTrip,
              })
            : null;
        return { route: r, hits, tolls, cost };
      }),
    [s.routes, s.vehicleClass, s.travelDate, used, s.fuelType, unitPrice, s.passengers, s.roundTrip],
  );
  const current = perRoute[s.selectedRoute];
  const hits = current?.hits ?? [];
  const tolls = current?.tolls ?? [];
  const cost = current?.cost ?? null;

  // ประโยคเทียบ: เส้นเร็วที่สุด กับเส้นเลี่ยงทางด่วน
  const fastest = perRoute[0];
  const avoid = perRoute.find((p) => p.route.avoidsTolls && p !== fastest);
  const summary =
    fastest?.cost && avoid?.cost
      ? compareSummary(
          { durationS: fastest.route.durationS, total: fastest.cost.total, tollCost: fastest.cost.tollCost },
          { durationS: avoid.route.durationS, total: avoid.cost.total, tollCost: avoid.cost.tollCost },
          s.roundTrip,
        )
      : null;
  const options = perRoute.map((p) => ({
    label: p.route.label ?? "",
    distanceM: p.route.distanceM,
    durationS: p.route.durationS,
    total: p.cost?.total ?? 0,
    tollCost: p.cost?.tollCost ?? 0,
  }));

  return (
    <div className={`app ${s.navigating ? "app--nav" : ""}`}>
      <header className="sign">
        <div className="sign__plate">
          <h1>ไปเที่ยวนี้ ค่าน้ำมันเท่าไหร่</h1>
          <p>ค่าน้ำมัน ค่าทางด่วน และยอดหารต่อคน ก่อนออกเดินทาง</p>
        </div>
        <div className="sign__road" aria-hidden />
      </header>

      <aside className="panel">
        <section className="step" aria-labelledby="step-route">
          <h2 id="step-route">
            <span className="step__n">1</span>เส้นทาง
          </h2>
          <div className="places">
            <PlaceSearch which="from" label="ต้นทาง" marker="ก" />
            <button type="button" className="swap" onClick={s.swap} disabled={!s.from && !s.to}>
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d="M7 4v16m0 0-3-3m3 3 3-3M17 20V4m0 0-3 3m3-3 3 3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              สลับต้นทางกับปลายทาง
            </button>
            <PlaceSearch which="to" label="ปลายทาง" marker="ข" />
          </div>
        </section>

        <section className="step" aria-labelledby="step-car">
          <h2 id="step-car">
            <span className="step__n">2</span>รถที่ใช้
          </h2>
          <VehicleForm prices={prices} />
        </section>

        <section className="step" aria-labelledby="step-trip">
          <h2 id="step-trip">
            <span className="step__n">3</span>คนร่วมทาง
          </h2>
          <TripOptions />
        </section>

        <TripHistory />

        {tollData.verified ? (
          <p className="disclaimer">
            ค่าผ่านทางอ้างอิงอัตรา กทพ. และกรมทางหลวง ครอบคลุม {tollData.coverage?.join(", ")} ยังไม่รวม {tollData.notCovered?.join(", ")} ราคาน้ำมันและค่าใช้จ่ายทั้งหมดเป็นค่าประมาณ
          </p>
        ) : (
          <p className="disclaimer">ข้อมูลด่านและค่าผ่านทางยังเป็นชุดตัวอย่าง ตัวเลขทั้งหมดเป็นค่าประมาณสำหรับวางแผนเบื้องต้น</p>
        )}
      </aside>

      <div className="map-box">
        <MapView tollsOnRoute={hits.map((h) => h.plaza)} />
        {s.navigating && route && cost && (
          <NavigationMode
            fuelPerKm={cost.fuelCost / cost.distanceKm}
            hits={hits}
            tolls={tolls}
          />
        )}
      </div>

      <div className="result">
        <CostReceipt cost={cost} tolls={tolls} routes={s.routes} options={options} summary={summary} usedEfficiency={used} status={routeStatus} error={routeError} />
      </div>

      {cost && !receiptVisible && !s.navigating && (
        <a className="mobilebar" href="#receipt">
          <span>{s.passengers > 1 ? `คนละ` : "รวม"}</span>
          <strong>{baht(cost.perPerson)} บาท</strong>
          <span className="mobilebar__more">ดูรายละเอียด</span>
        </a>
      )}
    </div>
  );
}
