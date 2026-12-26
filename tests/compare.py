"""Compare 18 fixed detail cameras and 4 deliberately redesigned overview shots."""
from pathlib import Path
import json
import math

folder = Path('scratch/r63-compare')
names = ['全湖总览','白堤长椅 B5','白堤柳影 390','平湖秋月 G4','苏堤映波桥 1100','三潭石塔 760',
         '雷峰夕照 1330','断桥贴水 258','岸边系舟 455','三塔同框 948','模型图鉴']
body = []
overview = {f'{width}-{key}' for width in (1440,390) for key in ('lake','catalog')}
seen = set()
matched = 0
for width in [1440,390]:
    sections = []
    a,b=[json.loads((folder/f'{version}/{width}.json').read_text()) for version in ('R62','R63')]
    assert not a['errors'] and not b['errors']
    assert len(a['shots']) == len(b['shots']) == len(names)
    for n,(left,right,title) in enumerate(zip(a['shots'],b['shots'],names)):
        for key in ('name','size','placed','overflow'):
            assert left.get(key) == right.get(key), (key, left, right)
        stem=left['name']
        assert stem.startswith(f'{width}-') and stem not in seen and left['overflow']==0, stem
        seen.add(stem)
        for shot in (left,right):
            assert len(shot['camera'])==10 and all(map(math.isfinite,shot['camera'])), stem
        if stem in overview:
            title+=' · 新全景机位对比'
        else:
            for i,(old,new) in enumerate(zip(left['camera'],right['camera'])):
                assert math.isclose(old,new,rel_tol=0,abs_tol=1e-6), (stem,i,old,new)
            matched+=1
            title+=' · 近景同机位'
        images=''
        for version in ('R62','R63'):
            path=f'{version}/{stem}.png'
            assert (folder/path).is_file()
            images+=f'<a target="_blank" href="{path}"><img src="{path}" alt="{version} {title}"></a>'
        sections.append(f'<section id="w{width}-{n}"><h2>{title}</h2><div>{images}</div></section>')
    print(width,len(sections),'pairs')
    body.append(f'<main class="w{width}">'+''.join(sections)+'</main>')
assert overview<=seen and matched==18 and len(seen)==22
print('18 detail camera matches within 1e-6, 4 new overview compositions')
html='''<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>西湖入画 · 全景与近景对照</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f8f6ef;color:#143e35;font:15px "Songti SC",serif}
header{position:sticky;top:0;background:#143e35;color:#fff;display:flex;align-items:center;gap:20px;padding:10px 3vw}
strong{flex:1;font-size:21px;letter-spacing:.12em}button{min-height:44px;border:0;padding:0 14px;background:#f8f6ef;color:#234639;border-radius:12px;cursor:pointer}
main{max-width:1850px;margin:auto;padding:0 2vw 40px}h2{font-size:18px;margin:18px 0 9px}
section div{display:grid;grid-template-columns:1fr 1fr;gap:10px}img{display:block;width:100%;border-radius:8px}
.w390{max-width:860px}body:not(.mobile) .w390,body.mobile .w1440{display:none}
@media(max-width:760px){header{gap:7px;padding-inline:8px}header strong{display:none}button{padding:0 9px}}
</style><header><strong>西湖入画 · 全景与近景对照</strong>左 R62　右 v0.2.0
<button onclick="document.body.classList.remove('mobile');scrollTo(0,0)">1440 × 900</button>
<button onclick="document.body.classList.add('mobile');scrollTo(0,0)">390 × 844</button></header>'''
(folder/'index.html').write_text(html+''.join(body)+'</html>')
