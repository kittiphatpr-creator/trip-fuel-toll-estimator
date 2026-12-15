"""
สร้าง public/places-th.json (จังหวัด 77 + อำเภอ/เขต 928) สำหรับแนะนำสถานที่ทันทีระหว่างพิมพ์ โดยไม่ต้องรอ API

ที่มาข้อมูล: OpenGISData-Thailand โดย chingchai (CC BY 4.0)
  https://github.com/chingchai/OpenGISData-Thailand
  ใช้ไฟล์ provinces.geojson และ districts.geojson (ใช้เฉพาะชื่อและจุดกึ่งกลาง lat/lon ไม่ใช้รูปขอบเขต)

วิธีใช้:
  python3 scripts/build_places.py <provinces.geojson> <districts.geojson> public/places-th.json

ตำแหน่งของ "จังหวัด" ใช้จุดกึ่งกลางของอำเภอเมืองของจังหวัดนั้น (ใกล้ตัวเมืองกว่าจุดกึ่งกลางทั้งจังหวัด)
กรุงเทพฯ ไม่มีอำเภอเมือง จึงใช้จุดกึ่งกลางของจังหวัด
"""
import json
import sys


def main(prov_path: str, dist_path: str, out_path: str) -> None:
    provinces = [f["properties"] for f in json.load(open(prov_path, encoding="utf-8"))["features"]]
    districts = [f["properties"] for f in json.load(open(dist_path, encoding="utf-8"))["features"]]

    muang = {d["pro_th"]: d for d in districts if d["amp_th"] == "เมือง" + d["pro_th"]}
    rows = []
    for p in sorted(provinces, key=lambda x: x["pro_th"]):
        src = muang.get(p["pro_th"], p)
        rows.append({"t": "p", "n": p["pro_th"], "e": p["pro_en"], "lat": round(src["lat"], 5), "lon": round(src["lon"], 5)})
    for d in sorted(districts, key=lambda x: (x["pro_th"], x["amp_th"])):
        rows.append({
            "t": "d",
            "n": d["amp_th"],
            "e": d["amp_en"],
            "p": d["pro_th"],
            "lat": round(d["lat"], 5),
            "lon": round(d["lon"], 5),
        })

    out = {
        "source": "OpenGISData-Thailand by chingchai, CC BY 4.0, https://github.com/chingchai/OpenGISData-Thailand",
        "places": rows,
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    print(f"wrote {len(rows)} places to {out_path}")


if __name__ == "__main__":
    main(*sys.argv[1:4])
