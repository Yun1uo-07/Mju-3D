"""Verify local deliverables and the standalone launcher payload."""
from pathlib import Path
import json,hashlib,zipfile
root=Path(__file__).resolve().parents[1]
check=root/'check'
dist=root/'dist'
def read(p):return json.loads(p.read_text(encoding='utf8'))
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
target=dist/'MJU-Life.html'
digest=sha(target)
assert digest== (check/'tested.txt').read_text(encoding='utf8').strip().lower()
for line in (dist/'SHA256SUMS.txt').read_text().splitlines():
 hashed,key=line.split('  ')
 assert sha(dist/key)==hashed
with zipfile.ZipFile(dist/'MJU-Life-LAN-win64.zip') as z:
 for f in ('外墙复核.csv','全校复核.csv','README.md','dist/现场补拍.html','dist/折返楼梯.html','补拍对照.csv','来源与验收.md','实拍对照.csv','dist/实拍更新预览.html','dist/奶娃动作预览.html','dist/门厅实机预览.html','dist/MJU-Life.html','dist/门厅补拍.html','逐栋核对.csv','门厅实拍核对.csv'):
  assert hashlib.sha256(z.read('MJU-Life/'+f)).hexdigest()==sha(root/f)
assert (dist/'门厅实机预览.html').read_text(encoding='utf8').count('data:image/jpeg;base64,')==7
standalone=read(check/'standalone.json')
assert standalone['gallery']==83 and standalone['entries']==36 and standalone['skin']=='student'
assert standalone['url'].startswith('file:') and standalone['url'].endswith('/MJU-Life.html')
for part in ['standalone','play','lan','lobbies','release-photos','mobile','routes','openings','bench','return','levels','stair-view']:
 result=read(check/(part+'.json'))
 assert not result['requests'] and not result['errors'],part
levels=read(check/'levels.json')['routes']
assert len(levels)==27 and all(r['ok'] for r in levels)
# Project player positions onto the flight axis. A straight ramp can reach
# the same endpoint, so check the three reversals and the landing heights.
from itertools import groupby
from math import hypot
for name,sign in [('spawn214',1),('down',-1),('spawn301',1),('down12',-1)]:
 x0,z0,dx,dz=(332,204.3,1.6,12.1) if name in ('spawn301','down12') else (281.5,106.7,9.3,10.3)
 route=next(r for r in levels if r['id']==name)
 track=[((dz*(x-x0)-dx*(z-z0))/hypot(dx,dz),y) for x,y,z in route['samples'] if .5<y<6.77]
 assert len(track)>10 and (track[-1][1]-track[0][1])*sign>5.8,name
 assert all((b[1]-a[1])*sign>=-.01 for a,b in zip(track,track[1:])),name
 directions=[b[0]>a[0] for a,b in zip(track,track[1:]) if abs(b[0]-a[0])>.2]
 assert [d for d,_ in groupby(directions)]==[True,False,True,False],name
 for depth,height in [(10.14,2.02),(5.22,3.63),(10.14,5.25)]:
  assert any(abs(t-depth)<.2 and abs(y-height)<.05 for t,y in track),(name,height)
 print(name,'four flights, three switchbacks, continuous elevation passed')
assert 'boardwalkBranch' not in read(root/'output/campus_meta.json')['plan']
trips=read(check/'routes.json')
assert {r['id'] for r in trips['trips']}=={'boardwalk','riverEast','riverBank','zhishan'}
assert len(trips['homes'])==33 and len(trips['trips'])==4
assert all(t['ok'] for t in trips['trips']+trips['homes'])
district=read(check/'return.json')['routes']
assert len(district)==6 and all(t['ok'] for t in district)
assert (dist/'现场补拍.html').read_text(encoding='utf8').count('type="checkbox"')==24
assert next(t for t in trips['trips'] if t['id']=='zhishan')['maxY']>3
expected={'pic226':26,'pic227':26,'pic225':53,'pic210':44}
opening=read(check/'openings.json')['routes']
assert {r['key'] for r in opening}==set(expected)
assert all(not r['stuck'] and r['distance']>=expected[r['key']] and -.01<r['min']<=r['max']<.6 for r in opening)
r=read(check/'lobbies.json')
assert len(r['homes'])==27 and all(v['ok'] for v in r['homes'])
assert len(r['lanes'])==58 and all(v['ok']for v in r['lanes'])
assert read(check/'reopen.json')['lobbies']==27
import csv
with (root/'实拍对照.csv').open(encoding='utf-8-sig',newline='') as f:
 rows=list(csv.reader(f))[1:]
