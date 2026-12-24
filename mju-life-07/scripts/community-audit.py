"""Audit the exported campus, including individual rooms and the remote batch."""
import csv, json, os
from pathlib import Path
from collections import Counter
from shellmesh import glb
root = Path(__file__).resolve().parents[1]
os.chdir(root)
def read(name):
    return json.loads((root/name).read_text(encoding='utf8'))
campus = read('output/campus_meta.json')['buildings']
offices = read('check/service-report.json')
walls = Counter(p['mid'] for p in read('check/blank.json'))
dining = {'04044', '04045', '04046', '04047'}
all_ids = {b['mapid'] for b in campus}
assert len(all_ids) == len(campus) == 112 and len(offices) == 27
assert (set(walls) | set(offices) | dining) <= all_ids
# Staff housing shares hall_window in the remote batch. Only the individual
# shells reliably distinguish student from staff units for this material.
low = {}
for name, mat, pts, _ in glb('../check/open-shells'):
    mid = name[1:6]
    if mid in offices and mat in ('hall_window','hall_glass','hall_doors'):
        low[mid] = min(low.get(mid, float('inf')), float(pts[:,:,1].min()))
assert low.keys() == offices.keys() and min(low.values()) > 3.1, low
batch = {mat:float(pts[:,:,1].min()) for _,mat,pts,_ in glb('campus_exterior')
         if mat in ('hall_glass','hall_doors')}
assert len(batch)==2 and min(batch.values())>3.1, batch
with (root/'全校复核.csv').open('w',newline='',encoding='utf-8-sig') as out:
    w = csv.writer(out)
    w.writerow(['编号','建筑','分类','首层办公窗组数（模型）','最低寝室窗门高度（模型米）','实墙分段数','本轮处理范围','核对依据与限制'])
    for b in sorted(campus,key=lambda x:x['mapid']):
        mid = b['mapid']
        items = []
        note = '程序筛查，不代表现场逐面核实'
        if mid in offices:
            items.append('寝室立面上移，门厅两侧改办公窗')
            note = '首层功能依据用户反馈，窗数、分间与室内陈设为估算'
        if mid in dining:
            items.append('餐厅门面与橱窗景深、照明')
            note = '既有实拍及模型，立面细节估算，室内为示意'
        if walls[mid]:
            items.append('实墙局部细化（含既有处理）')
        w.writerow([mid,b['name'],b['catLabel'],offices.get(mid,{}).get('windows',''),
                    round(low[mid],2) if mid in low else '',walls[mid],
                    '，'.join(items) or '沿用原模型',note])
print('buildings',len(campus),'walls',len(walls),sum(walls.values()),'dorms',len(low),
      'office bays',sum(o['windows'] for o in offices.values()),'min Y',round(min(low.values()),3),batch)
