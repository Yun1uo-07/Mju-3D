import {readFileSync,writeFileSync} from 'node:fs'
const views=JSON.parse(readFileSync('preview/stations.json'))
const entries=[['release-hello','南门 · 回头打个招呼','按 G 转身挥手，向前走时自然转回。'],['model','小黄 · 从三视图到动作','角色文件含 17 根骨骼，画面来自导出的 GLB。'],['cycling','骑行 · 教学楼外侧','按 F 上车，W 加速，空格刹车。'],['release-pic122-night','图书馆 · 夜景','竖牌字形取自第 122 张，移至临路外柱旁。']]
for(const [id,v]of Object.entries(views)){
 const no=id.slice(3,6)
 const memo=({...{"301":"按现场反馈设在 1–2 号教学楼连廊首个开间，跑数和尺寸待复核。","302":"参考补拍 36 的深色灯箱、蓝色门楣和带金属遮阳格的窗户。","303":"按球场边界布网，补拍 38 提供网格样式，开口待核。","304":"北侧四组球场分别设置绿网，保留场间通路。","201":"3C 展示墙退入廊内，前方保留横向通行。","204":"1B 与钟楼之间改为开放走廊，下面保留车道。","206":"临河停车区补植草砖，木栈道连续贴岸。","210":"行政楼桥北侧过街标线和旗杆，桥栏沿用首批照片的构造。","214":"折返楼梯接入风雨廊上层，梯段数和尺寸估算。","216":"按仰拍角度补拱边、端柱和廊下照明。","218":"后门、竖窗与入口台阶按照片比例制作。","221":"师生服务中心玻璃移至柱廊深处。","222":"旧馆补黄砖门厅，门廊进深为估算。","225":"博学广场通向新馆的拱顶与灯光。","226":"西区玻璃门和顶面条灯，保留门洞。","227":"东区入口的电子屏，展示内容为示意。","229":"三堂沿街店面、外楼梯与夜灯。","231":"三创中心入口玻璃和招牌，门窗间距估算。","233":"二堂临街面和入口灯框。","234":"二区一号楼下的服务点，按毓英一号楼临街面推定。","235":"一堂入口和二层露台，灯光亮度估算。","238":"照片名与定位有出入，围网样式用于原致远片区球场。","239":"按校图保留酒店位置，照片用于入口配色与夜灯。"},102:'沿用首批石栏板和伸缩缝构造，桥头位置参照补拍第 10 张。',115:'石材柱脚、黄砖与带坡度的廊下铺装。',116:'未拍到楼号，按毓英社区入口风格制作。',117:'双屏、吊麦和桌椅配色用于 1B101 示意。',118:'按金色院名、白圆柱和灰色台阶复建。',119:'保留石牌与三个地灯，具体点位估算。',120:'实拍招牌字形、门廊、金属雨棚与台阶。',121:'右侧铭牌与花窗，生管室方向仍待核对。',122:'首层可通行，竖牌在临街一侧。',123:'补二层门楣、电子屏与空调机组。'})[no]
 entries.push(['release-'+id+(id==='pic117'?'-player':["pic302","pic214","pic216","pic201","pic226","pic227","pic229","pic235","pic233","pic239","pic225","pic115_1","pic234","pic221","pic222"].includes(id)?'-night':''),v.name,(no>=300?'现场反馈':no>=200?'补拍 '+(no-200):'首批 '+no)+'　'+memo])
}
entries.unshift(
 ['furong075-axis','芙蓉广场 · 回看中轴','从理念石前方向南门看，正对低矮的圆形叠水台，远处是水渠。'],
 ['furong075-sign','广场侧路 · 蓝橙导向牌','按照片的中英文顺序排版，校徽使用简化标记。根据楼名方向暂放西侧路口。'],
 ['furong075-front','叠水喷泉 · 台阶边缘','低石阶连到四灯平台。圆池位置沿用校图，石阶数量与池高为估算。'],
 ['furong075-side','侧面 · 红砖盲道转角','导向牌后留出步行通道，弯道线与树位按现有路形布置。'],
 ['furong075-high','广场与水渠 · 鸟瞰','中间留圆池，水渠两边的步道与台阶相接。'],
 ['furong075-night','芙蓉 · 入夜','庭院灯、石台叠水和水面喷流。光色为示意。'],
 ['community074-2C-right','2C · 朝右侧出口看','按现场反馈拆掉两侧误放的展板和墙脚。主展板保留在中间。'],
 ['community074-3C-left','3C · 朝左侧出口看','左、右两个侧口现均可步行穿过。踏步尺寸待复核。'],
 ['community074-04028','博览 1 号楼 · 首层办公窗','从楼外看办公窗，楼上保留宿舍走廊。桌椅、文件柜和百叶属于估算。'],
 ['community074-04034','求实 3 号楼 · 公共门厅','保留闸机与原门洞。首层办公开间按柱距推定。'],
 ['community074-04056-wide','明达 5 号楼 · 台阶与门廊','这栋的首层高于室外地坪，按原门廊高度布置办公窗。'],
 ['community074-04044-wide','第一食堂 · 松园餐厅','补过厅门框、灯具和外挑雨棚，保留原照片里的深色屏幕。'],
 ['community074-04045-wide','第二食堂 · 篁园餐厅','红色柱面、悬挑条带、门框和窗后就餐空间。'],
 ['community074-04046-wide','第三食堂 · 梅园餐厅','补踏步边缘、店铺入口和遮阳格。门后是示意内景。'],
 ['community074-04047','第四食堂 · 菊园餐厅','沿入口补金属拉手、玻璃防撞条、灯槽和雨棚。'],
 ['community074-night-04044','松园 · 入夜','窗后柜台、桌椅和吊灯采用两层背景，实际内部布局待补拍。'],
 ['community074-night-04028','博览 · 一楼晚灯','亮度分布为示意。办公室仅能从室外观看。'],
 ['community074-grove','至善桥 · 出桥后看左边','远处分层，近处可分辨树干与透光枝叶。树位为估算。'],
 ['new073-down','图书馆西侧 · 下桥视线','路缘和桥头坡脚连通，按人行道、车道和转弯视线避让树木。'],
 ['new073-turn','出桥左侧 · 绿地','调整近景树形与远处林带。树木点位和密度待现场照片核对。'],
 ['new073-cross','路口回望桥头','修补伸入车道的两片三角形铺装。'],
 ['new073-pic301','1–2 号楼 · 连廊下方','按室内分区控制绘制范围，近处保留踏步和扶手。'],
 ['new073-wall197','公寓 · 山墙与阳台','补石材基座、分层收边和雨水管。未确认开窗处保留实墙。'],
 ['new073-wall360','第四食堂 · 侧墙','按立面固有开间补做分格和竖向收边，〈外墙复核〉列有估算范围。'],
 ['update-entryWest','一区二 · 一堂侧新入口','西向门厅、闸机与传送点一起移位。门洞位置和上方窗格暂按开间估算。'],
 ['update-corner','第一食堂东侧 · 六意与立德 2 号楼','在六意超市机位点击「走回一区二」，沿过街路线抵达门厅。'],
 ['update-market','六意超市 · 夜间','照着你拍的《1堂2》补了发光招牌和蓝色门楣，货架为示意。'],
 ['update-entry12','1–2 号教学楼 · 折返楼梯','到手帐里的「2B 旁 · 1–2 号楼折返楼梯」，可自动上楼和下楼。'],
 ['update-landing12','1–2 号风雨廊 · 休息平台','两座楼梯共用四跑折返结构。实际跑数与起步方向待复核。'],
 ['update-court','致强 · 南侧绿网','校图场界与实拍网格结合，开口位置待现场核对。'],
 ['update-courtN','致强 · 北侧球场','围网沿四组场地铺设，绿地和穿行通道保留。'],
 ['update-bridge','图书馆西侧 · 至善桥','暂按这座桥处理。桥中段相对桥头抬升约 2.65 米，高差待核。'],
 ['update-deck','至善桥 · 路面视角','在手帐选至善桥后，可沿桥面自动走到北桥头。'],
 ['verify-library','01　新图书馆 · 临街入口','发光竖牌在右侧外柱，拱顶上方已去掉横排字。'],
 ['verify-incline12','02　风雨廊 · 石板缓坡','1–2 号和 2–3 号楼的廊下都有爬升。模型高差约 40 和 46 厘米，待实测。'],
 ['community074-stop-pic201','03　3C · 廊内展示墙','展板退至内墙，前方可以横穿，2C 同步调整。'],
 ['verify-entry','04　3B 旁 · 通往风雨廊上层','四跑楼梯在三个平台折返，通往 2–3 号连廊。点击「沿楼梯上楼」体验。'],
 ['verify-landing','楼梯 · 第一次折返','转过身就能看见下一跑和外侧柱廊。'],
 ['verify-middle','楼梯 · 中间平台','回到临廊一侧再次折返，随后从顶层门洞进入走廊。'],
 ['verify-clockHigh','05　1B 与钟楼 · 三层走廊','黄砖柱之间留空，栏杆和白色梁带沿廊布置，下面保留柏油路。'],
 ['verify-desk','06　师生综合服务中心 · 柱廊','玻璃门窗在内侧，台阶上方的走廊横向贯通。'],
 ['verify-shore','07　群芳栈道 · 贴岸单线','沿岸一侧敞开，护栏只在临水侧。木道曲线根据校图水岸推定。'],
 ['verify-along','群芳栈道 · 步行视角','手帐里选择「群芳栈道 · 东段」，可以从中途沿岸走向东端。']
)
const image=id=>'data:image/jpeg;base64,'+readFileSync('preview-pages/'+id+'.jpg').toString('base64')
writeFileSync('dist/实拍更新预览.html',`<!doctype html><html lang="zh"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>小黄看校园 · 闽大同游</title>
<style>*{box-sizing:border-box}body{margin:0;color:#16312d;background:#f7f6f1;font:16px 'Microsoft YaHei',sans-serif}main{max-width:1240px;margin:auto;padding:36px 4vw 66px}header,nav{display:flex;align-items:center;gap:18px;flex-wrap:wrap}header{justify-content:space-between;border-bottom:1px solid #cdd8cf;padding-bottom:25px}a{color:#126459;text-underline-offset:6px}h1{letter-spacing:1px;font-size:clamp(31px,4vw,58px);margin:40px 0 10px}p{line-height:1.65;color:#586960;margin:5px 0 26px}section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px 24px}article:first-child{grid-column:1/-1}img{display:block;width:100%;border-radius:14px}button{background:none;padding:0;border:none;cursor:zoom-in;width:100%}h2{font-size:20px;margin:16px 0 0}article p{font-size:14px}dialog{padding:0;border:none;max-width:96vw;max-height:95vh;background:transparent}dialog::backdrop{background:#0b201fe3}dialog img{max-height:93vh;object-fit:contain;cursor:zoom-out}@media(max-width:700px){section{display:block}main{padding-top:23px}}</style>
<main><header><b>闽大同游　/　0.6</b><nav><a href="小黄动作预览.html">旋转小黄</a><a href="MJU-Life.html">进入校园</a></nav></header><h1>小黄看校园</h1><p>游戏实机画面与角色预览。按 J 选地点，点击图片可放大。</p><section>${entries.map(([id,title,desc])=>'<article><button><img loading="lazy" src="'+image(id)+'" alt="'+title+'"></button><h2>'+title+'</h2><p>'+desc+'</p></article>').join('')}</section></main>
<dialog><img alt="放大预览"></dialog><script>const viewer=document.querySelector('dialog');for(const b of document.querySelectorAll('button'))b.onclick=()=>{viewer.firstChild.src=b.firstChild.src;viewer.showModal()};viewer.onclick=()=>viewer.close()</script></html>`)
console.log(entries.length+' frames')
