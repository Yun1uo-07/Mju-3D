// Exercise the packaged viewer, with no HTTP server or network connection.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const c=await b.newContext({viewport:{width:390,height:844},offline:true,reducedMotion:'reduce'});
  const r=await c.newPage(),errors=[];
  c.on('page',p=>p.on('pageerror',e=>errors.push(String(e))));
  await r.goto(pathToFileURL('dist/校园校核表.html').href);
  assert.equal(await r.evaluate(()=>document.documentElement.scrollWidth),390);
  const ids=JSON.parse(readFileSync('dist/全景照片/全景目录.json')).entries.map(e=>e.id);
  const pairs=r.locator('section').nth(4);
  const targets=await pairs.locator('a[href^="校园全景图库"]').evaluateAll(items=>items.map(a=>a.hash.slice(1)));
  assert.equal(targets.length,8);
  assert.ok(targets.every(id=>ids.includes(id)));
  await r.setViewportSize({width:1220,height:950});
  const popup=async selector=>{
    const [p]=await Promise.all([r.waitForEvent('popup'),r.locator(selector).first().click()]);
    await p.waitForLoadState('domcontentloaded',{timeout:60000});
    return p;
  };
  const g=await popup('a[href$="#1780386153"]');
  await g.waitForFunction(()=>document.querySelector('b')?.textContent==='综合体育馆');
  await g.close();
  const p=await popup('a[href$="#chime"]');
  await p.waitForSelector('#loading[hidden]',{state:'attached',timeout:60000});
  await p.setViewportSize({width:1550,height:955});
  assert.equal(await p.locator('nav .active').getAttribute('data-jump'),'chime');
  const save=async name=>{
    await p.waitForSelector('body:not(.flying)',{state:'attached'});
    await p.keyboard.press('h');
    await p.waitForTimeout(650);
    await p.screenshot({path:'dist/'+name+'.jpg',quality:94});
    await p.keyboard.press('h');
  };
  await save('晨磬广场');
  for(const [key,name] of [
    ['04043','综合体育馆'],['04051','新华都商学院'],['04011','融侨文体中心'],['libraryCourt','图书馆前庭'],
    ['residence','学生公寓四区'],['field','致强田径场'],['04063','新图书馆'],['boxue','博学广场'],
    ['gallery','教学楼风雨连廊'],['04013','闽院酒店'],['04001','教学楼1号'],['04002','教学楼2号'],
    ['04003','教学楼3号'],['gate','南门'],['furong','芙蓉广场'],['tablet','临水立碑'],['river','青芝河'],
    ['overview','校园全景']
  ]){
    await p.locator('nav [data-jump="'+key+'"]').click();
    await save(name);
  }
  for(const [q,name] of [['南门侧','南门桥群'],['芙蓉广场侧','广场侧桥群'],['钟楼','钟楼'],['中央花园','中央花园步桥'],
    ['行政楼西南','行政楼西南桥'],['二三号楼','二三号楼风雨连廊'],['1B 旁','1B旁柏油路'],['图书馆外侧','图书馆外侧柏油路'],
    ['图书馆一层大厅','图书馆一层大厅'],['04068','实验实训大楼']]){
      await p.fill('#search-input',q);
      await p.locator('.res-title').first().click();
      await save(name);
  }
  assert.deepEqual(errors,[]);
  console.log('Checked offline report pairs and captured 29 views from dist');
}finally{await b.close()}
