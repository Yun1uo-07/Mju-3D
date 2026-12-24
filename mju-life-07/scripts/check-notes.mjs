import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'msedge'})
try{
 const p=await b.newPage({offline:true,viewport:{width:393,height:852}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(pathToFileURL('现场取景册.html').href)
 assert.equal(await p.locator('#sel option').count(),112)
 await p.locator('input[type=checkbox]').first().check()
 await p.reload();assert.equal(await p.locator('#count').textContent(),'1 / 9')
 assert.equal(await p.evaluate(()=>Array.from(document.images).filter(i=>i.naturalWidth).length),9)
 await p.screenshot({path:'check/field.jpg'})
 await p.locator('#search').fill('新图书馆');await p.locator('#sel').selectOption('04063')
 console.log(await p.locator('#focus').textContent())
 await p.setViewportSize({width:1100,height:885})
 await p.goto(pathToFileURL('同机位对照.html').href)
 assert.equal(await p.locator('#menu button').count(),10)
 await p.getByText('新馆前广场').click()
 await p.locator('#control').press('ArrowRight')
 await p.evaluate(()=>Promise.all(Array.from(document.images).map(x=>x.decode())))
 await p.screenshot({path:'check/compare.jpg'})
 console.log(await p.locator('#metrics').textContent())
 assert.deepEqual(errors,[])
}finally{await b.close()}
