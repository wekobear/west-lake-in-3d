# 白堤续拍与材质试验 · R63 草案

**待老板确认后在可写副本运行。** 本次只做了原始输入的只读预检。未启动 Blender，未补帧、剪辑或替换 R61 影片。

## 1. 核对母版

在本仓库根目录运行。预检只读，需 Python 3.10 以上。原始工程应同时含有 `outputs` 与 `work`。

```sh
archive="${WESTLAKE_ARCHIVE_GUIDE:?请先设置归档中 outputs/guide 的路径}/../.."
python3 -B blender_r63/baidi.py "$archive"
```

脚本核对 `outputs/西湖入画-v0.1.1-R62.blend`、`outputs/checks/R62/白堤未完片段` 中的场景记录、逐帧日志和第 289–374 帧，以及 `work/r62/feature` 中三份原始 Blender 脚本的 SHA-256。预检还检查 86 张源帧没有重复，机位编号为 02。

## 2. 经确认后建立专用副本，先补原镜

需要 Blender 5.2.0 LTS、Metal 和 FFmpeg。以下路径是示例，目标必须尚不存在，且位于原始工程之外。中断后保留该次目录和日志，另建副本重试。

```sh
copy="$PWD/scratch/baidi-working"
python3 -B blender_r63/baidi.py "$archive" --prepare "$copy"
python3 -B blender_r63/baidi.py "$copy" --render resume
```

副本只含独立母版、三份脚本、原始校验记录和已出帧。脚本先将 86 帧放入新目录 `resume-289-432`，保留完整 289–432 区间做可见性裁剪。原脚本关闭覆盖，按 640×360、6 spp、24 fps 及原始运动模糊参数补 375–432 共 58 帧。完成后复核 86 帧不变，检查 144 张图片尺寸、摘要和 FFmpeg 解码去重。证据保存在该目录的 `render.log` 与 `verify.json`。

## 3. 经确认后单独试材质和灯光

```sh
python3 -B blender_r63/baidi.py "$copy" --render trial
```

`look.py` 仅在内存里为原有粗糙度信号添加倍率，给白堤长椅增加宽面侧光。所有参数都是待校准的艺术拟合。独立目录 `trial-289-432` 从第 289 帧重新拍完整镜头，不拼接原 86 帧，不保存母版。后续地理分支若改动坐标或几何，应重新定位侧光和相机，建立新母版与整镜基线，勿绕过旧摘要检查。

## 4. 人工复核

在同一显示条件下并排检查第 374/375 帧、390 机位和连续运动，重点看靠背纹理、脚座阴影、湿面闪烁、船篷及树梢。核对相邻 R61 的 288/289 与 432/433 切点。单镜审片通过后再另存合剪候选，复查完整 1,440 帧、八个章节和七处切点。当前脚本只产出独立源帧。
