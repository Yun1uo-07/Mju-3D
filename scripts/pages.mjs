// Publish only the static solo client and the current content-addressed blobs.
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,readdirSync,unlinkSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const client=readFileSync('dist/web/index.html','utf8')
const files=JSON.parse(readFileSync('dist/manifest.json','utf8'))
const embedded=client.match(/id="campus-files">([^<]+)<\/script>/)
assert.deepEqual(JSON.parse(embedded[1]),files,'Rebuild the web client first')
const names=new Set(Object.values(files))
const hashName=/^[0-9a-f]{24}\.bin$/
mkdirSync('pages',{recursive:true})
for(const name of names){
  assert.match(name,hashName)
  const bytes=readFileSync('dist/web/'+name)
  assert.equal(createHash('sha256').update(bytes).digest('hex').slice(0,24)+'.bin',name)
  writeFileSync('pages/'+name,bytes)
}
const solo=client.replace('<head>','<head>\n  <meta name="mju-solo" content="true">')
  .replace('<title>闽大同游','<title>闽大同游 · 单机版')
assert.ok(solo.includes('name="mju-solo"'))
writeFileSync('pages/index.html',solo)
writeFileSync('pages/.nojekyll','')
for(const name of readdirSync('pages')){
  if(hashName.test(name)&&!names.has(name))unlinkSync('pages/'+name)
}
assert.deepEqual(readdirSync('pages').sort(),['.nojekyll','index.html',...names].sort(),
  'Unexpected files in pages/. Move them out before publishing.')
console.log('Pages solo build:',names.size,'assets. Run npm start to preview.')
