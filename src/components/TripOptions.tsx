import { useTrip } from "../store/tripStore";

export function TripOptions() {
  const s = useTrip();
  return (
    <div className="fields">
      <div className="field">
        <span className="field__label" id="pax-label">
          จำนวนคนหาร
        </span>
        <div className="stepper" role="group" aria-labelledby="pax-label">
          <button type="button" aria-label="ลดจำนวนคน" onClick={() => s.set({ passengers: Math.max(1, s.passengers - 1) })}>
            −
          </button>
          <output aria-live="polite">{s.passengers} คน</output>
          <button type="button" aria-label="เพิ่มจำนวนคน" onClick={() => s.set({ passengers: Math.min(10, s.passengers + 1) })}>
            +
          </button>
        </div>
      </div>
      <label className="field">
        <span className="field__label">วันที่เดินทาง</span>
        <input type="date" value={s.travelDate} onChange={(e) => s.set({ travelDate: e.target.value })} />
      </label>
      <label className="check">
        <input type="checkbox" checked={s.roundTrip} onChange={(e) => s.set({ roundTrip: e.target.checked })} />
        คิดไป–กลับ
      </label>
    </div>
  );
}
