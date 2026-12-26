# 西湖入画｜杭州西湖三维复原与交互导览

[打开项目建档与交接文档](./西湖入画｜杭州西湖三维复原与交互导览.md)

## 西湖十景 · 本地候选 · v0.2.1

先挂载原有的「西湖入画 v0.1.1」归档，或将 `WESTLAKE_ARCHIVE_GUIDE` 指向归档中的 `outputs/guide`。运行 `XH_HOST=127.0.0.1 XH_PORT=5230 python3 -B guide/local.py`，打开[宋画导览](http://127.0.0.1:5230/)，按 Ctrl+C 停止服务。

- 点左下「西湖十景」选景，进入「诗文 · 机位 · 游线」查阅湖山志和模型图鉴。Tab 和 Shift+Tab 在当前弹窗或抽屉内循环，Esc 先关最上层并回到入口。点「电影巡游」连看十景，拖动画面或按 Esc 接管。
- 点右上天时按钮切换四时、拖动日光弧线、开关五个图层。默认「节气预设」，点「更新天气」才查询 Open-Meteo，结果标注来源。
- 点右下视角按钮换到画舫或步行，选「回到开卷」返回夕照全景。右上相机从当前 WebGL 画面导出 1920×1080 PNG。

[五景原导览](http://127.0.0.1:5230/?classic=1)保留原地图、十条游线、跟拍及 R61 影片。也可直接查看[白堤](http://127.0.0.1:5230/#duan/390)、[图鉴](http://127.0.0.1:5230/#catalog)或[静态底图](http://127.0.0.1:5230/?flat=1)。

[导览与资产](guide/README.md) · [验收方法](tests/README.md) · [视觉与数据](docs/v0.2-visual-api-blueprint.md) · [气象与坐标](docs/API-LAYERS-SPEC.md) · [Blender 续拍草案](blender_r63/README.md)

## 第一人称湖上漫游 · v0.2.1 本地候选

双击 [启动.command](./guide/启动.command)，或用 `XH_PORT=5230 python3 guide/local.py --open` 启动。服务运行后可从[断桥](http://127.0.0.1:5230/roam.html)、[白堤树荫](http://127.0.0.1:5230/roam.html?spot=bai)或[空中看雷峰塔](http://127.0.0.1:5230/roam.html?spot=lei&mode=fly&hour=late)进入。[操作与重建](./guide/README.md) · [数据与署名](./guide/sources.html) · [本地 12 源清单](./guide/geo/geo.json)

## 地图与遥感数据工作台

[西湖七源实测对齐报告](./docs/西湖七源实测对齐报告.md) · [R63+ 局部坐标与岸线](./data/alignment/r63_reference.json) · [东岸建筑复核清单](./data/alignment/building_review.json)

截至 2026-12-26，12 源 18 个原件均已校验。七源报告记录第一轮对齐。原件与中间产物保留在本机，漫游加载预先生成的地理资产。

[老板 API 配置清单](./docs/老板API配置清单.md) · [12 项实测与拉取说明](./docs/数据源实测与拉取说明.md) · [参考账号迭代思路](./docs/参考账号迭代思路拆解.md)

在项目根目录运行 `python3 scripts/check_geo_apis.py` 做小样本联网预检，加 `--dry-run` 可离线查看配置。运行 `python3 scripts/plan_westlake_fetch.py` 查看双框、目录和体积。两条命令默认均不下载大包。公开数据无需配置，只有可选的云端裁图需要本机 `.env.local`。

## 原始建档

原始建档记录 2026 年 12 月 13 日封存的 `v0.1.1`。五景精模与导览为 R62，全湖底模沿用 R47。完整影片为 R61，实拍感盲评未通过。R62 白堤复拍仅存 86 帧，未剪入全片。

主文档收录常用入口、五景十线、文件地图与校验方法、候选数据源、分阶段计划和待测验收表。工程保存在 SSD 只读映像，后续编辑先复制到新的可写目录。
