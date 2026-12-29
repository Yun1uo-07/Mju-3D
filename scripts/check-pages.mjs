import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {preview} from './serve-pages.mjs'

const local=process.argv[2]?null:await preview()
const root=new URL(local?.url||process.argv[2])
const expected=JSON.parse(readFileSync('dist/manifest.json','utf8'))
mkdirSync('check',{recursive:true})
let browser
try{
  browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',
    args:['--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
  for(const phone of [false,true]){
    const page=await browser.newPage({
      viewport:phone?{width:390,height:844}:{width:1440,height:810},
      isMobile:phone,hasTouch:phone
    })
    const label=phone?'touch':'desktop'
    const errors=[],loaded=new Set()
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',req=>{
      if(!/^https?:/.test(req.url()))return
      const url=new URL(req.url())
      if(!url.href.startsWith(root.href)||req.method()!=='GET'||/\/(invite|sync)$/.test(url.pathname))
        errors.push(req.method()+' '+url.href)
    })
    page.on('response',res=>{
      if(res.status()>=400)errors.push(res.status()+' '+res.url())
      if(res.url().endsWith('.bin'))loaded.add(res.url())
    })
    try{
      const url=new URL(root)
      url.searchParams.set('qa','1')
      if(phone)url.hash='walk1B'
      await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000})
      assert.equal(await page.locator('meta[name="mju-solo"]').count(),1,'Not the Pages solo build')
      assert.deepEqual(await page.locator('#campus-files').evaluate(el=>JSON.parse(el.textContent)),expected)
      await page.waitForFunction(()=>window.qa?.walker?.active&&document.querySelector('#loading').hidden,
        null,{timeout:180000})
      assert.ok(await page.evaluate(()=>!qa.life.game&&!qa.renderer.getContext().isContextLost()))
      assert.ok(loaded.size>10)
      await page.waitForTimeout(3000)
      const capture=name=>page.screenshot({path:'check/pages-'+label+'-'+name+'.jpg',quality:92})
      await capture('entry')
      if(phone){
        await page.waitForFunction(()=>qa.field.has('pic115_0'),null,{timeout:90000})
        assert.match(await page.locator('#guide').innerText(),/二教/)
        await page.tap('#guide')
        await page.waitForFunction(()=>document.querySelector('#guide').classList.contains('active'))
        await page.tap('#guide')
      }else{
        await page.keyboard.press('b')
        await page.waitForFunction(()=>qa.walker.skin==='egg')
        await page.keyboard.press('b')
        await page.keyboard.press('m')
        await page.waitForSelector('#wx-map')
        await capture('map')
        await page.click('#close-life')
      }
      await page.locator('#world-phone')[phone?'tap':'click']()
      await page.waitForSelector('#wx-characters')
      await capture('menu')
      await page.click('#wx-characters')
      await page.waitForSelector('#cc-cast-egg')
      await page.waitForTimeout(500)
      await capture('characters')
      await page.click('#close-life')
      if(!phone){
        await page.keyboard.press('Escape')
        await page.locator('#search-input').fill('3A101')
        const result=page.locator('.res-item').filter({hasText:'3A101'}).first()
        await result.waitFor()
        await capture('search')
        await result.locator('.nav-go').click()
        await page.waitForSelector('#nav-card')
        assert.match(await page.locator('#nav-summary').innerText(),/3A101/)
        await page.waitForTimeout(1200)
        await capture('route')
      }
      assert.deepEqual(errors,[])
      console.log('PASS',root.href,label,loaded.size,'resources, no room traffic')
    }catch(error){
      console.error(errors,await page.locator('#loading').textContent({timeout:2000}).catch(()=>''))
      await page.screenshot({path:'check/pages-'+label+'-error.jpg'}).catch(()=>{})
      throw error
    }finally{await page.close()}
  }
}finally{
  await browser?.close()
  local?.server.close()
}
