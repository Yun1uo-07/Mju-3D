import {readFileSync} from "node:fs"
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Raycaster,Vector3} from 'three'
const roots=await Promise.all(['campus_exterior','residence'].map(async name=>{
 const buf=readFileSync('output/'+name+'.glb')
 const {scene}=await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength),'')
 scene.updateMatrixWorld(true);return scene
}))
const ray=new Raycaster(),down=new Vector3(0,-1,0),p=new Vector3()
const collection=roots.flatMap(scene=>scene.children.filter(o=>o.name.includes('04056')||o.name==='Campus_Buildings_Exterior'))
let last=''
for(let j=-120;j<94;j++){
 p.set(-264.33,2.05,-804.94-j*.1)
 ray.set(p,down)
 const hit=ray.intersectObjects(collection,true)[0]
 const note=hit?hit.object.material.name+' '+hit.point.y.toFixed(3):'ground'
 if(last!==note){console.log(j*.1,note);last=note}
}
