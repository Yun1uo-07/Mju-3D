"""Inventory source files without exporting source images, locations or device IDs."""
from pathlib import Path
from PIL import Image
import json,hashlib
root=Path(__file__).resolve().parents[1]
items=[]
for p in sorted((root.parent/'pic').glob('*.HEIC'),key=lambda f:f.stat().st_mtime):
 raw=p.read_bytes()
 pos=max(raw.find(b'II*\x00'),raw.find(b'MM\x00*'))
 ex=Image.Exif()
 if pos>0:
  try:ex.load(raw[pos:pos+100000])
  except (ValueError,TypeError,IndexError):pass
 tag=ex.get_ifd(34853)
 if tag and 2 in tag and 4 in tag:
  deg=lambda a:sum(float(i)/60**j for j,i in enumerate(a))
  print(len(items)+1,p.stem[:9],round((deg(tag[4])-119.162312)*99994.7128),round((26.069234-deg(tag[2]))*110540),round(float(tag.get(17,-1))),round(float(tag.get(31,-1)),1))
 items.append(dict(name=p.name,sha256=hashlib.sha256(raw).hexdigest(),exif=bool(ex),gps=bool(ex.get(34853))))
print(len(items),sum(i['exif'] for i in items),sum(i['gps'] for i in items))
(root/'check/field-audit.json').write_text(json.dumps(items,indent=2,ensure_ascii=False),encoding='utf8')
