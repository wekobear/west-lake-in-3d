"""Small, offline SVG for the report, using project XY without re-scaling one axis."""
import shapely as sh


def figure(old, current, rows, output):
    svg = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1060 620" width="1060" height="620">',
           '<title>小瀛洲水域变化与东岸楼高复核候选</title>',
           '<rect width="1060" height="620" fill="#faf9f4"/>',
           '<g font-family="PingFang SC,Microsoft YaHei,sans-serif" fill="#193b40">']
    def label(x, y, s, size=15, color="#193b40"):
        svg.append(f'<text x="{x}" y="{y}" font-size="{size}" fill="{color}">{s}</text>')

    def path(poly, color, **attrs):
        d = ""
        for p in sh.get_parts(poly):
            if p.geom_type != "Polygon" or not p.area:
                continue
            for ring in (p.exterior, *p.interiors):
                d += "M" + " ".join(f"{59+(x+136)*1.15:.1f},{108+(-y-220)*1.15:.1f}" for x, y in ring.coords) + "Z"
        style = " ".join(f'{k}="{v}"' for k,v in attrs.items())
        svg.append(f'<path d="{d}" fill="{color}" fill-rule="evenodd" {style}/>')

    label(36, 43, "小瀛洲  /  水域边界", 23)
    label(36, 72, "2026 年 7 月底稿与 12 月 OSM 叠合，北向上", 15)
    box = sh.box(-156, -590, 240, -220)
    path(box, "#eee9d8")
    path(current & box, "#b4d9e2")
    path((old-current) & box, "#b54222")
    path((current-old) & box, "#136453")
    path(current & box, "none", stroke="#235968", **{"stroke-width": "0.75"})
    label(57, 141, "北 ↑", 15)
    label(240, 266, "内湖", 18)
    svg.append('<path d="M62 493v6h115v-6" stroke="#193b40" stroke-width="2" fill="none"/>')
    label(62, 485, "100 m", 14)
    label(36, 562, "■ 旧图为水", 16, "#b54222")
    label(177, 562, "■ 新图为水", 16, "#136453")
    label(319, 562, "■ 两图均为水", 16, "#427c8d")

    label(553, 43, "东岸  /  楼高复核", 23)
    label(553, 72, "CNBH 中位数减 R47 楼高，单位为米", 15)
    group = [r["delta"] for r in rows if "delta" in r]
    edges = [-float("inf"), 0, 5, 10, 15, 20, 25, float("inf")]
    counts = [sum(lo <= d < hi for d in group) for lo, hi in zip(edges, edges[1:])]
    labels = ["< 0", "0–5", "5–10", "10–15", "15–20", "20–25", "≥ 25"]
    for i, count in enumerate(counts):
        y = 121+i*51
        color = "#b54222" if i == 0 else "#19685d" if i >= 3 else "#82aba1"
        label(553, y+21, labels[i].replace("<", "&lt;"), 16)
        width = count/max(counts)*330
        svg.append(f'<rect x="636" y="{y}" width="{width:.2f}" height="28" fill="{color}"/>')
        label(646+width, y+21, str(count), 17)
    label(553, 513, f"共 {len(group)} 栋  ·  左闭右开  ·  数字为栋数", 16)
    label(553, 562, "估高仅用于筛查，不直接覆盖楼层或测量记录。", 16)
    label(36, 600, "© OpenStreetMap contributors · ODbL 1.0    /    CNBH-10m, 2020 · CC BY 4.0    /    西湖入画 R47", 13, "#526569")
    svg.append("</g></svg>")
    output.write_text("\n".join(svg)+"\n",encoding="utf-8")
