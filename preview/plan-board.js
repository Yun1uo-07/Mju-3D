import {categories,nameOf,valid,journal,markScope,onFloor} from './plan-notes.js'

const keys=['04001','04002','04003']
const format=v=>Math.round(v*100)/100
const center=(arr)=>arr.reduce(([x,z],[a,b])=>[x+a/arr.length,z+b/arr.length],[0,0])
const line=pts=>pts.map(q=>q.join(',')).join(' ')
const path=rings=>rings.map(pts=>'M'+line(pts)+'Z').join(' ')
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const tags=[
 ['1B 与钟楼',1,376,324,'拍连廊底层与钟楼交界，带到一侧门牌。','pic204'],
 ['一教内院',1,371,281,'从 1B 向 1A 拍，拍到院子两侧和通道尽头。'],
 ['一二教楼梯',2,340,209,'在 2B 一侧沿台阶上行，拍第一次折返与出口。','pic301'],
 ['2B 后门',2,356.4,202.9,'从后门转向一二教楼梯，拍到路面与平台的接缝。','pic218'],
 ['2C 拱廊',2,319.46,174.81,'拍清柱子之间的开口和台阶方向。','pic216'],
 ['二教内院',2,366,168,'拍 2A 朝 2B 的空地，再转向 2C。'],
 ['二三教楼梯',3,291,105,'从 3B 走向风雨廊，带到上下两处平台。','pic214'],
 ['三教中廊',3,278,63,'从 3B 向 3A 拍，左右扫到柱脚、栏杆与中间开口。'],
 ['3C 拱廊',3,243,83,'从拱廊外走入，两边各拍一次，带到最近的门牌。','pic201']
]
export function makeBoard(root,plan,game){
 const seed=plan.localSeed
 const book=seed?journal(plan,'mju.teaching.review.'+plan.meta,seed):journal(plan),data=plan.buildings
 const scopeNames={all:'各层通用',from:'本层及以上',one:'仅本层'}
 let mid=keys[0],floor=1,zoom=1,centerAt,selected=null,draft=[],pendingFile='',url
 const here=game?.here()
 root.innerHTML=`<div class="pb-top"><div class="pb-brand"><b>闽大</b><strong>教学楼校对</strong></div><div class="pb-tools"><button id="pb-in">导入</button><button id="pb-out" class="pb-hot">导出反馈</button></div></div>
 <div class="pb-body">
  <section class="pb-map">
   <div class="pb-tabs"><div id="pb-block"></div><select id="pb-floor" aria-label="楼层"></select><form id="pb-form"><input id="pb-search" maxlength="18" placeholder="找门牌，如 1B101"><button>查找</button></form></div>
   <div class="pb-sites" id="pb-sites"></div>
   <div class="pb-view">
    <svg id="pb-plan" aria-label="本层游戏平面，点击落点，拖动平移"></svg>
    <span class="pb-north">↑ 北</span>
    <div class="pb-scale" id="pb-scale"></div>
    <div class="pb-zoom"><button id="pb-plus" aria-label="放大">＋</button><button id="pb-minus" aria-label="缩小">−</button><button id="pb-fit">复位</button></div>
   </div>
   <div class="pb-foot"><span>● 门位</span><span style="color:#864125">▰ 闭门</span><span>▨ 楼梯</span><span>■ 待核门位</span><span>◆ 参考点</span><span>单位 m</span><label><input id="pb-shared" type="checkbox" checked> 显示跨层参考</label></div>
  </section>
  <div class="pb-side">
   <div class="pb-info"><strong id="pb-title"></strong><p id="pb-tip"></p><div id="pb-jump"></div></div>
   <div class="pb-row"><strong>标注现场</strong><button id="pb-here" hidden>用我当前位置</button><button id="pb-undo">撤一步</button></div>
   <p id="pb-line">在图上点一下，连续点可画通道或楼梯走向。</p>
   <div class="pb-row pb-mark"><select id="pb-kind" aria-label="现场情况"></select><select id="pb-scope" aria-label="标注适用楼层"></select></div>
   <textarea id="pb-msg" rows="2" maxlength="300" placeholder="可选，比如向左折返，平台接三楼"></textarea>
   <div class="pb-row"><button id="pb-photo">对照照片或视频</button><button id="pb-keep" class="pb-hot">保存标注</button></div>
   <div id="pb-media"></div><div class="pb-row" id="pb-preview"></div><div id="pb-status" role="status"></div>
   <details id="pb-issues"><summary id="pb-count"></summary><div id="pb-list"></div></details>
   <details><summary>本楼待核数据</summary><p id="pb-gap"></p></details>
   <p class="pb-fine">图上是游戏模型。导出仅含点位、说明和文件名，原片请另发。标注留在本机浏览器。</p>
  </div>
 </div>
 <input id="pb-import" hidden type="file" accept=".json,application/json">
 <input id="pb-file" hidden type="file" accept="image/*,video/*">`
 const $=id=>root.querySelector('#pb-'+id)
 const button=(parent,text,fn)=>{const el=document.createElement('button');el.type='button';el.textContent=text;el.onclick=fn;parent.append(el);return el}
 const svg=$('plan'),lv=()=>data[mid].levels[floor-1],pointer=new Map()
 const status=s=>$('status').textContent=s
 const site=(title,tip,view)=>{
   $('title').textContent=title;$('tip').textContent=tip
   $('jump').replaceChildren()
   if(view&&game)button($('jump'),'去游戏现场 ↗',()=>game.go(view))
 }
 function visit(name,room){
   if(!game?.visit)return
   const destination=game.visit(mid,floor,room)
   if(destination)button($('jump'),name,()=>{
     if(draft.length){status('请先保存标注或撤回所有点');return}
     if(!destination())status('请先下车并完成当前任务。')
   }).id=room?'pb-door':'pb-gallery'
 }
 const blockButtons=keys.map(k=>button($('block'),nameOf(k),()=>change(k,floor)))
 tags.forEach(([title,n,x,z,tip,view])=>button($('sites'),title,()=>{
   if(!change(keys[n-1],1))return
   selected=[x,z];centerAt=selected;zoom=1.48;site(title,tip,view);draw()
 }))
 for(let i=1;i<=6;i++)$('floor').add(new Option(i+' 层',i))
 $('floor').onchange=()=>{if(!change(mid,+$('floor').value))$('floor').value=floor}
 categories.forEach(s=>$('kind').add(new Option(s,s)))
 for(const [value,title] of Object.entries(scopeNames))$('scope').add(new Option(title,value))
 $('shared').onchange=()=>draw()
 $('kind').onchange=()=>{$('scope').value=$('kind').value==='拍摄方向'?'one':'all'}
 function fit(){
   const pts=lv().floor.flat()
   const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1])
   const a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...zs),d=Math.max(...zs)
   centerAt=[(a+b)/2,(c+d)/2]
   zoom=1
   return [b-a+11,d-c+11]
 }
 let extent,units,base
 function change(k,n,force=false){
   if(draft.length&&!force){status('请先保存当前标注，或撤回所有点');return false}
   status('');$('search').value=''
   mid=k;floor=n;selected=null
   blockButtons.forEach((el,i)=>el.setAttribute('aria-pressed',keys[i]===k))
   $('floor').value=n;extent=fit()
   const b=data[k],l=lv(),doors=b.doors.filter(r=>r[0]===n)
   const lost=b.unplaced.map(r=>r.no)
   const shared=l.shared||{}
   const missing=l.rooms.filter(r=>!shared[r[0]]&&!doors.some(t=>t[1]===r[0])).map(r=>r[0])
   $('gap').textContent='门位待核　'+(missing.join('、')||'无')+'。'+
     Object.entries(shared).map(([n,desc])=>n+' '+desc+'。').join('')+
     (lost.length?'本楼与内院留空冲突的原编号　'+lost.join('、')+'。':'')+'室外折返梯仅作方向参考。'
   site(nameOf(k)+' · '+n+' 层',l.rooms.length+' 处轮廓，'+doors.length+' 处门位。'+(k==='04003'?'请重点核对中间连廊。':'请重点核对内院及两侧楼翼。'))
   visit('去本层连廊 ↗')
   base=''
   for(const key of keys){
     const block=data[key],level=block.levels[n-1]
     base+='<path d="'+path(level.floor)+'" fill-rule="evenodd" fill="'+(key===k?'#d7e8e0':'#e3e6e3')+'" stroke="'+(key===k?'#477f73':'#b1bebb')+'" stroke-width=".19"/>'
   }
   for(const [no,rings,x,z,size,closedUse] of l.rooms){
     const known=shared[no]||doors.some(t=>t[1]===no)
     const use=closedUse||l.uses?.[no],font=use?Math.min(.62,size*.73):Math.min(size,8/(no||'').length)
     const label=use?'<tspan x="'+x+'" dy="-.56em">'+use+'</tspan><tspan x="'+x+'" dy="1.13em">'+no+'</tspan>':no||''
     base+='<path d="'+path(rings)+'" fill-rule="evenodd" fill="'+(known?'#fffdf7':'#f1cfbe')+'" stroke="#728f89" stroke-width=".12"/>'+
     '<text x="'+x+'" y="'+z+'" font-size="'+font+'">'+label+'</text>'
   }
   for(const [,no,x,z,u,v] of doors){
     if(l.closed?.some(([a,b])=>a===x&&b===z)){
       base+='<path data-closed="'+no+'" d="M'+(x-v*.54)+','+(z+u*.54)+'l'+(v*1.08)+','+(-u*1.08)+'" stroke="#864125" stroke-width=".3"/>'
     }else base+='<path d="M'+x+','+z+'l'+u+','+v+'" stroke="#0863a5" stroke-width=".24"/><circle cx="'+x+'" cy="'+z+'" r=".35" fill="#0863a5"/>'
   }
   if(n===1)for(const {pos:[x,,z],outward:[u,v]} of b.entries||[]){
     base+='<path data-entrance="true" d="M'+(x-v)+','+(z+u)+'l'+(v*2)+','+(-u*2)+' M'+x+','+z+'l'+(u*1.25)+','+(v*1.25)+'" stroke="#0863a5" stroke-width=".32"/>'
   }
   for(const c of b.cores){
     if(n<(c.first??1)||n>(c.last??6))continue
     const dx=c.dx??0,dz=c.dz??c.sign
     const at=(u,s)=>[c.x-dz*u+dx*s,c.z+dx*u+dz*s],w=c.width/2
     base+='<path d="'+path([[at(-w,0),at(w,0),at(w,4.5),at(-w,4.5)]])+'" fill="#f1bd5c" stroke="#a1641b" stroke-width=".12"/>'
     for(let j=1;j<9;j++)base+='<path d="M'+line([at(-w,j*.5),at(w,j*.5)])+'" stroke="#a1641b" stroke-width=".08"/>'
   }
   for(const key of ['pic214','pic301']){
     const o=plan.sites[key]
     if(n<=3)base+='<polyline points="'+line([o.spawn,...o.stairPath].map(([x,,z])=>[x,z]))+'" fill="none" stroke="#c98221" stroke-width=".6" stroke-dasharray="1 .24"/>'
   }
   for(const [,i,x,z] of tags)if(i===Number(k.at(-1))&&n===1)base+='<path d="M'+x+','+(z-1.25)+'l1.25,1.25 -1.25,1.25 -1.25,-1.25Z" fill="#8057be" stroke="white" stroke-width=".24"/>'
   draw();return true
 }
 function draw(){
   const w=svg.clientWidth,h=svg.clientHeight
   if(!w||!h||!extent)return
   units=Math.max(extent[0]/w,extent[1]/h)/zoom
   const [x,z]=centerAt
   svg.setAttribute('viewBox',[x-units*w/2,z-units*h/2,w*units,h*units].join(' '))
   let content=base
   function trace(pts,color,number){
     if(!pts.length)return
     const size=Math.max(.3,units*4.5)
     content+='<polyline points="'+line(pts)+'" stroke="'+color+'" fill="none" stroke-width="'+size*.68+'" stroke-linejoin="round"/>'
     pts.forEach(([u,v],j)=>{
       const r=j===0&&number?size*2.2:size
       content+='<circle cx="'+u+'" cy="'+v+'" r="'+r+'" fill="'+color+'" stroke="white" stroke-width="'+size*.28+'"/>'
       if(j===0&&number)content+='<text style="fill:#fff" x="'+u+'" y="'+v+'" font-size="'+size*2.2+'">'+number+'</text>'
     })
   }
   if(selected){
     const r=Math.min(2.15,Math.max(1.05,units*18))
     content+='<circle cx="'+selected[0]+'" cy="'+selected[1]+'" r="'+r+'" stroke="#8748de" stroke-width="'+r*.17+'" fill="#8857ea26"/>'
   }
   if($('shared').checked){
     content+='<g data-cross-floor="true" opacity=".72">'
     book.rows.forEach((r,i)=>{if(r.mid===mid&&r.floor!==floor&&onFloor(r,floor))trace(r.path,'#7653a3',i+1)})
     content+='</g>'
   }
   book.rows.forEach((r,i)=>{if(r.mid===mid&&r.floor===floor)trace(r.path,'#00766b',i+1)})
   trace(draft,'#dd5934')
   if(here&&here.mid===mid&&here.floor===floor)trace(here.path,'#1757ec')
   svg.innerHTML=content
   const length=units>.25?20:units>.075?10:2
   $('scale').textContent=length+' m';$('scale').style.width=length/units+'px'
   $('line').textContent=draft.length?'已落 '+draft.length+' 点　·　'+draft.at(-1).join(' , ')+(draft.length>1?'　约 '+Math.round(draft.slice(1).reduce((s,p,i)=>s+dist(p,draft[i]),0))+' m':''):'在图上点一下，连续点可画通道或楼梯走向。'
   $('undo').disabled=!draft.length;$('keep').disabled=!draft.length
 }
 $('form').onsubmit=e=>{
   e.preventDefault()
   const q=$('search').value.trim().toUpperCase()
   if(!q)return
   const hits=[]
   for(const k of keys)for(const l of data[k].levels)for(const r of l.rooms)if(r[0]===q)hits.push([k,l.level,r])
   if(!hits.length){status(keys.some(k=>data[k].unplaced.some(r=>r.no===q))?'此编号的定位与内院空地冲突，暂未放置。':'没找到此门牌，请核对编号');return}
   const [k,n,r]=hits[0]
   if(!change(k,n))return
   const focus=room=>{
     $('search').value=q;centerAt=selected=room.slice(2,4)
     zoom=(room[5]||lv().uses?.[q])?6.8:2.05
   }
   focus(r);draw()
   const title=(level,room)=>[q,room[5]||lv().uses?.[q],level+' 层',room[5]?'门已关闭':''].filter(Boolean).join(' · ')
   site(title(n,r),hits.length>1?'有重号，请按相邻门牌定位。':lv().shared?.[q]||'紫圈为模型内位置，请按实际入口落点。')
   if(hits.length===1)visit('去门口 ↗',q)
   if(hits.length>1){
     const showDuplicates=()=>hits.forEach(([id,level,room],i)=>button($('jump'),level+' 层 · '+(i+1),()=>{
       if(!change(id,level))return
       focus(room)
       site(title(level,room),'重号 '+(i+1)+' / '+hits.length+'，请按相邻门牌定位。')
       showDuplicates();draw()
     }))
     showDuplicates()
   }
   status('')
 }
 function scale(k,at){
   const before=zoom
   zoom=Math.max(.38,Math.min(7,zoom*k))
   if(at)centerAt=at.map((v,i)=>v+(centerAt[i]-v)*before/zoom)
   draw()
 }
 const point=e=>{
   const rect=svg.getBoundingClientRect()
   return [centerAt[0]+(e.clientX-rect.left-rect.width/2)*units,centerAt[1]+(e.clientY-rect.top-rect.height/2)*units]
 }
 svg.onwheel=e=>{e.preventDefault();scale(e.deltaY>0?.84:1.19,point(e))}
 svg.onpointerdown=e=>{
   svg.setPointerCapture(e.pointerId)
   pointer.set(e.pointerId,{x:e.clientX,y:e.clientY,tap:pointer.size===0})
   if(pointer.size>1)for(const v of pointer.values())v.tap=false
 }
 svg.onpointermove=e=>{
   const a=pointer.get(e.pointerId)
   if(!a)return
   const dx=e.clientX-a.x,dy=e.clientY-a.y
   if(a.tap&&Math.hypot(dx,dy)<5)return
   a.tap=false
   if(pointer.size===2){
     const b=Array.from(pointer.values()).find(v=>v!==a)
     scale(Math.hypot(b.x-e.clientX,b.y-e.clientY)/Math.max(10,Math.hypot(b.x-a.x,b.y-a.y)),point(e))
   }else{centerAt=[centerAt[0]-dx*units,centerAt[1]-dy*units];draw()}
   a.x=e.clientX;a.y=e.clientY
 }
 svg.onpointerup=e=>{
   const a=pointer.get(e.pointerId);pointer.delete(e.pointerId)
   if(!a?.tap)return
   const p=point(e).map(format)
   if(p[0]<150||p[0]>490||p[1]<-30||p[1]>390||draft.length>=256){status('请在教学区范围内落点，每条最多 256 点');return}
   draft.push(p);draw();status('橙色是未保存的标注')
 }
 svg.onlostpointercapture=svg.onpointercancel=e=>pointer.delete(e.pointerId)
 $('fit').onclick=()=>{extent=fit();draw()};$('plus').onclick=()=>scale(1.4);$('minus').onclick=()=>scale(1/1.4)
 $('undo').onclick=()=>{draft.pop();draw();status('')}
 if(here){
   $('here').hidden=false
   $('here').onclick=()=>{
     if(change(here.mid,here.floor)){
       draft=here.path.map(p=>p.slice());centerAt=draft[0];zoom=1.93;$('kind').value='拍摄方向';$('scope').value='one';draw()
       status('蓝点为角色位置，短线指向镜头朝向。可手动改为其他类型。')
     }
   }
 }
 function preview(item){
   if(!game)return
   const panel=$('preview');panel.replaceChildren()
   if(item)button(panel,'游戏里看标注',()=>{if(draft.length)return status('请先保存当前标注');game.show(item)}).id='pb-show'
   if(game.tracing)button(panel,'隐藏标注',()=>{if(!draft.length)game.show(null)}).id='pb-hide'
 }
 function list(){
   $('count').textContent='已保存标注 · '+book.rows.length
   $('list').replaceChildren()
   book.rows.forEach((item,i)=>{
     const div=document.createElement('div');$('list').append(div)
     button(div,(i+1)+' 丨 '+nameOf(item.mid)+' '+item.floor+'F · '+item.kind+' · '+scopeNames[markScope(item)],()=>{
       if(change(item.mid,item.floor)){
         centerAt=selected=center(item.path);zoom=1.54;draw()
         preview(item)
         site(item.kind,[item.text,item.file].filter(Boolean).join(' · ')||'未写说明')
       }
     })
     button(div,'删除',e=>{
       const el=e.currentTarget
       if(el.textContent!=='确认'){el.textContent='确认';return}
       book.rows.splice(i,1);book.save();list();draw()
     })
   })
   preview(book.rows.at(-1))
   $('out').disabled=!book.rows.length
 }
 function clearMedia(){
   if(url)URL.revokeObjectURL(url)
   url=null;pendingFile='';$('media').replaceChildren();$('file').value=''
 }
 $('keep').onclick=()=>{
   const media=$('media').querySelector('video')
   const clip=media?' @ '+media.currentTime.toFixed(1)+'s':''
   const row={mid,floor,scope:$('scope').value,kind:$('kind').value,id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9),text:$('msg').value.trim(),path:draft,file:pendingFile.slice(0,126)+clip}
   if(!valid(row)||book.rows.length>=400){status('请核对点位，最多保存 400 条');return}
   book.rows.push(row)
   status(book.save()?'已保存第 '+book.rows.length+' 条，完成后点导出反馈。':'浏览器无法保存，请立即导出。')
   draft=[];$('msg').value='';$('kind').onchange();clearMedia();list();draw()
 }
 $('out').onclick=()=>{book.download();status(draft.length?'已导出已保存的标注，橙色草稿尚未保存。':'已生成 JSON，请将文件和对应原片发给我。')}
 $('in').onclick=()=>$('import').click()
 $('import').onchange=async e=>{
   try{
     const file=e.target.files[0];if(!file)return
     if(file.size>6000000)throw Error()
     const [n,ok]=book.load(await file.text())
     status('导入 '+n+' 条，已自动去重。'+(ok?'':'请立即导出备份。'));list();draw();$('issues').open=true
   }catch{status('无法导入，请选择相同底图导出的反馈 JSON。')}
   e.target.value=''
 }
 $('photo').onclick=()=>$('file').click()
 $('file').onchange=e=>{
   const f=e.target.files[0];if(!f)return
   clearMedia();pendingFile=f.name
   const v=document.createElement(f.type.startsWith('video')?'video':'img')
   v.controls=true;v.playsInline=true
   v.onerror=()=>{v.remove();status('此格式无法预览，已记下文件名。')}
   url=URL.createObjectURL(f);v.src=url
   $('media').append(v,document.createTextNode(f.name));button($('media'),'移除',clearMedia)
 }
 const observer=new ResizeObserver(draw);observer.observe(svg)
 list();change(here?.mid||mid,here?.floor||1)
 if(here){centerAt=here.path[0];zoom=1.42;draw()}
 return ()=>{observer.disconnect();clearMedia()}
}
