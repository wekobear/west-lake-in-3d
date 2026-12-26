#!/usr/bin/env python3
"""默认仅列出计划。显式传 --execute 才下载原始文件，不解压、不重投影、不改模型。"""
import argparse
import hashlib
from http.client import HTTPException
import os
from pathlib import Path
import tempfile

from westlake_geo import CORE, ROOT, SKYLINE, SOURCES, open_public, valid_header


def bbox(value):
    try:
        w, s, e, n = map(float, value.split(","))
    except ValueError:
        raise argparse.ArgumentTypeError("按 西,南,东,北 输入四个数字") from None
    if not (-180 <= w < e <= 180 and -90 <= s < n <= 90):
        raise argparse.ArgumentTypeError("请检查经纬度范围和西南东北顺序")
    return w, s, e, n


def contains(outer, inner):
    return (outer[0] <= inner[0] and outer[1] <= inner[1]
            and outer[2] >= inner[2] and outer[3] >= inner[3])


def local(lon, lat):
    return (lon - 120.140) * 96250, (lat - 30.245) * 110857


def describe(title, box):
    x0, y0 = local(*box[:2])
    x1, y1 = local(*box[2:])
    print(f"{title} {box} → XY 米 ({x0:.1f}, {y0:.1f}) 至 ({x1:.1f}, {y1:.1f})")


def fetch(folder: Path, asset):
    """仅写入新文件。避免 HTML 错页、截断文件和校验失败的包混进原始数据。"""
    if not folder.resolve().is_relative_to(ROOT):
        raise ValueError("目录超出工作树")
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / asset.filename
    if path.exists() or path.is_symlink():
        print(f"保留已有 {path.relative_to(ROOT)}（本次未校验）")
        return
    temp = None
    try:
        with open_public(asset.url, 90) as response:
            length = int(response.headers.get("Content-Length", "0"))
            if response.status != 200 or (asset.size and length and length != asset.size):
                raise ValueError("版本或响应状态变化")
            expected = asset.size or length
            # OSM full.json 使用 chunked，完整解析 JSON 和关系 ID 代替 Content-Length。
            is_json = path.suffix == ".json"
            limit = 2_000_000 if is_json else 256_000_000
            if (not expected and not is_json) or (not asset.size and expected > limit):
                raise ValueError("需重新确认文件长度")
            sha = hashlib.sha256()
            md5 = hashlib.md5(usedforsecurity=False) if asset.md5 else None
            first = response.read(limit + 1 if is_json else 1024)
            if is_json and not expected:
                expected = len(first)
            if is_json and len(first) > limit:
                raise ValueError("关系超过小样本上限")
            if not valid_header(path.name, first):
                raise ValueError("文件内容不符")
            with tempfile.NamedTemporaryFile(dir=folder, suffix=".part", delete=False) as out:
                temp = Path(out.name)
                chunk = first
                while chunk:
                    out.write(chunk)
                    if out.tell() > expected:
                        raise ValueError("长度超限")
                    sha.update(chunk)
                    if md5:
                        md5.update(chunk)
                    chunk = response.read(1024 * 1024)
                if out.tell() != expected or (md5 and md5.hexdigest() != asset.md5):
                    raise ValueError("长度或摘要不符")
        os.link(temp, path)  # 同目录原子发布，目标若被其他进程先创建则失败
        print(f"已保存 {path.relative_to(ROOT)}  SHA256 {sha.hexdigest()}")
    finally:
        if temp:
            temp.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--core", type=bbox, default=CORE, help="核心框 西,南,东,北")
    parser.add_argument("--skyline", type=bbox, default=SKYLINE, help="天际线框 西,南,东,北")
    parser.add_argument("--source", action="append", choices=[s.key for s in SOURCES],
                        help="指定源，可重复。默认选七项基础数据，详见清单")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true", help="仅打印计划（默认）")
    mode.add_argument("--execute", action="store_true", help="立即联网下载选中源的完整原件，可能达数 GB")
    args = parser.parse_args()
    if not contains(args.skyline, args.core):
        parser.error("天际线框必须包含核心框")
    selected = [s for s in SOURCES if (s.key in args.source if args.source else s.batch)]
    ready = contains(CORE, args.core) and contains(SKYLINE, args.skyline)
    print("原件下载" if args.execute else "离线计划 · 不联网、不创建数据目录")
    describe("西湖核心", args.core)
    describe("杭州天际线", args.skyline)
    print("原始坐标按元数据转 WGS84（经、纬）→ 按目标框裁切 → 沿用 R47 局部米制近似")
    print("X 东=(经度−120.140)×96250，Y 北=(纬度−30.245)×110857，Z 上=高程−同基准湖面，GLB=(X,Z,−Y)")
    print("树高和楼高是离地高度，需另加地面。下列裁切和转换属于后续处理。")
    for s in SOURCES:
        state = "待核" if not s.assets else "选中" if s in selected else "未选"
        print(f"[{state}] {s.name} → data/raw/{s.key}/  {s.plan}")
        if s in selected:
            for asset in s.assets:
                size = f"{asset.size / 1e6:.1f} MB" if asset.size else "随源更新"
                print(f"       {asset.filename}  {size}")
    assets = [(s, a) for s in selected for a in s.assets]
    fixed = sum(a.size for _, a in assets)
    print(f"已选 {len(assets)} 个文件，固定部分 {fixed / 1e6:.1f} MB，另有 {sum(not a.size for _, a in assets)} 个可变文件。")
    if not ready:
        print("超出已核查的固定选片范围，需重查覆盖。框只决定裁切计划，不在线裁图。")
    if not args.execute:
        return 0
    if not ready or any(not s.assets for s in selected):
        parser.error("有范围或分片尚未核实，本次未下载")
    failed = False
    for source, asset in assets:
        try:
            fetch(ROOT / "data" / "raw" / source.key, asset)
        except (OSError, HTTPException, ValueError, KeyError, TypeError, AttributeError) as exc:
            failed = True
            print(f"失败 {source.key}/{asset.filename}（{type(exc).__name__}），请复查连通性、文件版本与本机目录")
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
