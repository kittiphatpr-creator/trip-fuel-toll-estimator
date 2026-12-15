/* Service worker: เปิดแอปได้แม้เน็ตหลุด
 * - หน้าเว็บ (navigation): ลองเน็ตก่อน ถ้าไม่ได้ใช้ฉบับที่เก็บไว้
 * - ไฟล์ใน assets/ (ชื่อมี hash ไม่เปลี่ยนเนื้อหา) และไอคอน: ใช้จากแคชก่อน
 * - fuel-prices.json: ลองเน็ตก่อน (ราคาต้องล่าสุด) ถ้าไม่ได้ใช้ราคาที่เก็บไว้
 * - places-th.json: ใช้แคชทันทีแล้วอัปเดตเบื้องหลัง
 * ไม่แคชแผนที่ เส้นทาง หรือ API ภายนอก (ข้อมูลต้องสดและไม่ควรเก็บแทนผู้ให้บริการ)
 */
const VERSION = "v1";
const SHELL = `shell-${VERSION}`;
const DATA = `data-${VERSION}`;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(["./", "manifest.webmanifest", "icons/icon-192.png"])));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== DATA).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(SHELL).then((c) => c.put("./", copy));
          return res;
        })
        .catch(() => caches.match("./")),
    );
    return;
  }

  if (/\/(assets|icons)\//.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(SHELL).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  if (url.pathname.endsWith("/fuel-prices.json")) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(DATA).then((c) => c.put(url.pathname, copy));
          }
          return res;
        })
        .catch(() => caches.match(url.pathname)),
    );
    return;
  }

  if (url.pathname.endsWith("/places-th.json")) {
    e.respondWith(
      caches.open(DATA).then((c) =>
        c.match(req, { ignoreSearch: true }).then((hit) => {
          const fresh = fetch(req)
            .then((res) => {
              if (res.ok) c.put(req, res.clone());
              return res;
            })
            .catch(() => hit);
          return hit || fresh;
        }),
      ),
    );
  }
});
