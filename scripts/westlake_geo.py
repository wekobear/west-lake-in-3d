"""西湖入画的已核查资产。固定样本用于复测，严禁把签名地址或密钥放在这里。"""
from dataclasses import dataclass
import json
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
CORE = (120.10, 30.21, 120.18, 30.28)
SKYLINE = (120.03, 30.16, 120.30, 30.35)
USER_AGENT = "WestLakeGeo/0.1 (public data verification)"
OVERPASS = "https://overpass-api.de/api/interpreter?" + urlencode({
    "data": "[out:json][timeout:15];rel(2308774);(._;>>;);out body qt;"
})
SCENE = "S2A_51RTP_20261130_0_L2A"
S2_PREFIX = f"https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/51/R/TP/2026/11/{SCENE}"
DEM = "Copernicus_DSM_COG_10_N30_00_E120_00_DEM"
CHM = "https://dataforgood-fb-data.s3.amazonaws.com/forests/v2/global/dinov3_global_chm_v2_ml3/chm"
GHS = "GHS_BUILT_H_AGBH_E2018_GLOBE_R2023A_54009_100"
GHS_URL = f"https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_BUILT_H_GLOBE_R2023A/{GHS}/V1-0/{GHS}_V1_0.zip"
GRID_URL = "https://zenodo.org/api/records/15487006/files/world_grid.zip/content"
FIG_URL = "https://api.figshare.com/v2/articles/28906499"
OAM_SEARCH = "https://api.openaerialmap.org/meta?bbox=120.10,30.21,120.18,30.28&limit=20"


@dataclass(frozen=True)
class Asset:
    filename: str
    url: str
    size: int = 0  # 0 表示随源站更新，下载时校验实际响应长度
    md5: str = ""  # 发布方给出的文件校验值


@dataclass(frozen=True)
class Source:
    key: str
    name: str
    plan: str
    assets: tuple = ()
    batch: bool = False


SOURCES = (
    Source("osm", "OSM", "核心｜西湖关系 2308774 及成员，WGS84 内外环", (
        Asset("2308774.full.json", OVERPASS),
    ), True),
    Source("geofabrik", "Geofabrik 浙江", "双区｜浙江 PBF 按双框裁切，保留完整 way/relation，与 OSM 按 ID 和版本去重", (
        Asset("zhejiang-latest.osm.pbf", "https://download.geofabrik.de/asia/china/zhejiang/zhejiang-latest.osm.pbf"),
    ), True),
    Source("dem", "Copernicus GLO-30", "双区｜4326，DSM 连续高程，核 EGM2008 湖面基准及树冠影响", (
        Asset(f"{DEM}.tif", f"https://copernicus-dem-30m.s3.amazonaws.com/{DEM}/{DEM}.tif", 47859448),
    ), True),
    Source("sentinel2", "Sentinel-2 L2A", "双区｜32651，RGB 双线性，SCL 最近邻剔除云影，保留反射率比例与偏移", tuple(
        Asset(f"{SCENE}_{band}.tif", f"{S2_PREFIX}/{band}.tif", size)
        for band, size in (("B04", 231846939), ("B03", 229649319), ("B02", 223330507), ("SCL", 4466890))
    ), True),
    Source("oam", "OpenAerialMap", "核心｜仅三景低分卫星图，按各自投影读取，不用于描岸", tuple(
        Asset(f"{file_id}.tif", f"https://oin-hotosm-temp.s3.amazonaws.com/{group}/0/{file_id}.tif", size)
        for group, file_id, size in (
            ("60fbca155a90f10006fd2fc3", "60fbca155a90f10006fd2fc4", 120858),
            ("61247198b7012200056b5ca1", "61247198b7012200056b5ca2", 120858),
            ("61248e1eb7012200056b5ca7", "61248e1eb7012200056b5ca8", 104644),
        )
    )),
    Source("globfp", "3D-GloBFP", "双区｜网格 2434，待 Figshare 核实浙江分包、.prj 和高度字段"),
    Source("cnbh", "CNBH-10m", "双区｜32651，按街区统计有效高度，排除 NaN", (
        Asset("CNBH10m_X121Y31.tif", "https://zenodo.org/api/records/7923866/files/CNBH10m_X121Y31.tif/content",
              335234763, "72fccc03160010daeb697220e2c0db1b"),
    ), True),
    Source("ghsl", "GHS-BUILT-H", "天际线｜待 JRC 恢复选局部分片，ESRI:54009，街区均高，勿套单栋"),
    Source("hznu", "Hznu Facade", "天际线｜非空间样本，立面节奏参考，不强行配准", (
        Asset("k387xkyc5f-1.zip", "https://data.mendeley.com/public-api/zip/k387xkyc5f/download/1", 3082193348),
    )),
    Source("chmv2", "CHMv2", "双区｜3857，拼接东西两片后取冠高，避免与 DSM 重复叠高", (
        Asset("1321210303.tif", f"{CHM}/1321210303.tif", 191404647),
        Asset("1321210312.tif", f"{CHM}/1321210312.tif", 88300648),
    ), True),
    Source("worldcover", "ESA WorldCover", "双区｜4326，v200 的分类码最近邻，核水面、树木与建成区", (
        Asset("ESA_WorldCover_10m_2021_v200_N30E120_Map.tif",
              "https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N30E120_Map.tif",
              93443932),
    ), True),
    Source("ugs", "UGS-1m", "核心｜V2 绿地包只取 hangzhou.tif 分析，核 CRS 与有效边界后最近邻重采样", (
        Asset("UGS-1m.zip", "https://china.scidb.cn/download?fileId=63e14145f4ef407916cadb04",
              1411548295, "15fedcd56d7c77a1d3f93c41f3624d7b"),
    )),
)


def open_public(url, timeout, sample=False):
    headers = {"User-Agent": USER_AGENT, "Accept-Encoding": "identity"}
    if sample:
        headers["Range"] = "bytes=0-1023"
    return urlopen(Request(url, headers=headers), timeout=timeout)


def valid_header(filename, data):
    if filename.endswith(".tif"):
        return data[:4] in (b"II*\0", b"MM\0*", b"II+\0", b"MM\0+")
    if filename.endswith(".zip"):
        return data.startswith(b"PK\x03\x04")
    if filename.endswith(".pbf"):
        return b"OSMHeader" in data[:64]
    if filename.endswith(".json"):
        doc = json.loads(data)
        elements = doc["elements"]
        return (not doc.get("remark") and any(e.get("type") == "node" for e in elements)
                and any(e.get("type") == "way" for e in elements)
                and any(e.get("type") == "relation" and e.get("id") == 2308774
                        and e.get("tags", {}).get("name") == "西湖" for e in elements))
    return False
