import { transitOptions } from "../lib/transit";
import { baht } from "./CostReceipt";

interface Props {
  /** ระยะทางเที่ยวเดียว (กม.) */
  routeKm: number;
  /** ค่าใช้จ่ายต่อคนถ้าขับรถไปเอง (รวมไป–กลับแล้วถ้าเลือก) */
  carPerPerson: number;
  passengers: number;
  roundTrip: boolean;
}

/** เทียบค่าใช้จ่ายต่อคน: ขับรถไปเอง กับ รถทัวร์ / รถไฟ */
export function TransitCompare({ routeKm, carPerPerson, passengers, roundTrip }: Props) {
  const factor = roundTrip ? 2 : 1;
  const transit = transitOptions(routeKm).map((t) => ({ ...t, perPerson: t.perPerson * factor }));
  if (!transit.length) return null;

  const rows = [{ id: "car", label: passengers > 1 ? `ขับรถไปเอง (หาร ${passengers} คน)` : "ขับรถไปเอง", detail: "", perPerson: carPerPerson }, ...transit];
  const cheapest = Math.min(...rows.map((r) => r.perPerson));
  const carIsCheapest = carPerPerson === cheapest;
  const bestTransit = Math.min(...transit.map((t) => t.perPerson));

  return (
    <section className="transit" aria-label="เทียบกับรถสาธารณะ">
      <h3 className="transit__title">เทียบกับรถสาธารณะ (ต่อคน{roundTrip ? ", ไป–กลับ" : ""})</h3>
      <ul className="transit__list">
        {rows.map((r) => (
          <li key={r.id} className={r.perPerson === cheapest ? "transit__row transit__row--best" : "transit__row"}>
            <span>
              {r.label}
              {r.detail && <small>{r.detail}</small>}
            </span>
            <span className="transit__price">
              {r.id === "car" ? "" : "≈ "}
              {baht(Math.round(r.perPerson))} บาท
              {r.perPerson === cheapest && <em className="transit__badge">ถูกที่สุด</em>}
            </span>
          </li>
        ))}
      </ul>
      <p className="transit__note">
        {carIsCheapest
          ? `ขับรถไปเองถูกกว่ารถสาธารณะที่ถูกที่สุด ${baht(Math.round(bestTransit - carPerPerson))} บาทต่อคน`
          : passengers < 4
            ? "ชวนเพื่อนมาหารเพิ่ม ขับรถไปเองจะถูกลงตามจำนวนคน"
            : "รถสาธารณะถูกกว่า แต่ต้องดูเวลาเดินทางและการต่อรถด้วย"}
        {" "}ค่าโดยสารเป็นค่าประมาณจากระยะทาง
      </p>
    </section>
  );
}
