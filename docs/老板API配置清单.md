# 西湖入画 · 老板 API 配置清单

**现在可以直接开工，必填项为零。** 2026-12-26 匿名实测，12 项里 10 项读到数据，2 项受站点限制。只有想让云端按日期裁出西湖小图、组合卫星波段时，才值得配一组 CDSE 凭据。它不会提高原图分辨率。

| 你要做什么 | 能得到什么 |
| --- | --- |
| A 类 · 不用注册，先用 7 项 | OSM、Geofabrik 浙江核湖岸和堤桥，GLO-30 看山脊，Sentinel-2 看湖面和林地色块，CNBH 看东岸楼高，CHMv2 看树冠，WorldCover 分水陆。 |
| A 类 · 不用注册，另 3 项按需用 | OpenAerialMap 只查到公里级卫星图。Hznu Facade 可看杭州立面，没确认具体楼址。UGS-1m 绿地包里有杭州文件，湖区边界待查。 |
| 交给工程侧复查，无需申请 Key | 3D-GloBFP 找到对应网格，Figshare 返回 403。GHS-BUILT-H 入口在维护。两项均未取得杭州原件。 |

## B 类 · 可选的 Copernicus Data Space（CDSE）

1. 打开 [官网](https://dataspace.copernicus.eu/)，点右上角头像 → **REGISTER**，注册后到邮箱验证。[注册图解](https://documentation.dataspace.copernicus.eu/Registration.html)
2. 登录 [User Settings](https://shapps.dataspace.copernicus.eu/dashboard/#/account/settings)，找到 **OAuth clients → Create**。取名 `westlake-local`，选到期日，保持 **SPA** 不勾选，再点 **Create**。[官方步骤](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Overview/Authentication.html)
3. 在本分支根目录打开 `.env.local`。没有时把下方模板保存为这个文件。把 **Client ID** 和 **Client secret** 分别贴到对应等号后，保存再关弹窗。Secret 只显示一次。只填在本机，不要把值发到聊天、截图或网页前端。
4. 在项目终端运行 `python3 scripts/check_geo_apis.py`。看到“认证通过，目录可读”即配好。只需反馈成功或提示文字。两项都不填也能用公开数据。

[普通用户免费额度](https://documentation.dataspace.copernicus.eu/Quotas.html)中，Sentinel Hub 每月 10,000 次请求、10,000 处理单元（PU），每分钟分别 300 次、300 PU。两项分开计量，一次请求可能消耗多个 PU。最多 10 个有效客户端，普通用户不含 Batch Processing。以平台最新显示为准。

**七项基础数据已完成下载与对齐，无需重复操作。** [查看结果](./西湖七源实测对齐报告.md)或用 `python3 scripts/plan_westlake_fetch.py` 看清单。[逐项证据和执行方法](./数据源实测与拉取说明.md)

## 复制到本机 .env.local 的模板

```dotenv
# 仅当需要云端裁图时填写，不能用登录密码代替
CDSE_CLIENT_ID=
CDSE_CLIENT_SECRET=
```
