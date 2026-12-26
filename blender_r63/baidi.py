"""R62 White Causeway preflight. Only --prepare copies, only --render launches Blender."""
from argparse import ArgumentParser
from hashlib import sha256
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess

MASTER = '西湖入画-v0.1.1-R62.blend'
CONFIG = '1cb36b0e147d0ebaef68368e1589935407de5825ede657baf6e640e06da57369'
LOG = 'fdf652483db79f443e96e1e246ce00cad884e5b081e47608f73b131aa40b5cc0'
SCRIPTS = ('scene_check.py', '低分减载.py', '短片帧.py')
BLENDER = '/Applications/Blender.app/Contents/MacOS/Blender'


def require(ok, reason):
    if not ok:
        raise SystemExit(reason)


def digest(path):
    h = sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def inputs(root):
    partial = root / 'outputs/checks/R62/白堤未完片段'
    return (root / 'outputs' / MASTER, root / 'work/r62/feature', partial)


def verify(root):
    blend, scripts, partial = inputs(root)
    config, log = partial / 'scene.json', partial / 'logs/2.jsonl'
    require(digest(config) == CONFIG and digest(log) == LOG, '原始配置或日志不符')
    spec = json.loads(config.read_text())
    require(digest(blend) == spec['scene'], 'R62 母版摘要不符')
    for name in SCRIPTS:
        require(digest(scripts / name) == spec['scriptSHA256'][name], name)
    records = [json.loads(row) for row in log.read_text().splitlines()]
    require([r['frame'] for r in records] == list(range(289, 375)), '原始帧范围不符')
    require(len({r['sha'] for r in records}) == 86, '原始帧重复')
    for r in records:
        frame = partial / f"xh_{r['frame']:04d}.png"
        require(r['camera'].split()[0] == '02' and digest(frame) == r['sha'], frame)
    print('R62', spec['scene'], '· 86/86 · 289–374 · 640×360 · 24 fps · 6 spp · Blender', spec['blender'])
    return spec


def prepare(root, destination):
    verify(root)
    destination.mkdir(parents=True, exist_ok=False)
    blend, scripts, partial = inputs(root)
    dest, src, frames = inputs(destination)
    for old, new in ((blend, dest), *((scripts / n, src / n) for n in SCRIPTS),
                     (partial / 'scene.json', frames / 'scene.json'),
                     (partial / 'logs/2.jsonl', frames / 'logs/2.jsonl'),
                     *((partial / f'xh_{n:04d}.png', frames / f'xh_{n:04d}.png') for n in range(289,375))):
        new.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(old, new)
    verify(destination)
    (destination / '.baidi-copy').write_text(str(destination))


def check_cut(directory):
    hashes = []
    for i in range(289,433):
        path = directory / f'xh_{i:04d}.png'
        with path.open('rb') as f:
            head = f.read(26)
        require(head[:8] == b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',head[16:24]) == (640,360), path)
        hashes.append(digest(path))
    require(len(set(hashes)) == 144, '重复源帧')
    decoded = subprocess.check_output([
        'ffmpeg','-v','error','-xerror','-framerate','24','-start_number','289',
        '-i',str(directory/'xh_%04d.png'),'-frames:v','144','-f','framemd5','-'],text=True)
    checks = [row.split(',')[-1] for row in decoded.splitlines() if not row.startswith('#')]
    require(len(checks) == len(set(checks)) == 144, '解码或去重未通过')
    (directory / 'verify.json').write_text(json.dumps(dict(first=289,last=432,sha256=hashes),indent=2))
    print('144 帧解码无重复。仍需人工核对 374/375 接缝及 288/289、432/433 切点。')


def render(root, trial):
    require((root/'.baidi-copy').read_text() == str(root), '仅可在 --prepare 建立的副本启动')
    spec = verify(root)
    blend, scripts, partial = inputs(root)
    require(subprocess.check_output([BLENDER,'--version'],text=True).splitlines()[0] ==
            'Blender '+spec['blender'], '请恢复原 Blender 版本')
    dst = root / ('trial-289-432' if trial else 'resume-289-432')
    dst.mkdir(exist_ok=False)
    if not trial:
        for i in range(289,375):
            name = f'xh_{i:04d}.png'
            shutil.copyfile(partial/name, dst/name)
    env = os.environ.copy()
    for key in ('SHOT','GUARD','DEVICE','BLUR','SCENE','PYTHONPATH','PYTHONHOME'):
        env.pop(key, None)
    env.update(XH_EXPECT_SCENE=str(blend),OPENBLAS_NUM_THREADS='1',PYTHONDONTWRITEBYTECODE='1')
    commands = [scripts/n for n in SCRIPTS]
    if trial:
        commands.insert(1,Path(__file__).with_name('look.py').resolve())
    cmd = [BLENDER,'--disable-autoexec','-b',str(blend),'-t','5','--python-exit-code','1']
    for script in commands:
        cmd.extend(['-P',str(script)])
    # Preserve original shot bounds for culling. 短片帧.py sets use_overwrite=False.
    cmd.extend(['--',str(dst),'640','6','289','432','1'])
    with (dst/'render.log').open('x') as out:
        subprocess.run(cmd,check=True,cwd=root,env=env,stdout=out,stderr=subprocess.STDOUT)
    if not trial:
        for i in range(289,375):
            name = f'xh_{i:04d}.png'
            require(digest(dst/name)==digest(partial/name),name)
    check_cut(dst)


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('root',type=Path,help='包含 outputs 与 work 的工程根目录')
    action=parser.add_mutually_exclusive_group()
    action.add_argument('--prepare',type=Path,metavar='NEW_COPY')
    action.add_argument('--render',choices=('resume','trial'))
    args = parser.parse_args()
    root = args.root.resolve()
    if args.prepare:
        target=args.prepare.resolve()
        require(root not in (target,*target.parents),'目标须在原工程之外')
        prepare(root,target)
    elif args.render:
        render(root, args.render=='trial')
    else:
        verify(root)
