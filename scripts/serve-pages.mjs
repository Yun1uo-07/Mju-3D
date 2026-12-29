import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {once} from 'node:events'

// Use the same subdirectory as GitHub Pages. No LAN endpoints or directory listing.
export async function preview(port=0){
  const base='/Mju-3D/'
  const server=createServer((req,res)=>{
    const path=req.url.split('?')[0]
    const file=path.slice(base.length)||'index.html'
    if(req.method!=='GET'||!path.startsWith(base)||
       !(file==='index.html'||/^[a-f0-9]{24}\.bin$/.test(file))){
      res.writeHead(404).end()
      return
    }
    try{
      const body=readFileSync('pages/'+file)
      res.writeHead(200,{
        'Content-Type':file==='index.html'?'text/html; charset=utf-8':'application/octet-stream',
        'Content-Length':body.length
      }).end(body)
    }catch{
      res.writeHead(404).end()
    }
  })
  server.listen(port,'127.0.0.1')
  await once(server,'listening')
  return {server,url:'http://127.0.0.1:'+server.address().port+base}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  readFileSync('pages/index.html')
  const {url}=await preview(Number(process.env.PORT||8765))
  console.log('闽大同游 · 单机预览',url)
}
