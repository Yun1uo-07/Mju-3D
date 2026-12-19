import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdirSync, readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const launch=()=>chromium.launch({
  channel:process.env.BROWSER_CHANNEL||'msedge',headless:true,
  args:['--enable-gpu','--ignore-gpu-blocklist']
});
const url=process.argv[2]||pathToFileURL('dist/漫游闽大.html').href;
const offline=url.startsWith('file:');
const errors=[];
const meta=JSON.parse(readFileSync('output/campus_meta.json'));
mkdirSync('_build/checks',{recursive:true});

async function check(mobile) {
  const browser=await launch();
  const size=mobile?{width:390,height:844}:{width:1440,height:900};
  const page=await browser.newPage({viewport:size,hasTouch:mobile,deviceScaleFactor:mobile?2:1,offline});
  page.setDefaultTimeout(9000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))});
  page.on('request',r=>{if(offline && r.url().startsWith('http')) errors.push('External request '+r.url())});
  const shot=async name=>{
    await page.waitForSelector('body:not(.flying)',{state:'attached'});
    await page.waitForTimeout(850);
    await page.screenshot({path:'_build/checks/'+(mobile?'mobile-':'')+name+'.jpg',quality:93,scale:'css'});
  };
  const click=sel=>page.locator(sel).first().click();
  const press=key=>page.keyboard.press(key);
  try{
    await page.goto(url,{timeout:45000,waitUntil:'domcontentloaded'});
    await page.waitForSelector('#loading[hidden]',{state:'attached',timeout:35000});
    await shot('overview');
    assert.ok(await page.locator('.pin:visible').count()>0);
    const pixels=await page.locator('main canvas').evaluate(c=>c.width*c.height);
    assert.ok(pixels>0 && pixels<=2100000);
    console.log(mobile?'Touch':'Desktop',pixels,'px, loaded',await page.title());
    await click('#fit');
    await shot('campus');
    for(const key of ['gate','furong','tablet']){
      await click('nav [data-jump="'+key+'"]');
      await shot(key);
      await click('#btn-walk');
      assert.equal(await page.locator('body.walking.third').count(),1);
      await shot(key+'-student');
      if(mobile)await page.tap('#view-mode');else await press('v');
      assert.equal(await page.locator('body.walking.third').count(),0);
      assert.ok(await page.locator('#crosshair').isVisible());
      await click('#view-mode');
      assert.equal(await page.locator('body.walking.third').count(),1);
      if(key==='gate'){
        await click('#guide');await shot('promenade');
        assert.ok(await page.locator('#guide.active').count());
        await click('#guide');assert.equal(await page.locator('#guide.active').count(),0);
        await click('#guide');await page.keyboard.down('d');await page.waitForTimeout(380);
        await page.keyboard.up('d');assert.ok(await page.locator('#guide').isHidden());
      }
      if(key==='furong' && !mobile){
        await click('#run-mode');
        assert.equal(await page.locator('#run-mode').getAttribute('aria-pressed'),'true');
        await page.keyboard.down('w');await page.waitForTimeout(2700);await page.keyboard.up('w');
        await shot('stairs');
      }
      await click('#btn-walk');
      assert.equal(await page.locator('body.walking').count(),0);
    }
    for(const key of ['boxue','gallery','04013',...(mobile?['chime']:['chime','04043','04051','04011','residence','libraryCourt'])]){
      await click('nav [data-jump="'+key+'"]');
      await shot(key);
      await click('#btn-walk');
      assert.equal(await page.locator('body.walking.third').count(),1);
      await click('#btn-walk');
    }
    if(!mobile)for(const [query,expected] of [['1B 旁','1B 旁柏油路'],['图书馆外侧','图书馆外侧柏油路'],
                                        ['二三号楼','二三号楼风雨连廊'],['一层大厅','图书馆一层大厅']]){
      await page.fill('#search-input',query);
      const result=page.locator('.res-title').filter({hasText:expected});
      assert.equal(await result.count(),1);
      await result.click();await shot(query);
    }
    await page.fill('#search-input','石碑');
    assert.match(await page.locator('#search-results').innerText(),/办学理念石/);
    await page.selectOption('#nav-start','south_gate');
    await page.locator('.res-item').filter({hasText:'临水立碑'}).locator('.nav-go').click();
    assert.match(await page.locator('#nav-summary').innerText(),/临水立碑.*米/);
    await shot('south-route');
    await click('#btn-nav-clear');
    await page.fill('#search-input','桥');
    for(const name of ['南门侧','芙蓉广场侧','行政楼西南','中央花园']){
      assert.ok((await page.locator('#search-results').innerText()).includes(name));
    }
    await page.locator('.res-title').filter({hasText:'芙蓉广场侧'}).click();
    await shot('plaza-bridge');
    await click('nav [data-jump="bridges"]');
    await shot('bridges');
    await click('#btn-walk');
    await shot('bridge-walk');
    await click('#btn-walk');
    for(const id of ['04001','04002']){
      await click('nav [data-jump="'+id+'"]');
      await shot(id);
      await click('#layers');
      assert.equal(await page.inputValue('#floor-building'),id);
      await click('[data-floor="3"]');
      await shot(id+'-floor');
      if(mobile)await click('#layers');
      assert.match(await page.locator('#floor-note').innerText(),/轮廓约/);
      if(id==='04001'){
        await click('#tower-focus');await shot('clock');
      }else {
        await page.selectOption('#floor-building','04063');
        assert.ok(await page.locator('[data-floor="6"]').isHidden());
        await press('Escape');
      }
      const room=id.at(-1)+'A101';
      await page.fill('#search-input',room);
      await page.locator('.res-title').first().click();
      assert.equal(await page.inputValue('#floor-building'),id);
      assert.equal(await page.locator('#floor-bar button.active').getAttribute('data-floor'),'1');
    }
    if(!mobile) {
      for(const [name,photo] of [['实验实训大楼','training'],['行政楼西南','admin'],['中央花园','garden']]){
        await page.fill('#search-input',name);
        await page.locator('.res-title').first().click();
        await shot(photo);
      }
      for(const key of ['04063','river','04061','field','04003']) {
        await click('nav [data-jump="'+key+'"]');
        await shot(key);
      }
      for (const time of ['sunset','night','day']) {
        await click('[data-time="'+time+'"]');
        if(time!=='day')await shot(time);
      }
      await click('#layers');
      await click('[data-floor="2"]');
      await shot('floor');
      await click('#chk-shadow');
      await click('#chk-shadow');
      await click('#chk-bloom');
      await click('#chk-labels');
      await click('#chk-labels');
      if(!offline){
        await click('[data-base="hybrid"]');
        await page.waitForFunction(()=>document.querySelector('#sat-status').textContent.includes('已加载'),null,{timeout:15000});
        await click('[data-base="vector"]');
      }
      await press('Escape');
      await click('#home');
    }
    await page.fill('#search-input','3A101');
    assert.match(await page.locator('#search-results').innerText(),/3A101/);
    await click('.res-title');
    await shot('room');
    assert.equal(await page.locator('#floor-bar button.active').getAttribute('data-floor'),'1');
    await click('#route-toggle');
    await click('#btn-demo-nav');
    await shot('route');
    const route=await page.locator('#nav-summary').textContent();
    console.log(route);
    assert.match(route,/3A101.*\d+ 米/);
    await click('#btn-nav-cruise');
    await page.waitForTimeout(700);
    await press('Escape');
    await click('#btn-nav-clear');
    await click('nav [data-jump="04063"]');await page.waitForTimeout(1400);
    await click('#btn-walk');
    assert.ok(await page.locator('body.walking').count());
    await shot('door');
    if(mobile) {
      await page.locator('[data-code=KeyW]').tap();
    } else {
      await page.keyboard.down('Shift');
      await page.keyboard.down('w');await page.waitForTimeout(4000);await page.keyboard.up('w');
      await page.keyboard.up('Shift');
      await shot('inside');
    }
    await press('Escape');
    assert.equal(await page.locator('body.walking').count(),0);
    await press('h');
    assert.ok(await page.locator('nav').isHidden());
    await press('h');
    const download=page.waitForEvent('download');
    await click('#shot');
    assert.ok((await download).suggestedFilename().endsWith('.png'));
  } catch(e) {
    console.log(errors);
    await page.screenshot({path:'_build/checks/error.png'});
    throw e;
  } finally {await browser.close()}
}
{
  assert.equal(meta.buildings.length,112);
  assert.equal(meta.crossings.length,12);
  assert.equal(meta.landscape_stats.bridges,8);
  assert.equal(meta.buildings.find(b=>b.mapid==='04068').floors,8);
  for(const id of ['04001','04002','04003']){
    const b=meta.indoor_buildings[id];
    assert.ok(b.alignment.aligned_iou>.93);
    assert.deepEqual(b.levels.slice(0,6),[1,2,3,4,5,6]);
    assert.ok(b.footprint_m2[1]>b.footprint_m2[6]);
    assert.ok(b.court_cutout_m2>400);
  }
  assert.deepEqual(meta.indoor_buildings['04001'].tower_levels,[7,8,9]);
  assert.ok(!meta.indoor_rooms.some(r=>r.mapid==='04001'&&r.level>6));
  assert.equal(meta.planting.length,meta.landscape_stats.total_trees);
  for(const b of Object.values(meta.indoor_buildings))assert.ok(b.entrances.length);
  if (!process.env.MOBILE_ONLY) await check(false);
  await check(true);
  assert.deepEqual(errors,[]);
  console.log('All checks passed');
}
