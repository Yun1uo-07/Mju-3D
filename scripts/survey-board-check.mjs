import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'

const plan=JSON.parse(readFileSync('survey/plans.json','utf8'))
const browser=await chromium.launch({channel:'msedge'})
const out={floors:[],errors:[]}
try{
 const page=await browser.newPage({viewport:{width:1376,height:824},offline:true})
 page.setDefaultTimeout(4000)
 page.on('request',r=>{if(/^https?:/.test(r.url()))out.errors.push(r.url())})
 page.on('pageerror',e=>out.errors.push(e.message))
 await page.goto(pathToFileURL('dist/教学楼校对.html').href)
 for(let i=0;i<3;i++){
   await page.locator('#pb-block button').nth(i).click()
   for(const lv of plan.buildings['0400'+(i+1)].levels){
     await page.selectOption('#pb-floor',String(lv.level))
     const n=await page.locator('#pb-plan text').count()
     assert.equal(n,lv.rooms.length)
     assert.equal(await page.locator('#pb-plan [data-closed]').count(),lv.closed.length)
     assert.equal(await page.locator('#pb-plan [data-entrance]').count(),lv.level===1?plan.buildings['0400'+(i+1)].entries.length:0)
     out.floors.push(n)
   }
 }
 const search=async key=>{await page.fill('#pb-search',key);await page.click('#pb-form button')}
 // West/east and near/far order differ across the surveyed pairs. Use
 // the original area labels, independently of the layout generator.
 for(const [no,use] of Object.entries({
   '1W104':'男厕','1W105':'女厕','1W106':'杂物间','1K101':'开水间',
   '1W103':'洗手区','1W101':'男厕','1W102':'女厕',
   '1W107':'洗手区','1W108':'女厕','1W109':'男厕',
   '2W103':'洗手区','2W102':'男厕','2W101':'女厕',
   '2W109':'洗手区','2W107':'女厕','2W108':'男厕',
   '3W105':'洗手区','3W104':'男厕','3W103':'女厕',
   '3W101':'男厕','3W102':'女厕'
 })){
   await search(no)
   assert.ok((await page.innerText('#pb-title')).includes(no+' · '+use),no)
   const label=page.locator('#pb-plan text').filter({hasText:no})
   assert.equal(await label.locator('tspan').first().textContent(),use)
   if(no==='1W104')await page.screenshot({path:'check/survey-washrooms.jpg',quality:94})
 }
 await search('1D102')
 assert.match(await page.innerText('#pb-title'),/配电间.*门已关闭/)
 await search('1A501')
 assert.equal(await page.locator('#pb-plan [data-closed="1A501"]').count(),1)
 const titles=[]
 for(let i=0;i<2;i++){
   await page.locator('#pb-jump button').nth(i).click()
   titles.push(await page.innerText('#pb-title'))
 }
 assert.equal(titles.filter(s=>s.includes('门已关闭')).length,1)
 await search('3A104')
 assert(await page.locator('#pb-jump button').count()>1)
 await page.locator('#pb-jump button').last().click()
 assert(await page.locator('#pb-jump button').count()>1)
 for(const no of ['1B108','1B109','1B208','1B209','1B308','1B309','2A109','2D105','2A209','2B207','2A308','2B307']){
   await search(no)
   assert.ok((await page.innerText('#pb-title')).includes(no))
   assert.equal(await page.innerText('#pb-status'),'')
 }
 await page.locator('#pb-sites button').filter({hasText:'三教中廊'}).click()
 assert.equal(await page.locator('#pb-status').innerText(),'')
 assert.equal(await page.inputValue('#pb-search'),'')
 await page.screenshot({path:'check/survey-corridor.jpg',quality:93})
 await page.click('#pb-plan',{position:{x:377,y:326}})
 await page.click('#pb-plan',{position:{x:377,y:375}})
 await page.selectOption('#pb-kind','架空连廊')
 await page.fill('#pb-msg','校对测试 <em>文本</em>')
 await page.setInputFiles('#pb-file','check/survey-corridor.jpg')
 await page.waitForFunction(()=>document.querySelector('#pb-media img')?.naturalWidth>0)
 await page.click('#pb-keep')
 const [d]=await Promise.all([page.waitForEvent('download'),page.click('#pb-out')])
 const path=await d.path(),data=JSON.parse(readFileSync(path,'utf8'))
 assert.equal(data.items[0].file,'survey-corridor.jpg')
 assert.equal(data.items[0].path.length,2)
 assert.equal(data.items[0].scope,'all')
 await page.selectOption('#pb-floor','4')
 assert.equal(await page.locator('#pb-plan [data-cross-floor] polyline').count(),1)
 await page.uncheck('#pb-shared')
 assert.equal(await page.locator('#pb-plan [data-cross-floor]').count(),0)
 await page.check('#pb-shared')
 assert(readFileSync(path).length<1024)
 await page.click('#pb-count');await page.locator('#pb-list button').first().click()
 assert.equal(await page.locator('#pb-tip em').count(),0)
 await page.click('#pb-list button:last-child')
 await page.click('#pb-list button:last-child')
 assert.equal(await page.locator('#pb-list button').count(),0)
 for(const change of [o=>o.items[0].scope='unknown',o=>o.meta='other',o=>o.items[0].path=[[-300,77]],o=>o.items[0].floor=0]){
   const bad=structuredClone(data);change(bad)
   await page.setInputFiles('#pb-import',{name:'bad.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bad))})
   await page.waitForFunction(()=>document.querySelector('#pb-status').textContent.startsWith('无法导入'))
   assert.equal(await page.locator('#pb-list button').count(),0)
 }
 if(process.env.MJU_SURVEY_NOTES){
  await page.setInputFiles('#pb-import',process.env.MJU_SURVEY_NOTES)
  await page.waitForFunction(()=>document.querySelector('#pb-status').innerText.includes('导入 110'))
  await search('3W205')
  assert.equal(await page.innerText('#pb-tip'),'开放洗手区')
  await search('3B308-1A')
  assert.equal(await page.innerText('#pb-tip'),'共用办公室入口')
  await page.goto(pathToFileURL('survey/教学楼继续标注-0.17.html').href)
  await page.waitForFunction(()=>document.getElementById('pb-count').innerText.includes('110'))
  await page.locator('#pb-block button').nth(1).click()
  await page.selectOption('#pb-floor','5')
  assert(await page.locator('[data-cross-floor] text').filter({hasText:/^57$/}).count())
  await page.selectOption('#pb-floor','1')
  assert.equal(await page.locator('[data-cross-floor] text').filter({hasText:/^57$/}).count(),0)
  await page.selectOption('#pb-floor','2')
  await page.screenshot({path:'check/17-review.jpg',quality:92})
  await page.setViewportSize({width:390,height:844})
  await page.selectOption('#pb-scope','one')
  await page.click('#pb-plan',{position:{x:122,y:94}})
  await page.click('#pb-keep')
  assert.equal(await page.inputValue('#pb-scope'),'all')
  await page.selectOption('#pb-floor','3')
  assert.equal(await page.locator('[data-cross-floor] text').filter({hasText:/^111$/}).count(),0)
  await page.reload()
  assert.match(await page.innerText('#pb-count'),/111/)
 }
 assert.deepEqual(out.errors,[])
 out.passed=true
 console.log('PASS',out.floors.length,'floors',out.floors.reduce((a,b)=>a+b),'outlines, media names, duplicate numbers, invalid marks')
}finally{
 await browser.close()
 writeFileSync('check/survey-board.json',JSON.stringify(out,null,2))
}
