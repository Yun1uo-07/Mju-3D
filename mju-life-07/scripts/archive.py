from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import hashlib
root=Path(__file__).resolve().parents[1]
dist=root/'dist'
files=['外墙复核.csv','全校复核.csv','dist/现场补拍.html','dist/折返楼梯.html','补拍对照.csv','来源与验收.md','实拍对照.csv','dist/小黄动作预览.html','dist/实拍更新预览.html','dist/门厅实机预览.html','dist/门厅补拍.html','门厅实拍核对.csv','dist/补拍路线.html','逐栋核对.csv','Start-Solo.cmd','Start-Room.cmd','room.cjs','dist/MJU-Life.html','runtime/node.exe','runtime/Node-LICENSE.txt','README.md','NOTICE.md','LICENSE','output/scans/README.md','PLAY.txt']
with ZipFile(dist/'MJU-Life-LAN-win64.zip','w',compression=ZIP_DEFLATED,compresslevel=6) as z:
    for rel in files:
        z.write(root/rel,'MJU-Life/'+rel)
with ZipFile(dist/'MJU-Life-LAN-win64.zip') as z:
    assert z.testzip() is None and len(z.namelist())==len(files)
with open(dist/'SHA256SUMS.txt','w') as hashes:
    for name in ('MJU-Life.html','MJU-Life.exe','MJU-Life-LAN-win64.zip','MJU-Life-Invite.zip'):
        with (dist/name).open('rb') as f: hashes.write(hashlib.file_digest(f,'sha256').hexdigest()+'  '+name+'\n')
