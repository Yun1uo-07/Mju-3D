// A phone-sized reference book. Embed only our own in-game stills.
import {readFileSync,writeFileSync} from 'node:fs'
const data=JSON.parse(readFileSync('check/service-report.json','utf8'))
const meals=['松园','篁园','梅园','菊园']
const image=k=>'data:image/jpeg;base64,'+readFileSync('preview-pages/community074-'+k+'.jpg').toString('base64')
const rooms=Object.keys(data).sort((a,b)=>data[a].building.localeCompare(data[b].building,'zh-CN',{numeric:true}))
const items=[...rooms,'04044','04045','04046','04047'].map(id=>{
 const meal=!data[id],n=Number(id)-4044
 const title=meal?'第'+'一二三四'[n]+'食堂 · '+meals[n]+'餐厅':data[id].building
 const photos=[]
 if(meal||['04015','04028','04034','04056'].includes(id))photos.push(['全景',image(id+'-wide')])
 photos.push([meal?'门面':'首层',image(id)])
 if(meal||['04028','04034','04056'].includes(id))photos.push(['入夜',image('night-'+id)])
 const guide=meal?[
   '从一堂侧面拍进大屏、雨棚和六意超市的相对位置。',
   '斜拍红色框架和一侧转角，保留二楼栏杆与地面。',
   '从外梯侧面拍到店铺、楼梯平台和顶层边缘。',
   '在门外斜拍菊园餐厅门头和侧墙，带上雨棚与地坪。'
 ][n]:id==='04056'?'退到能看全台阶的位置，斜拍入口、首层办公窗和楼上第一排阳台。':'从室外斜拍楼号、入口旁三四扇办公窗和二层阳台。顺手记下从外面看生管室在哪一边。'
 return {id,title,photos,guide}
})
writeFileSync('dist/生活区逐栋预览.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>生活区 · 逐栋对照</title>
<style>
*{box-sizing:border-box}body{margin:auto;max-width:920px;background:#f4f4ee;color:#112e2d;font:16px/1.6 "Microsoft YaHei",sans-serif;padding:clamp(14px,3vw,32px)}
header,section,nav,aside{display:flex;align-items:center;justify-content:space-between;gap:8px}
header{margin:0 0 18px;color:#376960;font-weight:600;letter-spacing:.04em;font-size:14px}
select,button{background:white;color:#153f39;border:1px solid #becdc4;font:inherit;padding:9px 13px;border-radius:11px;cursor:pointer}
select{flex:1;min-width:0;font-weight:700;font-size:18px}button{min-height:44px}section button{font-size:24px;line-height:1;padding:9px 16px}
img{display:block;width:100%;aspect-ratio:1024/600;background:#cad8d1;border-radius:14px;margin:14px 0}
nav{justify-content:flex-start}nav button{padding:5px 14px}button[aria-pressed=true]{color:white;background:#0d6153;border-color:#0d6153}
small{font-size:13px;color:#4c655f}h2{margin:21px 0 6px;font-size:17px}p{margin:0 0 14px}
@media(max-width:440px){aside{align-items:flex-start;flex-direction:column}nav button{padding:5px 13px}}
</style>
<header>闽大同游　/　生活区对照 <output></output></header>
<section><button id="prev" aria-label="上一栋">‹</button><select aria-label="选择楼栋">${items.map(({id,title})=>'<option value="'+id+'">'+title+'</option>').join('')}</select><button id="next" aria-label="下一栋">›</button></section>
<img alt=""><aside><nav aria-label="选择角度"></nav><small>游戏画面　·　0.7.4</small></aside>
<h2>现场对照</h2><p></p><small>手机 1× 横拍即可，尽量避开人脸、门禁屏幕和车牌。窗数、办公室与餐厅陈设均为估算。</small>
<script>
const sites=${JSON.stringify(items)},pick=document.querySelector('select'),photo=document.querySelector('img'),nav=document.querySelector('nav')
function show(i){
 i=(i+sites.length)%sites.length
 const s=sites[i]
 pick.selectedIndex=i
 document.querySelector('output').textContent=(i+1)+' / '+sites.length
 document.querySelector('p').textContent=s.guide
 nav.replaceChildren()
 for(const [angle,src] of s.photos){
  const btn=document.createElement('button')
  btn.textContent=angle
  btn.onclick=()=>{photo.alt=s.title+' · '+angle;photo.src=src;for(const a of nav.children)a.setAttribute('aria-pressed',String(a===btn))}
  nav.append(btn)
 }
 nav.firstChild.click()
}
pick.onchange=()=>show(pick.selectedIndex)
document.getElementById('prev').onclick=()=>show(pick.selectedIndex-1)
document.getElementById('next').onclick=()=>show(pick.selectedIndex+1)
show(sites.findIndex(s=>s.id==='04028'))
</script></html>`)
console.log(items.length,'locations',items.reduce((n,s)=>n+s.photos.length,0),'captures')
