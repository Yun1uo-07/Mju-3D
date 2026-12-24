import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge',headless:true})
try {
 const page=await browser.newPage({offline:true,viewport:{width:390,height:844},hasTouch:true})
 const blocked=[]
 page.on('request',r=>{if(/^https?:/.test(r.url()))blocked.push(r.url())})
 await page.goto(pathToFileURL('dist/门厅补拍.html').href)
 assert.equal(await page.locator('option').count(),27)
 assert.ok(await page.evaluate(()=>document.body.scrollWidth===innerWidth))
 await page.screenshot({path:'preview-pages/phone.jpg',quality:96,fullPage:true})
 await page.tap('[data-side="-1"]')
 await page.locator('input').nth(1).check()
 await page.selectOption('#building','04015')
 await page.tap('[data-side="1"]')
 await page.reload()
 assert.equal(await page.locator('input').nth(1).isChecked(),true)
 const [dl]=await Promise.all([page.waitForEvent('download'),page.tap('#export')])
 const {entries}=JSON.parse(readFileSync(await dl.path(),'utf8'))
 assert.equal(entries['04056'].side,-1);assert.equal(entries['04015'].side,1)
 assert.deepEqual(entries['04056'].shots,[false,true,false]);assert.ok(!blocked.length)
 console.log('27 homes accessible. Left/right persisted. Download ok. No HTTP connections.')
}finally{await browser.close()}
