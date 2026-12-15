import { useEffect, useMemo, useState } from "react";
import type { LatLng } from "../lib/geo";
import { pointAtKm, refuelPlan } from "../lib/refuel";
import { loadLocalPlaces, nearestLabel, type LocalPlace } from "../services/localPlaces";
import { useTrip } from "../store/tripStore";

interface Props {
  coords: LatLng[];
  tripKm: number;
  kmPerL: number;
}

/** แผนแวะเติมน้ำมันจากความจุถังและน้ำมันที่มี */
export function RefuelNote({ coords, tripKm, kmPerL }: Props) {
  const { tankL, fuelLevel } = useTrip();
  const [local, setLocal] = useState<LocalPlace[]>([]);
  useEffect(() => {
    loadLocalPlaces().then(setLocal);
  }, []);
  const plan = useMemo(() => refuelPlan(tripKm, tankL, fuelLevel, kmPerL), [tripKm, tankL, fuelLevel, kmPerL]);
  if (!plan) return null;

  const where = (km: number) => {
    const p = pointAtKm(coords, km);
    return p ? nearestLabel(p[0], p[1], local) : null;
  };

  if (!plan.stopsKm.length) {
    return (
      <p className="refuel refuel--ok">
        น้ำมันพอ ไม่ต้องแวะเติม (วิ่งได้อีกราว {Math.round(plan.rangeKm)} กม. ก่อนถึงระดับไฟเตือน)
      </p>
    );
  }
  return (
    <div className="refuel">
      <p className="refuel__head">ควรแวะเติมน้ำมัน {plan.stopsKm.length} ครั้ง</p>
      <ul>
        {plan.stopsKm.map((km, i) => {
          const near = where(km);
          return (
            <li key={i}>
              {i === 0 && km === 0 ? "ก่อนออกเดินทาง" : `ก่อนถึง กม. ${km}`}
              {near && km > 0 ? ` (${near})` : ""}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
