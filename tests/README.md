# 西湖入画 v0.2.1 本地核验

挂载归档，使用本机 Chrome、Node 24 和 Playwright（安装位置见下）。在仓库根目录执行 `XH_HOST=127.0.0.1 XH_PORT=5230 python3 -B guide/local.py`。另一个终端执行以下命令，结束后在服务终端按 Ctrl+C。

```sh
export XH_PORT=5230
node scripts/build_guide.mjs --check
node src/content/xihuScenicData.verify.mjs
python3 -B tests/pack.py --running
python3 -B tests/assets.py
python3 -B tests/v021-privacy.py
python3 -B tests/v021-assets.py
node tests/models.cjs
node tests/v021-views.cjs
node tests/v021-library.cjs
node tests/v021-mobile.cjs
node tests/v021.cjs
node tests/tour.cjs
```

- `pack.py --running` 复用已启动的服务检查区域包和分段读取，不另开端口。`tour.cjs` 从 `?classic=1` 进入五景导览。
- `v021-privacy.py` 检查启动器、运维脚本和说明文档的访问限制，扫描仓库和预览 PNG，核对三类文本块、压缩形式、缓存和分段响应。
- `v021-library.cjs` 在四个视口切换湖山志卷册和篇目，检查图鉴模式、区域、搜索和清空后的焦点。两种列表均用 Enter 和触摸或鼠标连续翻至末页，逐页核对新增首项焦点及中心命中，检查 Tab 顺序和 Esc 归焦。
- `v021-mobile.cjs` 需要 Playwright WebKit 及本机 Metal Chrome。追加 `iphone` 可单跑 iPhone 13 Pro 的 3× 触屏模拟，覆盖 390×844 全屏、390×664 浏览器可视区、844×390 横屏，另测 320–900px 的关键宽度及 120% 字号。设置 `XH_EVIDENCE` 可保存各视口记录及主屏、十景、天时、巡游四张高清 PNG。
- 同一脚本的 `webkit` 和 `chromium` 模式以 DPR 1 检查手机与桌面的底栏、画卷、视角、巡游字幕、天气、湖山志及图鉴，另测安全区、地址栏收放、软键盘平移和横屏下载提示。Chrome 通过 CDP 在列表内横滑和竖滑，核对滚动量、相机与观察点。可在模式后追加高度，如 `chromium 390`。
- 旧版 WKWebView 会丢弃逗号分隔的 `@container` 规则，新版 Playwright WebKit 仍可能通过。紧凑布局应始终可用，宽版由容器宽高同时满足条件时开启。复核时可用 iOS 26.2 模拟器检查 Shadow DOM 内的实际 CSS 规则、标题与天时间距以及底栏两端外距。
- `v021-assets.py` 从同源服务顺序读取全部 109 个 GLB，核对分块、大小、531 个源几何编号、缓冲区范围与放置矩阵总长。
- `v021-views.cjs` 检查四种画幅下十景的三种视角和 36 个资料机位。向下射线检查相机高度，面向目标的射线检查前 92% 路径内的 `lake.glb` 和城市建筑，留出目标自身的体积。另验 `#duan/258` 近景直达与返回。
- `v021.cjs` 以 DPR 1、正常动效和 Metal 运行，按高度参数可仅跑个别视口。390 宽的两个视口为触屏模拟。就绪时间含雷峰塔精模、片头消隐和 GPU finish，取单次样本。四种光景分别从当前三维画布读取 42×26 RGB 样本，比较相邻状态平均绝对差。检查 HUD 留白、热区、重叠、触摸、键盘、滚动、五个图层、三视角、十景落点、巡游自动换景及 Esc，实际下载、解码和检查 PNG 画面。控制台错误、警告、页面异常、外部资源请求、HTTP 错误均会使检查失败。
- 390×568 模拟限流，390×844 模拟无响应，1440×900 经本机服务访问真实上游，1920×1080 使用带当前时间戳的接口样例。样例仅验证成功路径。分辨率、控制台、坐标及像素记录写到 `scratch/v021/`，四张实拍图默认写到 `/tmp/xihu-v021-*.png`，可用 `XH_EVIDENCE` 指向已有输出目录。另测三个抽屉、湖山志和模型图鉴的双向键盘循环，选景字幕和巡游显示期间第一次 Esc 只关闭顶层界面并归焦。

