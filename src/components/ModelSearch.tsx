import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { CAR_MODELS, carLabel, searchCars, type CarModel, type Powertrain } from "../data/carModels";
import { useTrip } from "../store/tripStore";

export const POWERTRAIN_LABEL: Record<Powertrain, string> = {
  petrol: "เบนซิน",
  diesel: "ดีเซล",
  hybrid: "ไฮบริด",
  ev: "ไฟฟ้า",
};

/** ช่องค้นหารุ่นรถแบบ combobox ใช้คีย์บอร์ดได้ (ลูกศรขึ้นลง, Enter, Esc) */
export function ModelSearch() {
  const { modelId, selectModel } = useTrip();
  const current = CAR_MODELS.find((m) => m.id === modelId) ?? null;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const results = useMemo(() => searchCars(query).slice(0, 8), [query]);

  function choose(m: CarModel) {
    selectModel(m);
    setQuery("");
    setOpen(false);
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setHi((h) => Math.min(h + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHi((h) => Math.max(h - 1, 0));
    } else if (e.key === "Enter" && open && results[hi]) {
      e.preventDefault();
      choose(results[hi]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="model">
      <div className="combo">
        <input
          ref={inputRef}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open && results[hi] ? `${listId}-${hi}` : undefined}
          aria-label="ค้นหารุ่นรถ"
          placeholder="ค้นหารุ่นรถ เช่น yaris, d-max, byd"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setHi(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={onKey}
        />
        {open && (
          <ul className="combo__list" id={listId} role="listbox">
            {results.length === 0 && <li className="combo__empty">ไม่พบรุ่นนี้ในรายการ กรอกอัตราสิ้นเปลืองเองด้านล่างได้</li>}
            {results.map((m, i) => (
              <li
                key={m.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === hi}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setHi(i)}
                onClick={() => choose(m)}
              >
                <span>
                  <strong>
                    {m.brand} {m.model}
                  </strong>{" "}
                  {m.variant}
                  {m.year ? ` (${m.year})` : ""}
                </span>
                <span className="combo__meta">
                  {POWERTRAIN_LABEL[m.powertrain]}, {m.efficiency} {m.powertrain === "ev" ? "km/kWh" : "km/L"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {current ? (
        <div className="car-card">
          <div>
            <p className="car-card__name">
              {current.brand} {current.model}
            </p>
            <p className="car-card__variant">
              {current.variant}
              {current.year ? `, ปี ${current.year}` : ""}
              <span className={`chip chip--${current.powertrain}`}>{POWERTRAIN_LABEL[current.powertrain]}</span>
            </p>
          </div>
          <div className="car-card__side">
            <a href={current.source.url} target="_blank" rel="noreferrer">
              แหล่งข้อมูล
            </a>
            <button type="button" className="link-btn" onClick={() => { selectModel(null); inputRef.current?.focus(); }}>
              ไม่ใช้รุ่นนี้
            </button>
          </div>
        </div>
      ) : (
        <p className="hint">ยังไม่ได้เลือกรุ่น ระบบจะใช้ตัวเลขที่คุณกรอกด้านล่าง</p>
      )}
      <span className="sr-only" aria-live="polite">
        {current ? `เลือก ${carLabel(current)} แล้ว` : ""}
      </span>
    </div>
  );
}