assert [int(x[0]) for x in rows]==list(range(101,124)) and all(len(x)==5 for x in rows)
assert (dist/'实拍更新预览.html').read_text(encoding='utf8').count('data:image/jpeg;base64,')==83
with (root/'补拍对照.csv').open(encoding='utf-8-sig',newline='') as f:
 rows=list(csv.reader(f))[1:]
assert [int(x[0]) for x in rows]==list(range(1,41)) and len(set(x[1] for x in rows))==40
log=read(check/'release-photos.json')
stations=read(root/'preview/stations.json')
assert len(stations)==36 and set(x[0] for x in log['spots'])==set(stations)
assert 'lobby-link' in log['controls'] and len(log['controls'])==6
assert all((root/'preview-pages'/('release-'+n+'.jpg')).stat().st_size>12000 for n in log['images'])
assert ['peer skin swap',2] in read(check/'lan.json')['log'] and ['dual gesture',True] in read(check/'lan.json')['log']
assert ['persistent',True] in read(check/'play.json')['log']
assert sum(p[0]=='mission' for p in read(check/'play.json')['log'])==9
viewer=read(check/'turntable.json')
assert not viewer['errors'] and not viewer['external']
clips=read(check/'clips.json')
assert {p['name'] for p in clips}==set(viewer['poses']) and len(clips)==5
assert all(p['poses']>1 and p['low']>-.01 and p['high']<2 for p in clips)
for model in ['MJU-Mascot','MJU-Life-07']:
 data=read(check/(model+'-mcp.json'))
 assert len(data['actions'])==5 and not data['missing'] and not data['zeroWeight'] and data['joints']==17
 assert (root/'blender'/(model+'.blend')).stat().st_size>500000
assert set(data['sites'])==set(stations)
assert data['axisMeshes']>400 and data['furongViews']==2 and data['cameras']==42
teaching=read(check/'walk076b.json')
assert len(teaching['views'])==10 and not teaching['errors'] and not teaching['requests']
assert all(t['ok'] for t in teaching['routes'])
for kind,total in [('gate',1),('barrier',1),('aisle',36),('stairs',280),('clock',6),('door',767)]:
 assert sum(t['id'].startswith(kind) for t in teaching['routes'])==total
assert (dist/'教学楼对照.html').read_text(encoding='utf8').count('data:image/jpeg;base64,')==8
f75=read(check/'furong075.json')
assert len(f75['views'])==10 and not f75['errors'] and not f75['requests']
assert len(f75['routes'])==8 and all(r['ok'] for r in f75['routes'])
assert max(max(r['height']) for r in f75['routes'])<.63
tls=read(check/'https075.json')
assert tls['sha']==digest and tls['sync']>=2 and tls['seats']==6 and tls['pair'] and not tls['other'] and not tls['errors']
with zipfile.ZipFile(dist/'MJU-Life-Invite.zip') as invite:
 import gzip
 prefix='MJU-Life-Invite/'
 listing=['room.cjs','invite.cjs','联机与发行.md','NOTICE.md','LICENSE','output/scans/README.md']
 assert set(invite.namelist())=={prefix+n for n in listing+['dist/MJU-Life.html.gz']}
 for name in listing:assert (root/name).read_bytes()==invite.read(prefix+name)
 with invite.open(prefix+'dist/MJU-Life.html.gz') as src, gzip.GzipFile(fileobj=src) as gz:
  assert hashlib.file_digest(gz,'sha256').hexdigest()==digest
print('Furong, 8 paths, two extra cameras, invite-only TLS, gzip and host files passed')
assert data['vergeCount']==25 and data['vergeMeshes']==75 and data['serviceMeshes']==54 and data['reliefMeshes']==43 and data['instancedTrees']==sum(read(check/'community074-community.json')['counts'][k] for k in ['hardwood','avenue','flowers','pines']) and data['vergeBounds'][2]==[0,0]
stats=read(check/'district.json')
assert len(stats['spots'])==7 and not stats['errors'] and not stats['connections']
print('Checked 23 + 40 photo references, 36 stations, 5 clips, 2 Blender files, single-file/package parity, 27 entrances, 58 lanes, 9 missions and two-player sync.')
