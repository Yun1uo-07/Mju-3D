"""Output a single self-contained server directory and an allow-listed zip.
Never include certificates, private keys, machine paths or raw photos."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import shutil,gzip,hashlib
root=Path(__file__).resolve().parents[1]
dist=root/'dist'
work=root/'check'/'invite075'
(work/'dist').mkdir(exist_ok=True,parents=True)
items=['room.cjs','invite.cjs','联机与发行.md','NOTICE.md','LICENSE','output/scans/README.md']
for f in items:
 (work/f).parent.mkdir(parents=True,exist_ok=True)
 shutil.copyfile(root/f,work/f)
payload='dist/MJU-Life.html.gz'
with (dist/'MJU-Life.html').open('rb') as inp, gzip.GzipFile(str(work/payload),'wb',compresslevel=6,mtime=0) as out:
 shutil.copyfileobj(inp,out)
with gzip.open(work/payload,'rb') as f:
 assert hashlib.file_digest(f,'sha256').hexdigest()==hashlib.sha256((dist/'MJU-Life.html').read_bytes()).hexdigest()
with ZipFile(dist/'MJU-Life-Invite.zip','w',compression=ZIP_DEFLATED) as z:
 for f in [*items,payload]:z.write(work/f,'MJU-Life-Invite/'+f)
print('Invite', (dist/'MJU-Life-Invite.zip').stat().st_size)
