"""Run node scripts/first-building-check.mjs --all --map first. Render walkable
areas from the shipped model and check door approaches without crossing rooms.
Uses numpy, OpenCV and Pillow. All distances are in game metres.
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[1]
out = root / 'check'
plans = json.loads((root / 'survey/plans.json').read_text(encoding='utf8'))['buildings']
frames = {
    '04001': ('一', 'first', 311, 198, 118, 142, (376.5, 285)),
    '04002': ('二', '04002', 297, 99, 144, 115, (379.07, 144)),
    '04003': ('三', '04003', 214, 4, 150, 115, (279.4, 37.1)),
}
scale = 12
font = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 13)
title = ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc', 25)
failures, report = [], []


def pixel(x, z):
    return round((x-ox)*scale), round((z-oz)*scale)


def check(level):
    lv = level['level']
    floor = np.zeros(shape, np.uint8)
    block = floor.copy()
    h = .24+3.3*(lv-1)
    # Columns and walls at the same two heights as the pedestrian sweep.
    for t in parts:
        low = t[:, :, 1].min(1)-h
        high = t[:, :, 1].max(1)-h
        slab = (low > -.17) & (high < .16)
        wall = ((low < .49) & (high > .49)) | ((low < 1.24) & (high > 1.24))
        for plane, mask in [(floor, slab), (block, wall)]:
            xy = np.rint((t[mask][:, :, [0, 2]]-[ox, oz])*scale).astype('int32')
            for triangle in xy:
                cv2.fillConvexPoly(plane, triangle, 1)
    for no, rings, *_ in level['rooms']:
        if level['shared'].get(no) != '开放洗手区':
            for ring in rings:
                cv2.fillPoly(block, [np.array([pixel(*p) for p in ring])], 3)
    stairs = [c for c in data['cores'] if c['first'] <= lv <= c['last']]
    for c in stairs:
        x, z, w, dx, dz = map(c.get, ['x', 'z', 'width', 'dx', 'dz'])
        hull = [pixel(x+dx*s-dz*u, z+dz*s+dx*u) for u, s in
                [(-w/2, .1), (w/2, .1), (w/2, 4.51), (-w/2, 4.51)]]
        cv2.fillConvexPoly(block, np.array(hull), 2)
    field = floor.copy()
    field[block > 0] = 0
    nav = cv2.erode(field, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
    # Require a path to a point in the A/B spine, not merely an open door.
    seed = pixel(*spine)
    assert nav[seed[1], seed[0]], (lv, 'no main corridor')
    cv2.floodFill(nav, None, seed, 2, flags=4)
    colors = np.full((*shape, 3), (240, 239, 233), np.uint8)
    colors[floor > 0] = (208, 212, 207)
    colors[block == 3] = (250, 249, 243)
    colors[block == 1] = (66, 77, 80)
    colors[block == 2] = (89, 137, 191)
    colors[nav == 1] = (219, 210, 192)
    colors[nav == 2] = (138, 211, 181)
    im = Image.fromarray(colors)
    draw = ImageDraw.Draw(im)

    def label(x, z, text):
        draw.text(pixel(x, z), text, anchor='mm', font=font, fill='#193436',
                  stroke_width=2, stroke_fill='#ffffff')

    def test(x, z, name, color='#12614e'):
        i, j = pixel(x, z)
        ok = nav[j, i] == 2
        if not ok:
            failures.append((lv, name, x, z))
        draw.ellipse((i-5, j-5, i+5, j+5), fill=color if ok else '#cb2820', outline='white')

    n = 0
    for l, no, x, z, nx, nz in data['doors']:
        if l == lv:
            closed = [x,z] in level.get('closed', [])
            test(x+nx*.71, z+nz*.71, no, '#995228' if closed else '#12614e')
            n += 1
    if lv == 1:
        for e in plan['entries']:
            x, _, z = e['pos']
            nx, nz = e['outward']
            test(x-nx*.8, z-nz*.8, '入口', '#004ea1')
            label(x+nx*1.9, z+nz*1.9, '入口')
    for no, _, x, z, _, *use in level['rooms']:
        label(x, z, use[0] if use else level['uses'].get(no, no))
    for c in stairs:
        x, z, dx, dz, name = map(c.get, ['x', 'z', 'dx', 'dz', 'label'])
        turn = name == '1B东' and lv == 3
        label(x+dx*2.25, z+dz*2.25, '折返' if turn else name)
        if not turn:
            test(x-dx*.86, z-dz*.86, name)
    report.append(dict(level=lv, doors=n, stairs=len(stairs), turning_only=int(mid=='04001' and lv == 3)))
    tx,ty = (590,135) if mid=='04001' else (720,20)
    draw.text((tx,ty), f'{number}号教学楼   /   {lv} 层通行复核', font=title, fill='#163a31')
    for j, text in enumerate([
        f'本层检查了 {n} 个门位，其中 {len(level["closed"])} 处为关闭的设备间或杂物间门。',
        '浅绿色与主廊连通，蓝色为楼梯间。深绿点标示门外和梯口，棕点标示闭门。',
        '通行范围按模型计算，排除穿过教室的路线。仅供游戏校对。',
        '1B 东梯在三层只作折返，通往二楼和四楼。' if mid=='04001' and lv == 3 else ''
    ]):
        draw.text((tx+2, ty+40+j*22), text, font=font, fill='#315648')
    im.save(out / f'{number}教通行-{lv}层.png')


for mid in (frames if '--all' in sys.argv else ['04001']):
    number, prefix, ox, oz, width, height, spine = frames[mid]
    data = json.loads((out / f'{prefix}-building-mesh.json').read_text(encoding='utf8'))
    plan = plans[mid]
    assert data['doors'] == plan['doors'] and data['cores'] == plan['cores']
    parts = [np.array(a).reshape(-1, 3, 3) * .001 for a in data['parts']]
    shape = (height * scale, width * scale)
    report, failures = [], []
    for floor_level in plan['levels']:
        check(floor_level)
    print(mid, sum(r['doors'] for r in report), 'doors', failures)
    (out / f'{prefix}-connectivity.json').write_text(json.dumps(dict(levels=report, failures=failures),
                                                             ensure_ascii=False, indent=2), encoding='utf8')
    assert not failures
