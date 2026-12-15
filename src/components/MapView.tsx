import { useEffect, useState } from "react";
import L from "leaflet";
import { Circle, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { useNav } from "../store/navStore";
import type { LatLng } from "../lib/geo";
import type { TollPlaza } from "../lib/types";
import { useTrip } from "../store/tripStore";
import { loadLocalPlaces, nearestLabel, type LocalPlace } from "../services/localPlaces";

const BANGKOK: LatLng = [13.7563, 100.5018];

// ใช้ divIcon แทนไอคอนรูปภาพของ Leaflet ซึ่งมักหายเมื่อ bundle ด้วย Vite
const pinIcon = (letter: string, kind: "from" | "to") =>
  L.divIcon({ className: "", html: `<div class="pin pin--${kind}"><span>${letter}</span></div>`, iconSize: [30, 30], iconAnchor: [15, 30] });
const tollIcon = L.divIcon({ className: "", html: `<div class="toll-dot">฿</div>`, iconSize: [22, 22], iconAnchor: [11, 11] });

function ClickToPin() {
  const { activePin, setPin } = useTrip();
  const [local, setLocal] = useState<LocalPlace[]>([]);
  useEffect(() => {
    loadLocalPlaces().then(setLocal);
  }, []);
  useMapEvents({
    click(e) {
      const position: LatLng = [e.latlng.lat, e.latlng.lng];
      const name = nearestLabel(position[0], position[1], local) ?? `จุดบนแผนที่ (${position[0].toFixed(4)}, ${position[1].toFixed(4)})`;
      setPin(activePin, { name, position });
    },
  });
  return null;
}

function FitToRoute({ coords, enabled }: { coords: LatLng[] | undefined; enabled: boolean }) {
  const map = useMap();
  useEffect(() => {
    if (enabled && coords && coords.length > 1) map.fitBounds(L.latLngBounds(coords), { padding: [40, 40] });
  }, [coords, map, enabled]);
  return null;
}

/** ขนาดแผนที่เปลี่ยน (เข้า/ออกโหมดนำทาง) ต้องบอก Leaflet ให้วาดใหม่ */
function InvalidateOn({ dep }: { dep: unknown }) {
  const map = useMap();
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 50);
    return () => clearTimeout(t);
  }, [dep, map]);
  return null;
}

const userIcon = (heading: number | null) =>
  L.divIcon({
    className: "",
    html: `<div class="me">${heading === null ? "" : `<div class="me__cone" style="transform:rotate(${heading}deg)"></div>`}<div class="me__dot"></div></div>`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });

/** ตำแหน่งรถ: จุดฟ้า + วงความคลาดเคลื่อน, แผนที่เลื่อนตามเมื่อ follow เปิด */
function UserLayer() {
  const map = useMap();
  const { fix, follow, set } = useNav();
  useMapEvents({ dragstart: () => set({ follow: false }) });
  useEffect(() => {
    if (fix && follow) map.setView(fix.position, Math.max(map.getZoom(), 16), { animate: true });
  }, [fix, follow, map]);
  if (!fix) return null;
  return (
    <>
      <Circle center={fix.position} radius={fix.accuracyM} pathOptions={{ color: "#1a73e8", weight: 1, fillOpacity: 0.12 }} interactive={false} />
      <Marker position={fix.position} icon={userIcon(fix.heading)} interactive={false} zIndexOffset={1000} />
    </>
  );
}

export function MapView({ tollsOnRoute }: { tollsOnRoute: TollPlaza[] }) {
  const { from, to, routes, selectedRoute, set, navigating } = useTrip();
  const current = routes[selectedRoute];
  const segment = useNav((n) => n.segment);
  const fix = useNav((n) => n.fix);
  // ระหว่างนำทาง: ส่วนที่ผ่านมาแล้วเป็นสีเทา
  const passed = navigating && current && fix ? [...current.coordinates.slice(0, segment + 1), fix.position] : null;

  return (
    <MapContainer center={BANGKOK} zoom={11} className="map" zoomControl={false}>
      <TileLayer
        // แผนที่ OSM มาตรฐาน (ไม่ต้องใช้ API key) ลดความสดของสีด้วย CSS (.leaflet-tile-pane) ให้เส้นทางเด่น
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      {!navigating && <ClickToPin />}
      <FitToRoute coords={current?.coordinates} enabled={!navigating} />
      <InvalidateOn dep={navigating} />

      {!navigating && routes.map((r, i) =>
        i === selectedRoute ? null : (
          <Polyline
            key={i}
            positions={r.coordinates}
            pathOptions={{ color: "#5a646b", weight: 5, opacity: 0.6, dashArray: "2 9", lineCap: "round" }}
            eventHandlers={{ click: () => set({ selectedRoute: i }) }}
          />
        ),
      )}
      {current && (
        <>
          <Polyline positions={current.coordinates} pathOptions={{ color: "#074d37", weight: 10, opacity: 0.35 }} />
          <Polyline positions={current.coordinates} pathOptions={{ color: "#FFFFFF", weight: 8 }} />
          <Polyline positions={current.coordinates} pathOptions={{ color: "#0B6E4F", weight: 5 }} />
          {passed && <Polyline positions={passed} pathOptions={{ color: "#9aa49e", weight: 5 }} />}
        </>
      )}
      {navigating && <UserLayer />}

      {tollsOnRoute.map((p) => (
        <Marker key={p.id} position={[p.lat, p.lng]} icon={tollIcon}>
          <Tooltip direction="top">{p.name}</Tooltip>
        </Marker>
      ))}
      {from && <Marker position={from.position} icon={pinIcon("ก", "from")} />}
      {to && <Marker position={to.position} icon={pinIcon("ข", "to")} />}
    </MapContainer>
  );
}
