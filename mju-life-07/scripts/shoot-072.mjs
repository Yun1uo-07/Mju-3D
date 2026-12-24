import {readFileSync,writeFileSync} from 'node:fs'
const places=[
 ['01','图书馆旁 · 桥上看下坡','community074-bridge','在靠近弯道的一头，离栏杆尽头约 15 米，站在人行道上朝出桥方向拍。','把栏杆尽头、道路弯向和对面建筑一起拍进来。桥名暂按至善桥，现场有牌子就带上。'],
 ['02','出桥后 · 左转看绿地','community074-grove','沿同侧人行道再走约 15 米，转向左边的草地，保留脚下路缘和远处的楼。','顺手回头拍一张上桥方向，带上坡脚和树干。能从岸边拍到桥身侧面更好。'],
 ['03','1–2 号楼 · 折返楼梯','community074-stop-pic301','从廊外斜拍，取全第一级、转向平台、上层出口和楼号。','若 2–3 号楼那座走向不同，再拍同角度。记下平台数和起步方向即可。'],
 ['04','2C、3C · 廊内两侧','community074-3C-right','在中间展板前，沿左右两侧通道各拍一张，尽量带到地面和柱脚。','拍一张经过转角能同时看到展板与外柱的斜视图，便于核对内退距离和坡度。'],
 ['05','1B · 钟楼下方','community074-stop-pic204','沿 1B 外侧人行道斜拍连廊，尽量包含桥下车道和钟楼转角。','遇到游戏里整面白墙的位置，把相邻楼号、墙角、窗列和屋檐一起拍到。'],
 ['06','一堂 · 六意与一区二','update-corner','从一堂这侧斜拍，把六意灯箱和立德 2 号楼门牌一起拍进来。','再拍一张入口两侧墙角和楼上两层。拍不全时在原地转动手机，保留三分之一重叠。'],
 ['07','致强 · 球场绿网','community074-stop-pic303','站在球场网角拍入口。保留网顶、球架、缺口和旁边的跑道或泳池。','顺路再拍另一组场地，注明南侧还是北侧，重点看两块场地中间的隔网。'],
 ['08','群芳栈道 · 岸线','verify-along','站在栈道接入岸边的位置，顺着木板朝前拍，左右都留一点。','尽量把栏杆终点、草坡和岸上道路同时拍到，能看到接岸处的台阶最好。'],
 ['09','明达 · 一楼办公窗','community074-04056-wide','从外面退到能看全楼角的位置，把楼号、第一排阳台和整块侧墙拍在一起。','从室外斜拍连续三四扇办公窗和二层阳台。不要拍办公室内人员或屏幕。'],
 ['10','第四食堂 · 门厅转角','community074-04047-wide','选门外一侧，斜拍正门和侧面，画面里留出屋顶和地面。','如果背面有长白墙，拍到边上的窗、楼梯或设备格栅即可。'],
 ['11','芙蓉广场 · 临水台阶','community074-stop-furong','从理念石旁边朝水边斜拍，带上旗杆底、台阶和立碑。','用同一处固定物作参照，检查台阶有几级、通往哪边。'],
 ['12','南门 · 校名石两端','community074-stop-gate','站在人行道拍校名石侧边，尽量带到英文立体字、红旗、草坪和车道。','如果正面没有树，保留整段空地，方便校准净空范围。']
]
const photo=k=>'data:image/jpeg;base64,'+readFileSync('preview-pages/'+k+'.jpg').toString('base64')
const panels=places.map(([no,name,key,...items],i)=>`<article><img src="${photo(key)}" alt="${name} 的游戏画面"><div><small>${i<2?"图书馆西侧 · 暂定至善桥":i===8||i===9?"生活区 · 优先":"顺路选拍"}　/　游戏机位</small><h2><span>${no}</span> ${name}</h2>${items.map((txt,k)=>`<label><input type="checkbox" id="q${i}-${k}"><span>${i<2&&!k?'<b>优先</b>':''}${txt}</span></label>`).join('')}</div></article>`).join('')
writeFileSync('dist/现场补拍.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>闽大同游 · 到校补拍</title>
<style>
*{box-sizing:border-box}body{background:#f4f5f0;color:#173731;margin:0;font:16px/1.65 system-ui,"Microsoft YaHei",sans-serif}header{position:sticky;top:0;background:#153e37;color:white;z-index:1}header div,main{max-width:880px;margin:auto;padding:0 18px}header div{height:54px;display:flex;align-items:center;justify-content:space-between;font-size:15px}meter{width:64px;accent-color:#bdebb6}h1{font-size:clamp(26px,5vw,34px);letter-spacing:-.04em;margin:20px 0 4px}p{margin:0 0 21px;color:#435b55}section{display:grid;gap:17px;grid-template-columns:repeat(auto-fit,minmax(min(330px,100%),1fr))}article{background:white;overflow:hidden;border-radius:14px;border:1px solid #dbe4dd}img{width:100%;aspect-ratio:1024/600;object-fit:cover;display:block}article{align-self:start}article div{padding:10px 17px 13px}h2{margin:5px 0;font-size:21px}h2 span,small{color:#58776c}h2 span{font-size:16px;margin-right:6px;font-variant-numeric:tabular-nums}label{display:flex;gap:10px;padding:13px 0;border-top:1px solid #e4ece6;cursor:pointer}input{accent-color:#176250;flex:none;width:21px;height:21px;margin:3px 0 0}input:checked+span{color:#76948a;text-decoration:line-through}b{display:inline-block;border-radius:6px;background:#ffeec8;color:#834713;font-size:13px;padding:0 6px;margin-right:6px}footer{padding:22px 0 48px}button{color:#165d51;border:1px solid #9bb5ad;padding:9px 13px;background:transparent;border-radius:9px}
</style><header><div>闽大同游　/　到校补拍 <output></output></div></header><main><h1>先拍宿舍一楼和食堂转角</h1>
<p>白天用手机 1× 横拍，保留原图。先拍 09 和 10，每处一张就够。其余十处顺路再拍。下图来自游戏，现场位置以实景为准。</p><section>${panels}</section>
<footer><p>路人或车辆入镜没关系，尽量避开正脸、车牌、门禁屏和宿舍私密空间。站在安全的人行区域拍，别站在车道或楼梯中间。只需把原图放到 Mju-3D 的 pic 文件夹，文件名写地点和拍摄方向即可。</p><p>勾选状态仅保存在当前浏览器。若浏览器限制本地存储，只在本页打开时有效。</p>
<button type="button">清空已勾选项</button></footer></main>
<script>const inputs=Array.from(document.querySelectorAll('input')),key='mju-field-073'
function count(){document.querySelector('output').textContent=inputs.filter(x=>x.checked).length+' / '+inputs.length}
function save(){count();try{localStorage.setItem(key,JSON.stringify(inputs.filter(x=>x.checked).map(x=>x.id)))}catch{}}
try{const done=JSON.parse(localStorage.getItem(key)||'[]');for(const x of inputs)x.checked=done.includes(x.id)}catch{}
count();document.addEventListener('change',save);document.querySelector('button').onclick=()=>{if(confirm('清空本页勾选记录？')){for(const x of inputs)x.checked=false;save()}}
</script></html>`)
