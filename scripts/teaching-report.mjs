// Build a standalone floor-by-floor inspection sheet from the runtime checks.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const load=name=>JSON.parse(readFileSync('check/'+name+'.json','utf8'))
const {levels,pins,failures}=load('teaching-access')
assert.deepEqual(failures,[])
assert.deepEqual(load('teaching-access-phone'),{levels,pins,failures})
const blocks=['一','二','三']
for(const [i,block] of blocks.entries()){
 const mesh=load(['first','04002','04003'][i]+'-connectivity')
 assert.deepEqual(mesh.failures,[])
 for(const {level,doors,stairs,turning_only} of mesh.levels){
   const row=levels.find(r=>r.mid==='0400'+(i+1)&&r.lv===level)
   assert.equal(doors,row.public.length+row.closed.length)
   row.landings=stairs-turning_only
   row.image=readFileSync('check/'+block+'教通行-'+level+'层.png').toString('base64')
 }
}
const sum=k=>levels.reduce((n,r)=>n+r[k].length,0)
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>教学楼入口与通行复核</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#193e36;background:#f5f6f2;font:15px/1.68 system-ui,"Microsoft YaHei",sans-serif}
header,main{max-width:1480px;margin:auto;padding:0 3vw}header{margin:26px auto 16px}
h1,h2,p{margin:0}h1{font-size:clamp(24px,3vw,34px)}h2{font-size:18px;margin-top:18px}
p,small{color:#53675f}nav,section{display:flex;gap:8px;flex-wrap:wrap}
nav{padding:8px 0 16px;align-items:center}nav span{width:12px}button{cursor:pointer;font:inherit;color:inherit;background:white;border:1px solid #c7d5cd;padding:6px 16px;border-radius:7px}button[aria-pressed=true]{background:#145646;color:#fff}button:hover{border-color:#145646}
article{display:grid;grid-template-columns:minmax(0,1fr) 315px;gap:18px;align-items:start}
figure,aside{margin:0;background:white;border:1px solid #d4dcd6;border-radius:12px;overflow:auto}aside{padding:18px}
img{display:block;max-width:100%;max-height:76vh;margin:auto;cursor:zoom-in}figure.wide img{max-width:none;max-height:none;cursor:zoom-out}figure.wide{max-height:78vh}
#name{font-size:22px;margin:0}#stats{font-size:16px;margin:6px 0}#missing{color:#814313}
section{gap:5px;margin-top:5px}section span{padding:2px 6px;background:#eaf4f0;border-radius:4px;font-size:14px}#closed span{background:#faf0e6;color:#774320}
footer{padding:16px 0 32px;color:#4c605c}summary{cursor:pointer;color:#12584a}
@media(max-width:850px){article{grid-template-columns:1fr}button{padding:5px 12px}nav span{width:100%;height:0}header{margin-top:16px}}
</style>
<header><h1>教学楼入口与通行复核</h1>
<p>三栋楼 · 18 层 · ${pins.length} 条门和入口标注 · ${sum('public')} 处开放门位 · ${sum('closed')} 处闭门</p></header>
<main><nav aria-label="楼栋与楼层" id="tabs"></nav>
<article><figure><img id="map" alt="通行复核图" tabindex="0" title="点击切换原尺寸"></figure>
<aside><h2 id="name"></h2><div id="stats"></div><p id="doors"></p>
<h2>本层洗手间</h2><section id="wc"></section>
<h2>关闭的门位</h2><section id="closed"></section>
<h2>未单独标门的轮廓</h2><p id="missing"></p>
<details><summary>查看本层原始标注序号</summary><p id="pins"></p></details>
</aside></article>
<footer>点图可查看原尺寸。检查从主廊到门外的连通性，开放门位另测双向通行，闭门另测阻挡。
未标门的轮廓包括钟楼及内部分间，暂未推定新门。楼层沿用位置按相同轮廓匹配，结果仅反映游戏模型。</footer></main>
<script>
const rows=${JSON.stringify(levels)},pins=${JSON.stringify(pins)},el=id=>document.getElementById(id)
let b=1,f=1
const tabs=[]
function add(label,kind,value){
 const btn=document.createElement('button');btn.textContent=label
 btn.onclick=()=>{if(kind==='b')b=value;else f=value;show()}
 el('tabs').append(btn);tabs.push([btn,kind,value])
}
for(let i=1;i<=3;i++)add(i+' 号楼','b',i)
el('tabs').append(document.createElement('span'))
for(let i=1;i<=6;i++)add(i+' 层','f',i)
function tags(id,list){
 el(id).replaceChildren(...list.map(t=>{const span=document.createElement('span');span.textContent=t;return span}))
}
function show(){
 for(const [btn,k,n] of tabs)btn.setAttribute('aria-pressed',n===(k==='b'?b:f))
 const r=rows.find(row=>row.mid==='0400'+b&&row.lv===f)
 el('name').textContent=b+' 号楼 · '+f+' 层'
 el('stats').textContent=r.public.length+' 处开放门位，'+r.closed.length+' 处闭门'
 el('doors').textContent=(f===1?r.entries.length+' 处楼栋出入口，':'')+r.landings+' 个通往本层的梯口'
 tags('wc',r.washrooms.map(([id,use])=>use+' '+id))
 tags('closed',[...new Set(r.closed)].map(n=>n+(r.closed.filter(v=>v===n).length>1?' × 2':'')))
 el('missing').textContent=r.missing.join('、')||'无'
 const marks=pins.filter(p=>p.mid===r.mid&&p.floor===f)
 el('pins').textContent=marks.map(p=>'第 '+p.i+' 条 · '+(p.no==='entry'?'楼栋入口':p.no)).join('，')||'本层没有单独的门或入口点标注。'
 el('map').parentElement.classList.remove('wide')
 el('map').src='data:image/png;base64,'+r.image
}
el('map').onclick=()=>el('map').parentElement.classList.toggle('wide')
el('map').onkeydown=e=>{if(e.key==='Enter')el('map').click()}
show()
</script></html>`
writeFileSync('check/教学楼入口复核.html',html)
console.log('Published locally',levels.length,'floors',sum('missing'),'outlines without independent doors')
