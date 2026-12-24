// A broad key and separate bounce lights soften changes of curvature at the belly.
// Used in the small model viewers only. Campus lighting follows the time of day.
import * as T from 'three'
export function studio(scene){
  const lights=[
    [0xfff3e3,1.12,-3,4,-4],[0xfffaff,.72,3,3,-3],
    [0xfff4db,.53,-5,2,1],[0xfffcff,.61,4,2,2],
    [0xfffdf1,.83,2,4,5],[0xfff7fa,.47,-4,4,4],
    [0xffeddb,.34,0,.1,-5],[0xfffaf2,.61,0,5,0],
  ]
  for(const [color,power,x,y,z] of lights){
    const l=new T.DirectionalLight(color,power)
    l.position.set(x,y,z);scene.add(l)
  }
  scene.add(new T.HemisphereLight(0xfffcff,0xffeacc,1.94))
}
