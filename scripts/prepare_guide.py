"""Restore the development guide from the packed site in this checkout."""
import filecmp
from pathlib import Path
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
guide = root / 'guide'
dirs = ('detail', 'film', 'frames')
for path in [guide, *(guide / d for d in dirs), *(guide / f for f in ('lake.glb', 'bosque.bin', 'crowns.bin'))]:
    if path.is_symlink():
        raise ValueError(f'Refusing to write through a symlink: {path}')

subprocess.run([sys.executable, str(root / 'tools/unpack.py'), str(guide)], check=True)
count = 0
for folder in dirs:
    for src in sorted((root / folder).rglob('*')):
        if src.suffix == '.pack' or not src.is_file() or src.name.startswith('.'):
            continue
        dst = guide / src.relative_to(root)
        if guide not in dst.resolve().parents or dst.is_symlink():
            raise ValueError(dst)
        dst.parent.mkdir(parents=True, exist_ok=True)
        if dst.exists():
            if not filecmp.cmp(src, dst, shallow=False):
                raise FileExistsError(f'Existing file differs: {dst}')
        else:
            with src.open('rb') as reader, dst.open('xb') as writer:
                shutil.copyfileobj(reader, writer)
        count += 1
print(f'{count} accompanying files ready')
