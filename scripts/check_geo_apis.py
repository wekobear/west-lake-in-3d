#!/usr/bin/env python3
"""检查固定样本与可选 CDSE 凭据。只输出本地生成的状态，不回显响应、URL 或异常正文。"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPException
import json
import math
import ssl
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, Request, build_opener

from westlake_geo import (Asset, CORE, FIG_URL, GHS_URL, GRID_URL, OAM_SEARCH, ROOT,
                          SOURCES, USER_AGENT, open_public, valid_header)

FIELDS = ("CDSE_CLIENT_ID", "CDSE_CLIENT_SECRET")
TOKEN = "https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token"
CATALOG = "https://sh.dataspace.copernicus.eu/catalog/v1/search"
NETWORK_ERRORS = (OSError, HTTPException, ValueError, KeyError, TypeError, AttributeError, IndexError)


def read_local(path):
    # 不运行 shell，不展开变量，也不读取 .env、全局环境或其它项目的配置。
    try:
        lines = path.read_text(encoding="utf-8-sig").splitlines()
    except FileNotFoundError:
        return {}, ""
    except (OSError, UnicodeError):
        return {}, "无法读取 .env.local，请检查文件权限与 UTF-8 编码"
    values = {}
    for n, line in enumerate(lines, 1):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        key, sep, value = line.partition("=")
        key, value = key.strip(), value.strip()
        if key not in FIELDS:
            continue
        if not sep or key in values:
            return {}, f".env.local 第 {n} 行缺等号或重复定义，已跳过认证"
        if value.startswith(("'", '"')):
            if len(value) < 2 or value[0] != value[-1]:
                return {}, f".env.local 第 {n} 行引号未闭合，已跳过认证"
            value = value[1:-1]
        values[key] = value.strip()
    return values, ""


def reason(exc):
    if isinstance(exc, HTTPError):
        return f"HTTP {exc.code}" + (" 限流，稍后再试" if exc.code == 429 else "")
    if isinstance(exc, URLError):
        exc = exc.reason
    if isinstance(exc, ssl.SSLError):
        return "TLS 连接失败"
    if isinstance(exc, TimeoutError):
        return "请求超时"
    if isinstance(exc, (OSError, HTTPException)):
        return "网络连接失败"
    return "响应格式不符"


def sample(asset, timeout):
    is_json = asset.filename.endswith(".json")
    with open_public(asset.url, timeout, sample=not is_json) as response:
        if "temporary-unavailability" in response.url:
            return False, "跳转维护页"
        data = response.read(2_000_000 if is_json else 1024)
        if not valid_header(asset.filename, data):
            return False, f"HTTP {response.status}，内容与文件格式不符"
        if asset.size and response.status == 206:
            if response.headers.get("Content-Range") != f"bytes 0-1023/{asset.size}":
                return False, "文件长度变化，需复核版本"
        return True, f"HTTP {response.status}"


def public_json(url, timeout):
    with open_public(url, timeout) as r:
        return json.loads(r.read(2_000_000))


def probe(source, timeout):
    stage = ""
    try:
        if source.key == "globfp":
            ok, msg = sample(Asset("world_grid.zip", GRID_URL), timeout)
            if not ok:
                return "待复核", "网格索引 " + msg
            stage = "网格可读，Figshare "
            record = public_json(FIG_URL, timeout)
            matched = any("2434" in f["name"] or "zhejiang" in f["name"].lower()
                          for f in record["files"])
            return "待复核", stage + ("有候选，需核浙江包" if matched else "未定位浙江包")
        if source.key == "ghsl":
            ok, msg = sample(Asset("global.zip", GHS_URL), timeout)
            return "待复核", "全球包 " + msg + ("，待定位杭州分片" if ok else "")
        if source.key == "oam":
            count = int(public_json(OAM_SEARCH, timeout)["meta"]["found"])
            stage = f"核心框命中 {count} 条，"
        codes = []
        for i, asset in enumerate(source.assets, 1):
            ok, msg = sample(asset, timeout)
            if not ok:
                return "待复核", f"{stage}文件 {i} {msg}"
            codes.append(msg)
        note = f"{len(codes)} 个文件 " + "/".join(sorted(set(codes)))
        if source.key == "oam":
            note += "（固定样本为公里级卫星图）"
        return "可读", stage + note
    except NETWORK_ERRORS as exc:
        return "未通过", stage + reason(exc)


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None  # 认证请求仅允许发给下面的两个固定 HTTPS 地址。


def check_cdse(values, timeout):
    client, secret = (values[k] for k in FIELDS)
    form = urlencode({"grant_type": "client_credentials", "client_id": client, "client_secret": secret})
    opener = build_opener(NoRedirect())
    stage = "令牌"
    try:
        req = Request(TOKEN, data=form.encode("ascii"), headers={
            "Content-Type": "application/x-www-form-urlencoded", "User-Agent": USER_AGENT})
        with opener.open(req, timeout=timeout) as r:
            token = json.loads(r.read(65536)).get("access_token")
        if not isinstance(token, str) or not token or not token.isascii() or not token.isprintable():
            return "未取得有效格式的令牌"
        stage = "令牌已签发，目录"
        query = {"bbox": CORE, "datetime": "2026-11-30T00:00:00Z/2026-12-01T00:00:00Z",
                 "collections": ["sentinel-2-l2a"], "limit": 1}
        req = Request(CATALOG, data=json.dumps(query).encode(), headers={
            "Authorization": "Bearer " + token, "Content-Type": "application/json", "User-Agent": USER_AGENT})
        with opener.open(req, timeout=timeout) as r:
            features = json.loads(r.read(512000))["features"]
        if not isinstance(features, list):
            return "令牌已签发，目录响应格式不符"
        return "认证通过，目录可读" + ("，样本日期无命中" if not features else "")
    except NETWORK_ERRORS as exc:
        if stage == "令牌" and isinstance(exc, HTTPError) and exc.code in (400, 401):
            return "认证未通过，请核对 ID、Secret 及有效期"
        return stage + "未通过，" + reason(exc)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dry-run", action="store_true", help="仅检查本地配置，不发出任何网络请求")
    parser.add_argument("--timeout", type=float, default=12, help="单次网络操作超时秒数，默认 12")
    args = parser.parse_args()
    if not math.isfinite(args.timeout) or not 0 < args.timeout <= 120:
        parser.error("超时秒数须大于 0 且不超过 120")
    values, problem = read_local(ROOT / ".env.local")
    print("A 类 · 公开入口（离线预演）" if args.dry_run else "A 类 · 公开入口（小样本探活，不证明整包完整）")
    print("序号  数据源                  状态        证据")
    if args.dry_run:
        rows = [("未联网", "文件头或关系" if s.assets else "索引或恢复情况待核") for s in SOURCES]
    else:
        with ThreadPoolExecutor(max_workers=5) as pool:
            rows = list(pool.map(lambda s: probe(s, args.timeout), SOURCES))
    for i, (source, (state, note)) in enumerate(zip(SOURCES, rows), 1):
        print(f"{i:02}    {source.name:<21} {state:<6}  {note}")
    if not args.dry_run:
        print(f"实测可读 {sum(status == '可读' for status, _ in rows)}/{len(rows)}，其它见逐项原因。")
    print("\nB 类 · CDSE Sentinel Hub（可选，不影响公开下载）")
    if problem:
        print(problem)
        return 2
    for key in FIELDS:
        print(key, "已填" if values.get(key) else "未填")
    missing = [k for k in FIELDS if not values.get(k)]
    if missing:
        print("跳过认证，缺少 " + "、".join(missing))
    elif args.dry_run:
        print("两项已填，离线模式未验证有效性")
    else:
        print(check_cdse(values, args.timeout))
    return 0  # 探活报告生成成功；每项网络与凭据状态单独展示。


if __name__ == "__main__":
    raise SystemExit(main())