## v0.2.0 历史验收

以下脚本的全景控件针对 v0.2.0。复核旧版时使用对应工作树。

在仓库根目录操作。需要已挂载的 R62 导览目录、Python 3.10 以上、Node.js、Google Chrome 和可从 Node 加载的 Playwright。本机使用 Apple Silicon 与 Chrome 的 Metal 后端。浏览器运行时无需 CDN。若已有 Playwright，直接使用已有模块路径。缺少时可仅在忽略目录下安装测试工具。

```sh
npm install --prefix "$PWD/scratch/browser" --no-save playwright@1.63.0
export NODE_PATH="$PWD/scratch/browser/node_modules"
```

## 本地候选

服务和测试共用 `XH_PORT`，默认值为 5209。若已有预览在运行，在两个终端分别设置相同的空闲端口，例如 `export XH_PORT=56055`。在第一个终端运行 `python3 -B guide/local.py`，在另一个终端依次执行以下检查。测试结束后仅停止本次启动的服务。原导览回归测量、截图及页面状态放在 `scratch/r63-compare/`，同名结果会更新。

```sh
python3 -B tests/pack.py
python3 -B tests/assets.py
node tests/v020.cjs
node tests/round1.cjs
node tests/markers.cjs
node tests/cruise.cjs
node tests/panel.cjs
node tests/tour.cjs
node tests/links.cjs
node tests/models.cjs
node tests/motion.cjs
node tests/capture.cjs R63
node tests/load.cjs R63
```

