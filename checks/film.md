# 一日八镜

[完整影片](../film/lake.mp4)　·　[北岸](../film/north.mp4)

全长 60 秒，640 × 360，每秒 24 帧，无声。全部 1,440 帧独立渲染，H.264 封装。各镜头帧号包含首尾。耗时为 Mac mini M2 Pro、16 GB、Blender 5.2.0 LTS、Cycles Metal 上的单帧中位秒数。

| 章节 | 帧号 | 每帧秒数 | 同场景的独立检查帧 |
| --- | --- | ---: | --- |
| 断桥 | 1–288 | 3.542 | [查看](../frames/258.png) |
| 白堤 | 289–432 | 10.551 | [查看](../frames/390.png) |
| 系舟 | 433–504 | 5.13 | [查看](../frames/455.png) |
| 平湖 | 505–648 | 6.598 | [查看](../frames/560.png) |
| 近塔 | 649–840 | 2.889 | [查看](../frames/760.png) |
| 三潭 | 841–1032 | 3.12 | [查看](../frames/948.png) |
| 映波 | 1033–1188 | 2.868 | [查看](../frames/1100.png) |
| 夕照 | 1189–1440 | 1.812 | [查看](../frames/1330.png) |

## 复现

在 macOS 安装 Blender 5.2 LTS、Python 3、FFmpeg。下载 [Releases](https://github.com/wekobear/west-lake-in-3d/releases/tag/v0.1.0) 的 `WestLake-v0.1.0.blend` 到仓库根目录。以下脚本在新目录保存 PNG、参数记录和合成影片。同一目录可断点重跑，使用其他工程时请用新目录。

```sh
SCENE="$PWD/WestLake-v0.1.0.blend" zsh 复现/预演.command "$PWD/render-frames"
```

[网页模型清单](../detail/models.json)中的 source 与[解码记录](models.json)标记生成网页时的本机母版。公开工程经过本机路径清理，二进制哈希随之改变。公开副本通过重开检查，没有在副本上重复渲染整片。GPU 与采样造成的差异可能影响单帧像素。

影片 SHA-256 为 `9faf1281cd496555e8bd6c4390367d409cd249095bd1f14472342235906a0ab8`。

公开版已实际复拍第 258、760、1330 帧。与本机母版对应的影片源 PNG 逐像素比较，三帧 RGB 通道最大差值均为 1（0 到 255）。[复拍核验](reproduction.json)
