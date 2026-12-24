"""Rebuild from the intact shells, so the previous north opening closes as well."""
from pathlib import Path
import csv,json,shutil
root=Path(__file__).resolve().parents[1]
check=root/'check'
check.mkdir(exist_ok=True)
for name in ['shells.glb','base.glb']:
 shutil.copyfile(root.parent/'mju-life-05/check'/name, check/name)
blocks=json.loads((root.parent/'mju-life-06/check/blocks.json').read_text(encoding='utf8'))
dst=root/'output/campus_meta.json'
m=json.loads(dst.read_text(encoding='utf8'))
x,y=401.08,52.724
desc=dict(door=[x,y,0.,-1.],spawn=[389.15,.16,-y],basis='朝第一食堂，按西侧凸出开间估位')
blocks['04015'].update(desc,approach=3.25)
m['quarters']['04015'].update(desc)
(check/'blocks.json').write_text(json.dumps(blocks,ensure_ascii=False),encoding='utf8')
dst.write_text(json.dumps(m,ensure_ascii=False,separators=(',',':')),encoding='utf8')
table=root/'逐栋核对.csv'
with table.open(encoding='utf-8-sig') as f: rows=list(csv.reader(f))
row=next(r for r in rows if r[0]=='B04015')
row[4:7]=[x,-y,desc['basis']]
row[-1]='站在一堂一侧正拍门洞及左右窗，斜拍六意超市与门口关系'
with table.open('w',encoding='utf-8-sig',newline='') as f:csv.writer(f).writerows(rows)
