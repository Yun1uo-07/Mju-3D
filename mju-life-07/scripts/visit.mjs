import {readFileSync,writeFileSync} from 'node:fs'
const m=JSON.parse(readFileSync('output/campus_meta.json'))
const ids=Object.keys(m.lobbies)
const body=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>闽大同游 · 门厅补拍</title>
<style>
*{box-sizing:border-box}body{font-family:system-ui,sans-serif;color:#1d3937;margin:auto;max-width:570px;padding:23px 20px 42px;background:#f4f5ef}h1{margin:16px 0 5px;font-size:27px}p{line-height:1.65;color:#52635d;font-size:15px;margin:8px 0 14px}label{display:block}select,button{font:inherit;border-radius:11px;border:1px solid #becdc6;padding:12px;color:#184e44;background:white}select{width:100%;font-size:19px;font-weight:650;margin:8px 0 10px}b,small{font-size:14px;color:#197565}h2{font-size:17px;margin:19px 0 10px}div{display:flex;gap:7px}button{flex:1;white-space:nowrap}button.pick,button.main{background:#0d6458;color:#fff;border-color:transparent}section{padding:8px 16px;background:white;border-radius:14px;margin:8px 0 15px}section label{display:flex;gap:10px;align-items:center;padding:12px 0;border-bottom:1px solid #ebefe9}section label:last-child{border:none}input{accent-color:#146555;width:20px;height:20px;flex-shrink:0}span{line-height:1.5}header{display:flex;justify-content:space-between}footer{margin-top:26px;font-size:13px;color:#58726b;line-height:1.75}output{display:block;color:#126555;font-size:14px;margin-top:12px}a{color:#125b56}
</style>
<header><b>闽大同游　/　实地核对</b><small id="total"></small></header>
<h1>一栋楼，三张就够起步</h1>
<p>顺路拍自己的楼就行。站在门外朝里看，记一下生管室在哪边。请避开正脸、屏幕信息和个人资料，不方便拍室内时只拍门外。</p>
<label>选择楼栋<select id="building">${ids.map(id=>'<option value="'+id+'">'+m.quarters[id].name+'</option>').join('')}</select></label>
<h2>从门外朝里看，生管室在</h2>
<div><button data-side="-1">左边</button><button data-side="1">右边</button><button data-side="0">看不清</button></div>
<h2>拍到哪儿了</h2>
<section>
<label><input type="checkbox"><span>门外全景<br><small>楼号、雨棚、台阶与路面一起入镜</small></span></label>
<label><input type="checkbox"><span>朝里平拍<br><small>带上闸机整排、服务窗与天花板</small></span></label>
<label><input type="checkbox"><span>侧面斜拍<br><small>拍出入口到闸机的距离和生管室位置</small></span></label></section>
<div><button class="main" id="export">导出核对记录</button><button id="copy">复制摘要</button></div>
<output id="tip"></output>
<footer>1× 横拍，保留原图。有人或电动车挡住，横移两步再补一张就行。拍摄仅限允许区域。<br>记录只存在本机当前浏览器。这里不读取照片，也不上传文件。导出后可把记录和照片一起发给制作方。<br><a href="补拍路线.html">查看全校补拍示意图</a></footer>
<script>
const by=id=>document.getElementById(id),sel=by('building'),sides=[...document.querySelectorAll('button[data-side]')],checks=[...document.querySelectorAll('input')],key='mju.05.capture'
let rows={}
try{rows=JSON.parse(localStorage.getItem(key)||'{}')}catch{}
const show=()=>{const d=rows[sel.value]||{};checks.forEach((c,i)=>c.checked=!!d.shots?.[i]);sides.forEach(s=>{s.classList.toggle('pick',d.side===+s.dataset.side);s.setAttribute('aria-pressed',d.side===+s.dataset.side?'true':'false')});by('total').textContent=Object.keys(rows).length+' 栋已记录';by('tip').textContent=''}
const save=s=>{rows[sel.value]={id:sel.value,name:sel.selectedOptions[0].text,side:s??rows[sel.value]?.side,shots:checks.map(c=>c.checked)};show();try{localStorage.setItem(key,JSON.stringify(rows))}catch{by('tip').textContent='暂时无法自动保存，请及时导出记录。'}}
sides.forEach(s=>s.onclick=()=>save(+s.dataset.side));checks.forEach(c=>c.onchange=()=>save());sel.onchange=show
const summary=()=>Object.values(rows).map(d=>d.name+' · 生管室'+(d.side===1?'在右':d.side===-1?'在左':'待确认')+' · 已拍 '+d.shots.filter(Boolean).length+' 张').join('\\n')
by('export').onclick=()=>{if(!Object.keys(rows).length){by('tip').textContent='先选一栋楼记录';return}
const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify({view:'面向大厅',entries:rows},null,2)],{type:'application/json'}));link.download='闽大门厅核对.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2500)}
by('copy').onclick=async()=>{let s=summary();if(!s)return;try{await navigator.clipboard.writeText(s);by('tip').textContent='已复制记录'}catch{by('tip').innerText=s}}
sel.value='04056';show()
</script></html>`
writeFileSync('dist/门厅补拍.html',body)
