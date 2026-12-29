"""Generate transport assets from local original exports, never modify output/."""
import sys, copy, io, json, struct, gzip, hashlib
from pathlib import Path
import numpy as np
from PIL import Image
root=Path(__file__).resolve().parents[1]
src=root/'output'
out=root/'lite-assets'
out.mkdir(exist_ok=True)
meta=json.loads((src/'campus_meta.json').read_text(encoding='utf8'))
indoor=[b['glb_file'] for b in meta['indoor_buildings'].values()]
manifest={}
def save(name,raw):
    data=gzip.compress(raw,compresslevel=6,mtime=0)
    key=hashlib.sha256(data).hexdigest()[:24]+'.bin'
    (out/key).write_bytes(data)
    manifest[name]=key
    print(name,len(raw),len(data),flush=True)

def image(raw,kind=None):
    im=Image.open(io.BytesIO(raw))
    buf=io.BytesIO()
    if kind:
        edge=512 if 'nor_gl' in kind or 'plaster' in kind or 'bark' in kind else 768
        im.thumbnail((edge,edge),Image.Resampling.LANCZOS)
        im.convert('RGB').save(buf,format='JPEG',quality=86,optimize=True)
        return buf.getvalue(), 'image/jpeg'
    # Keep sign lettering crisp. Keep cutout alpha fully intact.
    if len(raw)<7000: return raw,Image.MIME[im.format]
    im.thumbnail((1024,1024),Image.Resampling.LANCZOS)
    if 'A' in im.getbands() and im.getchannel('A').getextrema()[0]<255:
        im.save(buf,format='WEBP',quality=90,method=4)
        return buf.getvalue(),'image/webp'
    im.convert('RGB').save(buf,format='JPEG',quality=90,optimize=True,subsampling=0)
    return buf.getvalue(),'image/jpeg'

def pack(name,props=False):
    buf=(src/name).read_bytes()
    n=struct.unpack_from('<I',buf,12)[0]
    doc=json.loads(buf[20:20+n])
    payload=memoryview(buf)[28+n:]
    nodes=doc['nodes']
    if name in indoor or name=='campus_exterior.glb':
        assert not any('children' in o for o in nodes)
        def include(o):
            if o['name'] in ('Campus_Trees','SouthGate_Proxy'):return False
            return o['name'].endswith(('_Furniture','_Lights'))==props
        doc['nodes']=nodes=[o for o in nodes if include(o)]
        doc['scenes'][0]['nodes']=list(range(len(nodes)))
    # Local room furniture is streamed separately, all walls, steps and floors
    # stay in the base model. The wall shader already supplies the skirting.
    meshes=[]
    views=[];acc=[];seen={};stream=[];codec=[];offset=0
    def add(raw,view,scale=0,cols=0):
        nonlocal offset
        data=bytes(raw)
        if scale:
            a=np.frombuffer(data,'<f4').reshape(-1,cols)
            assert np.isfinite(a).all() and np.abs(a).max()*scale < 2**30
            d=np.rint(a*scale).astype('<i4')
            d[1:]-=d[:-1]
            delta=((d<<1)^(d>>31)).astype('<u4')
            # Byte planes compress repeated facade/terrain runs well in gzip.
            planes=delta.view('u1').reshape(-1,4).T
            count=max(1,(int(delta.max()).bit_length()+7)//8)
            data=planes[:count].tobytes()
            codec.append([offset,len(raw)//4,cols,scale,count])
        else:codec.append([offset,len(data)])
        stream.append(data)
        views.append(dict(view,byteOffset=offset,byteLength=len(raw)))
        offset+=(len(raw)+3)&~3
        return len(views)-1
    def blob(v):
        start=v.get('byteOffset',0)
        return payload[start:start+v['byteLength']]
    def attr(k,tag):
        if k in seen:return seen[k]
        a=doc['accessors'][k].copy()
        v=doc['bufferViews'][a['bufferView']]
        cols={'VEC2':2,'VEC3':3,'VEC4':4,'SCALAR':1}[a['type']]
        scale={'POSITION':8192,'NORMAL':511,'TEXCOORD_0':8192,'COLOR_0':1023}.get(tag,0) if a['componentType']==5126 else 0
        assert not a.get('byteOffset',0)
        if scale:assert v['byteLength']==4*cols*a['count'] and v.get('byteStride',cols*4)==cols*4
        raw=blob(v)
        if tag=='index' and a['componentType']==5125:
            idx=np.frombuffer(raw,'<u4')
            if idx.max()<65535:
                a['componentType']=5123
                raw=idx.astype('<u2').tobytes()
        a['bufferView']=add(raw,v,scale,cols)
        seen[k]=len(acc);acc.append(a)
        return seen[k]
    for node in nodes:
        if 'mesh' not in node:continue
        mesh=copy.deepcopy(doc['meshes'][node['mesh']])
        prim=mesh['primitives']
        if len(prim)>1:
            prim=[p for p in prim if doc['materials'][p['material']]['name']!='baseboard_dark']
            if prim: mesh['primitives']=prim
        for p in mesh['primitives']:
            if 'indices' in p:p['indices']=attr(p['indices'],'index')
            p['attributes']={tag:attr(k,tag) for tag,k in p['attributes'].items()}
        node['mesh']=len(meshes);meshes.append(mesh)
    for img in doc.get('images',[]):
        v=doc['bufferViews'][img['bufferView']]
        encoded,img['mimeType']=image(blob(v))
        img['bufferView']=add(encoded,v)
    doc.update(accessors=acc,meshes=meshes,bufferViews=views,buffers=[{'byteLength':offset}])
    def encoded(x):return json.dumps(x,separators=(',',':')).encode()
    head=encoded(doc);head+=b' '*(-len(head)%4)
    prefix=struct.pack('<5I',0x46546c67,2,28+len(head)+offset,len(head),0x4e4f534a)+head+struct.pack('<II',offset,0x004e4942)
    table=encoded([len(prefix),offset,codec])
    save(('props-' if props else '')+name,b'LIT1'+struct.pack('<I',len(table))+table+prefix+b''.join(stream))

if __name__=='__main__' and '--teaching-only' in sys.argv:
    manifest=json.loads((out/'manifest.json').read_text(encoding='utf8'))
    for mid in ['04001','04002','04003']:
        file=meta['indoor_buildings'][mid]['glb_file']
        pack(file)
        pack(file,True)
    save('campus_meta.json',(src/'campus_meta.json').read_bytes())
    (out/'manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf8')
    sys.exit(0)

for name in [meta['exterior_glb'],'services.glb','relief.glb','facades.glb','field.glb','residence.glb',*indoor]:
    pack(name)
    if name in indoor:pack(name,True)
for name in ['mascot.glb','addresses.json','campus_meta.json','heights.bin','portico.bin','contact.bin',meta['walk_graph']]:
    save(name,(src/name).read_bytes())
for file in sorted((src/'scans').iterdir()):

    if file.suffix=='.jpg':save('scans/'+file.name,image(file.read_bytes(),file.name)[0])
(out/'manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf8')
