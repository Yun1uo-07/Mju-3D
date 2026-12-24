from pathlib import Path
from base64 import b64encode
import json
root=Path(__file__).resolve().parents[1]
def data(name):return 'data:image/jpeg;base64,'+b64encode((root/'preview-pages'/(name+'.jpg')).read_bytes()).decode('ascii')
labels={'gallery':'一二号楼风雨连廊','teachingOne':'1 号楼正面','teachingTwo':'2 号楼正面','teachingThree':'3 号楼正面','gallery23':'二三号楼连廊','boxue':'新馆前广场','libraryLobby':'图书馆首层','libRoad':'图书馆外侧','clock':'钟楼','gate':'南门'}
read=lambda v:{e['id']:e for e in json.loads((root/'check'/(v+'.json')).read_text())['spots']}
old=read('before');new=read('final')
doc="""<!doctype html><html lang=zh-CN><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>闽大同游 · 同机位精修对照</title>
<style>*{box-sizing:border-box}body{margin:0;background:#102923;color:#fbf9ef;font:16px/1.6 system-ui,sans-serif}main{max-width:1160px;margin:auto;padding:3vw}h1{margin:0 0 .4em;font-size:clamp(24px,4vw,38px)}small{color:#c8dcd0;letter-spacing:.04em}#menu{display:flex;gap:7px;flex-wrap:wrap;margin:12px 0 14px}button{font:inherit;font-size:14px;line-height:1;padding:11px;border:1px solid #557369;background:transparent;color:inherit;border-radius:12px;cursor:pointer}button.active{background:#d1f2cf;color:#133b32;border-color:transparent}figure{margin:0;position:relative;border-radius:14px;overflow:hidden}img{display:block;width:100%}#b,#line,#control{position:absolute;inset:0}#line{background:white;width:2px;left:50%}#control{width:100%;height:100%;opacity:0;cursor:ew-resize;margin:0;touch-action:pan-y}i{position:absolute;background:#0a2421cd;border-radius:9px;padding:4px 12px;top:12px;left:10px;font-style:normal;font-size:13px}i.right{right:10px;left:auto}#metrics{font-variant-numeric:tabular-nums;padding:9px 0}section{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr))}section img{border-radius:10px}</style>
<main><small>MJU LIFE　 /　 03　　实时游戏实测</small><h1>闽大同游 · 同机位对照</h1>
<div id=menu></div><figure><img id=a alt="原版本"><img id=b alt="精修版本"><div id=line></div><i>上一版</i><i class=right>精修版</i><input type=range id=control min=0 max=100 value=47 aria-label="拖动比较前后画面"></figure>
<div id=metrics></div><small>在图中左右拖动分界线。固定 1320 × 760，AMD 核显，Edge 无头模式。帧率为短测，仅供同机比较。截图均来自实时游戏。</small>
<h2>Blender 离线渲染</h2><section>"""
for tag in ('lib','teaching','walk'):doc+='<a target="_blank" href="preview-pages/cycles-'+tag+'.jpg"><img src="'+data('cycles-'+tag)+'" alt="'+tag+'"></a>'
doc+='</section></main><script>const items='+json.dumps([[label,data("before-"+id),data("final-"+id),old[id]['fps'],new[id]['fps'],old[id]['faces'],new[id]['faces']] for id,label in labels.items()],ensure_ascii=False)+"""
const $=id=>document.getElementById(id),r=$('control')
r.oninput=()=>{$('line').style.left=r.value+'%';$('b').style.clipPath='inset(0 0 0 '+r.value+'%)'}
for(const [name,a,b,f,g,t,u] of items){
 let btn=document.createElement('button');btn.textContent=name;$('menu').append(btn)
 btn.onclick=()=>{document.querySelector('.active')?.classList.remove('active');btn.classList.add('active');$('a').src=a;$('b').src=b;r.oninput()
 $('metrics').textContent=(f?f+' → '+g+' FPS　 /　':'')+'提交绘制 '+(t/1e4).toFixed(1)+' 万 → '+(u/1e4).toFixed(1)+' 万三角面'}
}
$('menu').firstElementChild.click()
</script></html>"""
(root/'同机位对照.html').write_text(doc,encoding='utf8')