- `pack.py` 检查数据包长度、多边形内外环、三角形朝向、建筑分类、远景覆盖和四个林冠区域。直接从只读归档 `lake.glb` 解出 20,032 个湖面三角形，对最终量化数据逐片检查建筑投影与水面不相交，所有林冠样点距水面至少 3 米。另在两个系统分配的临时端口检查默认回环和显式全网卡绑定以及分段读取，结束自动关闭。
- `v020.cjs` 在四视口用 Chrome Metal、DPR 1、常规动效实测全湖加载、五种天气时辰、刷新、画质、三种视角、指北、地图搜索分类和高亮、键盘循环、回焦、路线与地标跳转、返回原位、三种巡游接管及近景。加载时间从导航到全湖地表与区域包就绪、开屏消失再等两帧并调用 GL finish。帧率按 3 秒内主相机渲染提交的首末时间计算，单独统计常态与移动，不计镜像，不清理系统磁盘缓存。用 `node tests/v020.cjs 844` 可只跑一种高度。避免同时运行其他图形测试。
- `round1.cjs` 在两种手机尺寸逐像素检查巡游退出按钮，四视口测地图搜索单次回车和回焦，拖动检查题签避让。用正常动效在第二段 350 和 600 毫秒时按 Esc，静置 4 秒再拖动，逐帧核对高空光照与林冠。另测触摸、拖动、按钮中断和单独移除补间。截图和结果保存在 `scratch/round1/`。
- 环湖对比取 DPR 1、减弱动态效果下的 PNG。1440×900 取 (970, 240) 至 (1340, 356)，390×844 取 (55, 250) 至 (307, 350)，左上包含、右下排除。灰度按 0.2126 R + 0.7152 G + 0.0722 B 计算，以排序后向下取整的 P95−P5 检查晴昼、晨雾及烟雨，三者均须达到 15。
- `markers.cjs` 在 1440×900 和 1920×1080 上分别以常规及减弱动效进入环湖视角，检查可见题签连同下挂线及圆点的避让，逐一点击投影圆心并核对地址，包含断桥 (505, 380)。
- `cruise.cjs` 在 390×844、1440×900 晴昼、常规动效下分别实时跑完九段，验证各精模在前一段完成离屏预热。自点击起直到交还控制，连续记录主相机提交结束及独立 rAF 回调时的 `performance.now()`，跨段间隔计入后一段。任一间隔或 Long Task 达到 150 ms 就失败。另核对实际装入的几何面数、倒影和白堤两条长链。六次预热分别记录从点击到启动、几何完成、离屏镜面完成和切章的毫秒数，须在前一章观察到完成且至少提前 1 秒。测量过程中不截图，避免读回开销。原始序列、机位和分段统计存于 `scratch/round3/cruise-{宽度}.json`。独测任一视口可追加宽度，例如 `node tests/cruise.cjs 390`。`v020.cjs` 的截图和 JSON 仍在 `scratch/v020-shots/`。
- `assets.py` 检查归档映射、本地优先、自定义路径、穿越与符号链接、GET/HEAD、Range、缓存和史料摘要。逐一校验 109 个 GLB 的文件头及声明长度，不全量解码。
- `panel.cjs` 在四视口的三维及静态模式验证关面板后焦点归位及后续 Tab 顺序，另测短屏切景首次展开回顶。两种手机尺寸下逐一检查五景非路线态的文字与圆点边界、隐藏点的 Tab 顺序和十条游线。所有可见圆点均检查直径 44 CSS 像素内的整数坐标和 64 个圆周点，再用触摸事件验证圆心和三处已知问题点能退出路线。
- `models.cjs` 关闭浏览器 HTTP 缓存，逐包用导览自身的加载器解析全部 GLB，检查 531 个网格的归属、索引面数、包围球、材质和矩阵总长度。此项会从映像读取约 1.07 GB，不导出二进制文件。
- `tour.cjs` 以减弱动态效果在 390×568、390×844、1440×900、1920×1080 运行全湖、五景十线、精模、时辰、图鉴、键盘焦点、影片分章及静态图。断言页面无脚本或控制台错误、HTTP 错误、外站请求、横向溢出及小于 44 像素的可见操作控件。可追加视口高度单独执行，如 `node tests/tour.cjs 568`。时间取就绪后再等两次动画帧回调，含正常操作的上下文。
- `links.cjs` 启用常规动效，为每个直达链接新建页面。在 390×844、DPR 2 和 1440×900、DPR 1 检查 `#catalog`、`#duan/B5`、`#duan/390`、`#ping/G4`。
- `motion.cjs` 另测时辰过渡、模拟拖动与双指缩放、横屏、全件和局部。最后主动注入无 Range、缺损清单及损坏的总览模型，预期出现相应告警，核对保底画面与重试。
- `load.cjs` 在 390×844、1440×900 各开三组新浏览器上下文，每组首访后同页回访。以减弱动态效果测总览就绪且开屏消失、B5 精模就绪及 B5 切换到 390，就绪后再等两次动画帧并调用 `gl.finish()`。传输量是该时间点的 Resource Timing 快照。系统磁盘缓存与 GPU 缓存未清空。建议单独运行，保留原始波动。

## 复现前后对照

原版和候选共用端口，须先停掉当前服务。启动原版时指定端口并关闭 Python 字节码缓存，保持归档只读。

```sh
export WESTLAKE_ARCHIVE_GUIDE="${WESTLAKE_ARCHIVE_GUIDE:?请先设置只读归档中 outputs/guide 的路径}"
XH_PORT="${XH_PORT:-5209}" python3 -B "$WESTLAKE_ARCHIVE_GUIDE/local.py"
```

在另一个终端运行 `node tests/capture.cjs R62` 和 `node tests/load.cjs R62`。关闭原服务，按上面的候选步骤采集 v0.2.0，沿用 R63 目录名。两版均使用 1440×900、390×844、DPR 1 和减弱动态效果。运行 `python3 -B tests/compare.py` 核对画布尺寸、摆放数和页面宽度，18 对近景的相机分量绝对误差不得超过 `1e-6`。全湖和图鉴背景共 4 对单独标注「新全景机位对比」。打开 `scratch/r63-compare/index.html` 核对完整 22 对画面，点击单幅图可看原尺寸。
