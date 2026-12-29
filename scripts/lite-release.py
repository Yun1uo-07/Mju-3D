"""Build the solo and LAN downloads from explicit lists, without raw recordings."""
import gzip
import hashlib
import json
import re
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED

root = Path(__file__).resolve().parents[1]
dist = root/'dist'
web = dist/'web'
files = json.loads((dist/'manifest.json').read_text(encoding='utf8'))
blob = (web/'index.html.gz').read_bytes()
assert gzip.decompress(blob) == (web/'index.html').read_bytes()
# Check both actual delivery targets. Bundlers may escape Chinese literals.
for page in (web/'index.html', dist/'MJU-Life-World.html'):
    html = page.read_bytes().lower()
    def contains(text):
        return text.encode() in html or text.encode('unicode_escape') in html
    if not contains('闽江大学欢迎您') or contains('闽江学院欢迎您'):
        raise ValueError(f'Wrong shuttle display in {page.name}')
payload = ['dist/web/index.html.gz']
for f in sorted(set(files.values())):
    assert re.fullmatch('[0-9a-f]{24}.bin', f)
    assert hashlib.sha256((web/f).read_bytes()).hexdigest()[:24] == f[:-4]
    payload.append('dist/web/'+f)
other = ['dist/教学楼校对.html','dist/manifest.json','room.cjs','dispatch.cjs','courts.cjs','runtime/docks.json','course.json','friends.cjs','social.cjs','sprint.cjs','baton.cjs','Start-Room.cmd','双击开房.cmd','LICENSE','NOTICE.md','PLAY.txt',
         'runtime/node.exe','runtime/Node-LICENSE.txt']
for name in ('Start-Room.cmd','双击开房.cmd','Start-Solo.cmd'):
    raw=(root/name).read_bytes()
    assert raw.count(b'\r\n')==raw.count(b'\r')==raw.count(b'\n')>=2, 'Invalid Windows batch line endings'
other.extend(p.relative_to(root).as_posix() for p in sorted((root/'runtime/QRCode').iterdir())
             if p.is_file() and (p.suffix=='.js' or p.name in ('LICENSE','LICENSE-Arase.txt','package.json')))
out = dist/'MJU-Life-World-LAN-win64.zip'
temp = out.with_suffix('.tmp')
with ZipFile(temp,'w',compression=ZIP_DEFLATED,compresslevel=5) as z:
    for file in other:
        z.write(root/file, file)
    for file in payload:
        z.write(root/file, file, compress_type=ZIP_STORED)
with ZipFile(temp) as z:
    assert z.testzip() is None
    assert set(z.namelist()) == set(other+payload)
temp.replace(out)
solo = dist/'MJU-Life-World-Solo.zip'
solo_files = ['MJU-Life-World.html', '1B到二教.html', '一教洗手间.html', '教学楼校对.html']
docs = ['LICENSE', 'NOTICE.md', 'PLAY.txt']
with ZipFile(solo.with_suffix('.tmp'), 'w', compression=ZIP_DEFLATED, compresslevel=6) as z:
    for name in solo_files:
        z.write(dist/name, name)
    for name in docs:
        z.write(root/name, name)
with ZipFile(solo.with_suffix('.tmp')) as z:
    assert z.testzip() is None
    assert set(z.namelist()) == set(solo_files + docs)
solo.with_suffix('.tmp').replace(solo)
with (dist/'SHA256SUMS.txt').open('w', encoding='ascii') as hashes:
    for f in [dist/'MJU-Life-World.html',solo,out]:
        print(f.name, f.stat().st_size)
        hashes.write(hashlib.sha256(f.read_bytes()).hexdigest()+'  '+f.name+'\n')
