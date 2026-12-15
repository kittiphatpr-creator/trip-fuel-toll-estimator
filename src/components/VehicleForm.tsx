import { FUEL_LABELS } from "../data/vehicles";
import { effectiveEfficiency } from "../lib/efficiency";
import type { FuelType, VehicleClass } from "../lib/types";
import type { FuelPrices } from "../services/fuelPrice";
import { useTrip } from "../store/tripStore";
import { ModelSearch } from "./ModelSearch";

const AutoTag = ({ on }: { on: boolean }) => (on ? <span className="auto-tag">จากรุ่นรถ</span> : null);

export function VehicleForm({ prices }: { prices: FuelPrices }) {
  const s = useTrip();
  const isEV = s.fuelType === "EV";
  const unit = isEV ? "km/kWh" : "km/L";
  const price = s.unitPrice ?? prices.prices[s.fuelType];
  const used = effectiveEfficiency(s.efficiency, s.realWorld, s.reducePct);
  const priceDate = new Date(prices.updatedAt).toLocaleDateString("th-TH", { dateStyle: "medium" });

  return (
    <div className="vehicle">
      <ModelSearch />

      <div className="fields">
        <label className="field">
          <span className="field__label">
            อัตราสิ้นเปลือง ({unit})
          </span>
          <span className="field__control">
          <AutoTag on={s.auto.efficiency && !!s.modelId} />
          <input
            type="number"
            inputMode="decimal"
            min={1}
            step={0.1}
            value={s.efficiency}
            onChange={(e) => s.editField("efficiency", Number(e.target.value))}
          />
          </span>
        </label>
        <label className="field">
          <span className="field__label">
            เชื้อเพลิง
          </span>
          <span className="field__control">
          <AutoTag on={s.auto.fuelType && !!s.modelId} />
          <select value={s.fuelType} onChange={(e) => s.editField("fuelType", e.target.value as FuelType)}>
            {(Object.keys(FUEL_LABELS) as FuelType[]).map((f) => (
              <option key={f} value={f}>
                {FUEL_LABELS[f]}
              </option>
            ))}
          </select>
          </span>
        </label>
        <label className="field">
          <span className="field__label">
            ราคา (บาท/{isEV ? "kWh" : "ลิตร"})
          </span>
          <span className="field__control">
          <AutoTag on={s.auto.unitPrice && s.unitPrice === null} />
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step={0.01}
            value={price}
            onChange={(e) => s.editField("unitPrice", Number(e.target.value))}
          />
          </span>
        </label>
        <label className="field">
          <span className="field__label">
            ประเภทรถ (ค่าทางด่วน)
          </span>
          <span className="field__control">
          <AutoTag on={s.auto.vehicleClass && !!s.modelId} />
          <select value={s.vehicleClass} onChange={(e) => s.editField("vehicleClass", e.target.value as VehicleClass)}>
            <option value="car4">4 ล้อ</option>
            <option value="car6">6–10 ล้อ</option>
            <option value="car10plus">มากกว่า 10 ล้อ</option>
          </select>
          </span>
        </label>
      </div>
      <p className="hint">
        <span className="legend-swatch" aria-hidden />
        ช่องสีเขียวกรอกจากรุ่นรถ แก้ได้ทุกช่อง {isEV ? "ค่าไฟเป็นค่าประมาณ ปรับตามที่คุณจ่ายจริงได้" : `ราคาน้ำมัน ณ ${priceDate}`}
      </p>

      {!isEV && (
        <div className="tank">
          <label className="tank__field">
            <span>ความจุถัง (ลิตร)</span>
            <input
              type="number"
              inputMode="numeric"
              min={10}
              max={150}
              value={s.tankL}
              onChange={(e) => s.set({ tankL: Math.max(0, Number(e.target.value) || 0) })}
            />
          </label>
          <label className="tank__field">
            <span>น้ำมันตอนออกเดินทาง</span>
            <select value={s.fuelLevel} onChange={(e) => s.set({ fuelLevel: Number(e.target.value) })}>
              <option value={1}>เต็มถัง</option>
              <option value={0.75}>3/4 ถัง</option>
              <option value={0.5}>ครึ่งถัง</option>
              <option value={0.25}>1/4 ถัง</option>
            </select>
          </label>
        </div>
      )}

      <div className={`realworld ${s.realWorld ? "realworld--on" : ""}`}>
        <label className="switch">
          <input type="checkbox" role="switch" checked={s.realWorld} onChange={(e) => s.set({ realWorld: e.target.checked })} />
          <span className="switch__track" aria-hidden />
          <span>คิดแบบขับจริง</span>
        </label>
        {s.realWorld && (
          <select
            aria-label="ลดอัตราสิ้นเปลืองลงกี่เปอร์เซ็นต์"
            value={s.reducePct}
            onChange={(e) => s.set({ reducePct: Number(e.target.value) })}
          >
            {[10, 15, 20, 25].map((p) => (
              <option key={p} value={p}>
                ลด {p}%
              </option>
            ))}
          </select>
        )}
        <p className="realworld__note">
          {s.realWorld
            ? `ใช้ ${used} ${unit} ในการคำนวณ ค่า ECO Sticker วัดในห้องทดลอง ขับจริงบนถนนไทยที่รถติดและเปิดแอร์มักได้น้อยกว่า`
            : `ใช้ ${s.efficiency} ${unit} ตามที่กรอก เหมาะเมื่อคุณรู้อัตราสิ้นเปลืองจริงของรถตัวเอง`}
        </p>
      </div>
    </div>
  );
}
