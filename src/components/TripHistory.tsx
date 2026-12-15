import { useState } from "react";
import { monthlyTotals, thaiMonth } from "../lib/history";
import { useHistory } from "../store/historyStore";
import { baht } from "./CostReceipt";

/** ประวัติทริปและยอดรวมรายเดือน (เก็บในเครื่องนี้เท่านั้น) */
export function TripHistory() {
  const { trips, remove, clear } = useHistory();
  const [open, setOpen] = useState(false);
  if (!trips.length) return null;
  const months = monthlyTotals(trips);
  const thisMonth = months[0];

  return (
    <section className="history" aria-labelledby="history-title">
      <button type="button" className="history__toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span id="history-title">ทริปที่บันทึกไว้ ({trips.length})</span>
        <span className="history__sum">
          {thaiMonth(thisMonth.month)} รวม {baht(Math.round(thisMonth.total))} บาท
        </span>
      </button>
      {open && (
        <div className="history__body">
          <table className="history__months">
            <caption>ยอดรวมรายเดือน</caption>
            <thead>
              <tr>
                <th scope="col">เดือน</th>
                <th scope="col">ทริป</th>
                <th scope="col">กม.</th>
                <th scope="col">ทั้งหมด (บาท)</th>
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.month}>
                  <th scope="row">{thaiMonth(m.month)}</th>
                  <td>{m.trips}</td>
                  <td>{baht(Math.round(m.km))}</td>
                  <td>{baht(Math.round(m.total))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="history__list">
            {trips.map((t) => (
              <li key={t.id}>
                <div>
                  <p className="history__route">
                    {t.share ? <a href={`?${t.share}`}>{t.from} → {t.to}</a> : `${t.from} → ${t.to}`}
                  </p>
                  <p className="history__meta">
                    {new Date(t.date + "T00:00").toLocaleDateString("th-TH", { day: "numeric", month: "short" })}, {baht(Math.round(t.km))} กม.
                    {t.roundTrip ? " ไป–กลับ" : ""}, {baht(Math.round(t.total))} บาท
                    {t.passengers > 1 ? ` (คนละ ${baht(Math.round(t.total / t.passengers))})` : ""}
                  </p>
                </div>
                <button type="button" className="history__del" aria-label={`ลบทริป ${t.from} ไป ${t.to}`} onClick={() => remove(t.id)}>
                  ลบ
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="history__clear" onClick={() => confirm("ลบประวัติทริปทั้งหมดในเครื่องนี้?") && clear()}>
            ล้างประวัติทั้งหมด
          </button>
          <p className="history__note">เก็บไว้ในเบราว์เซอร์เครื่องนี้เท่านั้น</p>
        </div>
      )}
    </section>
  );
}
