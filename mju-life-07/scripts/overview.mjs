import {chromium} from 'playwright-core'
import {readFileSync} from 'node:fs'
const browser=await chromium.launch({channel:'msedge',headless:true})
try {
 const p=await browser.newPage({offline:true})
 const image=id=>'data:image/jpeg;base64,'+readFileSync('preview-pages/'+id+'.jpg').toString('base64')
 const css=`<style>
 *{box-sizing:border-box}body{margin:0;background:#f6f6f0;color:#163e39;font:18px/1.5 "Microsoft YaHei",sans-serif}
 main{display:grid;grid-template-columns:1fr 1fr;gap:8px}figure{margin:0;position:relative}
 img{width:100%;display:block;aspect-ratio:1024/600;object-fit:cover}
 span{position:absolute;left:16px;top:16px;padding:6px 16px;background:#133731e8;border-radius:7px;font-weight:700;color:white}
 .old{background:#333836df} header{padding:36px 42px 0;font-size:28px}b{display:block;font-size:46px;letter-spacing:.04em}small{font-size:23px}article{margin:24px 42px 0}h2{font-size:34px;margin:0 0 7px}p{margin:0 0 14px;font-size:26px}article img{border-radius:18px}footer{margin:18px 42px 28px;font-size:22px;color:#47665d}</style>`
 async function shot(path,width,body){
  await p.setViewportSize({width,height:300})
  await p.setContent(css+body)
  await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
  await p.screenshot({path,quality:94,fullPage:true})
 }
 for(const [file,list]of [
  ['furong-075',[['before075-axis','改前　中轴水渠'],['furong075-axis','改后　叠水喷泉'],['before075-sign','改前　侧路'],['furong075-sign','改后　导向牌与盲道']]],
  ['furong-near-075',[['furong075-front','喷泉　低石阶'],['furong075-side','西侧　导向牌'],['furong075-high','广场　两侧步道'],['furong075-night','夜景　庭院灯']]],
  ['bridge-073',[['old072-down','改前 · 下桥'],['new073-down','改后 · 下桥'],['old072-turn','改前 · 左侧绿地'],['new073-turn','改后 · 左侧绿地']]],
  ['overview-074',[['community074-2C-right','2C　右侧出口'],['community074-3C-left','3C　左侧出口'],['community074-04028','博览　首层办公窗'],['community074-04047','菊园餐厅　入口']]],
  ['residences-074',[['community074-04044-wide','一堂　松园'],['community074-04045-wide','二堂　篁园'],['community074-04046-wide','三堂　梅园'],['community074-04047-wide','四堂　菊园']]]
 ]){
  await shot('preview-pages/'+file+'.jpg',1440,'<main>'+list.map(([k,t])=>'<figure><img src="'+image(k)+'"><span class="'+(k.startsWith('old')?'old':'')+'">'+t+'</span></figure>').join('')+'</main>')
 }
 await shot('dist/桥头两张.jpg',1000,`<header><small>闽大同游　 /　图书馆西侧　 /　游戏机位参考</small><b>桥头先拍这两张</b>白天横拍，手机 1×，站在人行道上。</header>
 <article><h2>01　桥上看下坡</h2><p>离栏杆尽头约 15 米，拍进两侧栏杆、坡脚和远处路口。</p><img src="${image('community074-bridge')}"></article>
 <article><h2>02　过桥后看左侧</h2><p>沿人行道再走约 15 米，向左拍路缘、树干和后面的楼。</p><img src="${image('community074-grove')}"></article>
 <footer>暂按至善桥定位。如果现场和图里不同，保留附近楼名或桥名就好。</footer>`)
}finally{await browser.close()}
