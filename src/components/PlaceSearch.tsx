import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { dedupePlaces, highlightParts, searchPlaces, suggestPlaces, type Place } from "../services/geocoding";
import { loadLocalPlaces, nearestLabel, searchLocal, toPlace, type LocalPlace } from "../services/localPlaces";
import { geoErrorMessage, getCurrentFix } from "../hooks/useGeolocation";
import { useTrip } from "../store/tripStore";

interface Props {
  which: "from" | "to";
  label: string;
  marker: string;
}

const DEBOUNCE_MS = 300;

/** ช่องค้นหาสถานที่ที่แนะนำรายการระหว่างพิมพ์ (combobox) */
export function PlaceSearch({ which, label, marker }: Props) {
  const pin = useTrip((s) => s[which]);
  const other = useTrip((s) => s[which === "from" ? "to" : "from"]);
  const activePin = useTrip((s) => s.activePin);
  const { setPin, setActivePin } = useTrip();

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const [status, setStatus] = useState<"idle" | "loading" | "empty" | "error">("idle");
  const listId = useId();
  const skipNext = useRef(false);
  const [local, setLocal] = useState<LocalPlace[]>([]);
  const [remoteBusy, setRemoteBusy] = useState(false);

  useEffect(() => {
    loadLocalPlaces().then(setLocal);
  }, []);

  // แนะนำระหว่างพิมพ์
  // 1) จังหวัด/อำเภอในเครื่อง: ขึ้นทันทีทุกตัวอักษร ไม่ต้องรอเน็ต
  // 2) Photon (สถานที่ย่อย เช่น ร้าน โรงเรียน): รอหยุดพิมพ์ 300 ms, หมดเวลา 3 วินาที แล้วนำมาต่อท้าย
  useEffect(() => {
    if (skipNext.current) {
      skipNext.current = false;
      return;
    }
    const q = query.trim();
    const instant = searchLocal(q, local, 4).map(toPlace);
    setResults(instant);
    setHi(0);
    setOpen(q.length > 0);
    setStatus(q.length >= 2 && instant.length === 0 ? "loading" : "idle");
    if (q.length < 2) {
      setRemoteBusy(false);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      setRemoteBusy(true);
      suggestPlaces(q, ctrl.signal, other?.position)
        .then((remote) => {
          const merged = dedupePlaces([...instant, ...remote]).slice(0, 8);
          setResults(merged);
          setStatus(merged.length ? "idle" : "empty");
        })
        .catch(() => {
          if (ctrl.signal.aborted) return; // ผู้ใช้พิมพ์ต่อ ไม่ต้องทำอะไร
          // Photon ช้าหรือล่ม: ใช้แค่ผลในเครื่อง ถ้าไม่มีเลยให้กด Enter ค้นแบบละเอียด
          setStatus(instant.length ? "idle" : "empty");
        })
        .finally(() => !ctrl.signal.aborted && setRemoteBusy(false));
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query, other?.position, local]);

  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  // ใช้ตำแหน่งปัจจุบันจาก GPS เป็นต้นทาง
  async function useMyLocation() {
    setLocating(true);
    setGeoError(null);
    try {
      const fix = await getCurrentFix();
      const near = nearestLabel(fix.position[0], fix.position[1], local);
      setPin(which, { name: near ? `ตำแหน่งปัจจุบัน (${near})` : "ตำแหน่งปัจจุบัน", position: fix.position });
    } catch (e) {
      setGeoError(geoErrorMessage(e as GeolocationPositionError));
    } finally {
      setLocating(false);
    }
  }

  function choose(p: Place) {
    setPin(which, { name: p.title, position: p.position });
    skipNext.current = true;
    setQuery("");
    setResults([]);
    setOpen(false);
  }

  // Enter โดยไม่มีรายการให้เลือก: ค้นหาแบบเต็มด้วย Nominatim
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (open && results[hi]) return choose(results[hi]);
    if (!query.trim()) return;
    setStatus("loading");
    try {
      const r = await searchPlaces(query);
      setResults(r);
      setHi(0);
      setOpen(true);
      setStatus(r.length ? "idle" : "empty");
    } catch {
      setStatus("error");
    }
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setHi((h) => Math.min(h + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHi((h) => Math.max(h - 1, 0));
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  const isActive = activePin === which;
  const showList = open && (results.length > 0 || status === "empty" || status === "error");

  return (
    <div className={`place ${isActive ? "place--active" : ""}`}>
      <div className="place__head">
        <span className={`place__marker place__marker--${which}`} aria-hidden>
          {marker}
        </span>
        <span className="place__label">{label}</span>
        <button type="button" className="link-btn" onClick={() => setActivePin(which)} aria-pressed={isActive}>
          {isActive ? "คลิกบนแผนที่ได้เลย" : "ปักบนแผนที่"}
        </button>
      </div>
      {pin && <p className="place__current">{pin.name}</p>}

      <form className="suggest" onSubmit={onSubmit} role="search">
        <input
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && results[hi] ? `${listId}-${hi}` : undefined}
          aria-label={`ค้นหา${label}`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => results.length && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={onKey}
          placeholder="พิมพ์ชื่อสถานที่ เช่น กาฬสินธุ์"
          autoComplete="off"
        />
        {(remoteBusy || status === "loading") && <span className="suggest__spin" aria-label="กำลังค้นหาสถานที่เพิ่มเติม" />}

        {showList && (
          <ul className="suggest__list" id={listId} role="listbox" aria-label={`สถานที่ที่แนะนำสำหรับ${label}`}>
            {status === "empty" && <li className="suggest__empty">ไม่พบในรายการแนะนำ กด Enter เพื่อค้นหาแบบละเอียด หรือคลิกบนแผนที่แทน</li>}
            {status === "error" && <li className="suggest__empty error">ค้นหาไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง</li>}
            {results.map((r, i) => (
              <li
                key={`${r.title}-${r.position.join(",")}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === hi}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setHi(i)}
                onClick={() => choose(r)}
              >
                <svg className="suggest__pin" viewBox="0 0 24 24" aria-hidden>
                  <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z" />
                </svg>
                <span className="suggest__text">
                  <span className="suggest__title">
                    {highlightParts(r.title, query).map((p, j) => (p.match ? <b key={j}>{p.text}</b> : <span key={j}>{p.text}</span>))}
                  </span>
                  {r.subtitle && <span className="suggest__sub"> {r.subtitle}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </form>

      {which === "from" && (
        <button type="button" className="locate" onClick={useMyLocation} disabled={locating}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <circle cx="12" cy="12" r="4" fill="currentColor" />
            <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M12 1v3M12 20v3M1 12h3M20 12h3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          {locating ? "กำลังหาตำแหน่ง…" : "ใช้ตำแหน่งปัจจุบัน"}
        </button>
      )}
      {geoError && <p className="hint hint--error">{geoError}</p>}
    </div>
  );
}
