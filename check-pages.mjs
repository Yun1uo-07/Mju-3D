import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';

// Serve the built site under a project prefix, matching GitHub Pages paths.
const server=createServer((req,res)=>{
  const file=req.url==='/Mju-3D/'?'index.html':req.url.match(/^\/Mju-3D\/([a-f0-9]{16}\.bin)$/)?.[1];
  if (!file) return res.writeHead(404).end();
  res.setHeader('Content-Type',file==='index.html'?'text/html; charset=utf-8':'application/octet-stream');
  res.end(readFileSync('pages/'+file));
});
if(!process.argv[2])await new Promise(done=>server.listen(0,'127.0.0.1',done));
const url=process.argv[2]||'http://127.0.0.1:'+server.address().port+'/Mju-3D/';
let browser;
try{
  browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',args:['--enable-gpu','--ignore-gpu-blocklist']});
  const p=await browser.newPage({viewport:{width:1360,height:850}});
  const errors=[],seen=new Set();
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('response',r=>{
    if(!r.ok())errors.push(r.status()+' '+r.url());
    if(r.url().endsWith('.bin'))seen.add(r.url());
  });
  await p.goto(url+'#gate',{waitUntil:'domcontentloaded',timeout:90000});
  await p.waitForFunction(()=>document.querySelector('#loading')?.hidden||document.querySelector('#loading-text')?.textContent.includes('失败'),null,{timeout:150000});
  assert.deepEqual(errors,[]);
  assert.ok(await p.locator('#loading').isHidden(),await p.locator('#loading-text').textContent());
  const files=JSON.parse(await p.locator('#campus-files').textContent());
  assert.equal(seen.size,new Set(Object.values(files)).size);
  assert.equal(await p.locator('nav .active').getAttribute('data-jump'),'gate');
  await p.click('#btn-walk');
  assert.ok(await p.locator('body.walking.third').count());
  await p.keyboard.press('v');
  assert.equal(await p.locator('body.walking.third').count(),0);
  await p.keyboard.press('Escape');
  assert.deepEqual(errors,[]);
  console.log('Verified',url,seen.size,'assets, gate and both walking modes.');
}finally{
  await browser?.close();
  server.close();
}
