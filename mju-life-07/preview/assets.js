// The same viewer runs in development, from a single file, or on a static host.
const manifest = document.getElementById('campus-files');
const files = manifest ? JSON.parse(manifest.textContent) : null;
export const standalone = !!files || !!document.querySelector('#embedded');
function decompress(stream) {
  return new Response(stream.pipeThrough(new DecompressionStream('gzip')));
}
export async function readAsset(name, json=false) {
  let response;
  if (files) {
    if (!files[name]) throw Error('缺少资源 '+name);
    const result=await fetch(files[name]);
    if (!result.ok) throw Error(name+' 下载失败，请刷新重试');
    response=decompress(result.body);
  } else if (standalone) {
    const node=document.getElementById('asset-'+name);
    if (!node) throw Error('缺少模型文件 '+name);
    const raw=atob(node.textContent),bytes=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
    node.remove();
    response=decompress(new Blob([bytes]).stream());
  } else {
    response=await fetch('../output/'+name);
    if(!response.ok) throw Error(name+' 加载失败，请先生成校园数据');
  }
  return json?response.json():response.arrayBuffer();
}
