"""Restore packed GLB and binary buffers without changing public site files."""
from pathlib import Path
import gzip, hashlib, json, sys
root=Path(__file__).resolve().parents[1]
out=Path(sys.argv[1] if len(sys.argv)>1 else 'west-lake-assets').resolve()
assets=json.loads((root/'assets.json').read_text())
for item in assets:
    src=(root/(item['path']+'.pack')).resolve()
    dst=(out/item['path']).resolve()
    if root not in src.parents or out not in dst.parents:
        raise ValueError(item['path'])
    raw=src.read_bytes()
    if hashlib.sha256(raw).hexdigest()!=item['gzip']:
        raise ValueError(src)
    data=gzip.decompress(raw)
    if len(data)!=item['bytes'] or hashlib.sha256(data).hexdigest()!=item['sha256']:
        raise ValueError(dst)
    dst.parent.mkdir(parents=True,exist_ok=True)
    if dst.exists():
        if not dst.is_file() or hashlib.sha256(dst.read_bytes()).hexdigest()!=item['sha256']:
            raise FileExistsError(dst)
    else:
        with dst.open('xb') as f:f.write(data)
print(len(assets),'verified files')
