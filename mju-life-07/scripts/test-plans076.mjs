import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'msedge',headless:true})
try{
 const p=await b.newPage({offline:true,viewport:{width:1140,height:892}})
 const problems=[]
 p.on('pageerror',x=>problems.push(String(x)))
 p.on('request',r=>{if(/^https?:|^wss?:/.test(r.url()))problems.push(r.url())})
 await p.goto(pathToFileURL('dist/教学楼对照.html').href)
 const visits=await p.evaluate(()=>{
   const items=[]
   for(const b of document.querySelectorAll('#build button')){
    b.click()
    const sel=document.querySelector('select')
    for(let i=0;i<sel.length;i++){
     sel.selectedIndex=i;sel.dispatchEvent(new Event('change'))
     items.push([document.querySelectorAll('svg g').length,document.querySelectorAll('svg circle').length])
    }
   }
   return items
 })
 assert.equal(visits.length,21)
 assert.equal(visits.reduce((a,[n,m])=>a+m,0),767)
 assert.equal(await p.locator('img').count(),8)
 await p.fill('input','3b107')
 await p.press('input','Enter')
 assert.match(await p.innerText('#note'),/3B107/)
 await p.screenshot({path:'preview-pages/map076.jpg',quality:94})
 await p.setViewportSize({width:390,height:770})
 await p.fill('input','1a101');await p.press('input','Enter')
 assert.match(await p.innerText('#note'),/1A101/)
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 assert.equal(problems.length,0)
 console.log('21 plans, 767 door markers, 8 views, desktop and mobile search OK')
}finally{await b.close()}
