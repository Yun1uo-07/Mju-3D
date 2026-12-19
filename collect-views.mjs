// Open the public tour's visible menu. Save only the complete base layer
// actually delivered to the viewer for each selected panorama.
import {chromium} from 'playwright-core';
import fs from 'node:fs';
const root='_build/vr',src='https://www.720yun.com/vr/576jz7hkkk9';
fs.mkdirSync(root,{recursive:true});
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',args:['--enable-gpu','--ignore-gpu-blocklist']});
const p=await browser.newPage({viewport:{width:720,height:460},ignoreHTTPSErrors:true});
const scenes=[];
const cache=fs.existsSync(root+'/views.json')?JSON.parse(fs.readFileSync(root+'/views.json')).scenes:[];
let seen=[];
p.on('request',r=>{
 const u=new URL(r.url());
 const id=u.hostname.endsWith('.720static.com')&&u.pathname.match(/\/(\d+)\/imgs\/(?:[frblud]\/l1\/|preview.jpg)/)?.[1];
 if(id)seen.push(id);
});
const files=id=>fs.existsSync(root+'/'+id)?fs.readdirSync(root+'/'+id).filter(f=>/^[frblud]_\d+_\d+.jpg$/.test(f)):[];
const complete=id=>{
 const a=files(id), side=a.some(t=>t.endsWith('_3.jpg')||t.endsWith('_03.jpg'))?3:2;
 return a.length===6*side*side;
};
const sleep=ms=>p.waitForTimeout(ms);
const save=()=>fs.writeFileSync(root+'/views.json',JSON.stringify({src,scenes},null,2));
const pending=new Set();
p.on('response',r=>{
 const u=new URL(r.url());
 if(!u.hostname.endsWith('.720static.com')||!r.ok())return;
 const m=u.pathname.match(/\/(\d+)\/imgs\/(?:[frblud]\/l1\/\d+\/l1_([frblud]_\d+_\d+\.jpg)|(thumb\.jpg))$/);
 if(!m)return;
 const dir=root+'/'+m[1],f=dir+'/'+(m[2]||m[3]);
 if(fs.existsSync(f))return;
 const task=r.body().then(bytes=>{
   if(bytes.length<150||bytes[0]!==255||bytes[1]!==216)return;
   fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(f,bytes);
 }).catch(()=>{}).finally(()=>pending.delete(task));
 pending.add(task);
});
const menus=()=>p.locator('[class*="TextMenuItem"][data-tip]').evaluateAll(es=>es.map(e=>e.dataset.tip));
const hit=async name=>{await p.locator('[class*="TextMenuItem"][data-tip]').evaluateAll((es,s)=>es.find(e=>e.dataset.tip===s).click(),name);await sleep(1120)};
const items=()=>p.locator('[class*="ImageMenuContent"]').evaluateAll(els=>els.map(e=>({
 title:e.textContent.trim(), id:e.style.backgroundImage.match(/\/(\d+)\/imgs\/thumb\.jpg/)?.[1]
})));
try{
 await p.goto(src,{waitUntil:'domcontentloaded',timeout:45000});
 await p.waitForSelector('[class*="ImageMenuContent"]',{timeout:24000});
 await sleep(2800);
 const campuses=['校本部','工业路校区','洪塘校区','首山校区'];
 for(const campus of campuses){
   seen=[];
   if(campus!=='校本部')await hit(campus);
   let groups=(await menus()).filter(n=>!campuses.includes(n));
   if(!groups.length)groups=[''];
   if(process.argv.includes('--missing')&&cache.some(s=>s.campus===campus)&&cache.filter(s=>s.campus===campus).every(s=>s.id&&complete(s.id))){
     scenes.push(...cache.filter(s=>s.campus===campus));continue;
   }
   console.log(campus,groups.length);
   for(const group of groups){
     if(group){seen=[];await hit(group);}
     const positions=await items();
     console.log(campus,group,positions.map(a=>a.id+'/'+a.title).join(' '));
     for(const [i,pos] of positions.entries()){
       let id=pos.id||cache.find(s=>s.campus===campus&&s.group===group&&s.title===pos.title&&s.observed)?.id;
       if(!complete(id)){
         if(i>0) {
           seen=[];
           await p.locator('[class*="ImageMenuContent"]').nth(i).evaluate(el=>el.click());
         }
         await sleep(850);
         for(let j=0;j<35;j++){
           if(!id&&seen.length>5)id=seen.at(-1);
           if(id&&complete(id))break;
           await sleep(220);
         }
       }
       const entry={campus,group,title:pos.title,id,observed:true};scenes.push(entry);
       if(!complete(id))console.log('verify',id,pos.title,files(id).length);
     }
   }
 }
 await Promise.allSettled(pending);save();
 console.log('Listed',scenes.length,'complete',scenes.filter(s=>complete(s.id)).length);
}finally{await browser.close()}
