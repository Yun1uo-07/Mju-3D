from PIL import Image, ImageDraw
import json
m=json.load(open('output/campus_meta.json',encoding='utf8'))
p=m['plan']
def chart(x0,z0,w,h,S,name):
 im=Image.new('RGB',(int(w*S),int(h*S)),'#edf1d4');d=ImageDraw.Draw(im)
 def xy(x,z):return ((x-x0)*S,(z-z0)*S)
 for k,c in [('water','#80c9e8'),('buildings','#77665d'),('paths','#ba9978'),('roads','#444444'),('promenade','#d59a14'),('boardwalk','#ef1732')]:
  for line in ([p[k]] if k in ('boardwalk','promenade') else p[k]) if k in p else []:
   pts=[xy(*a) for a in line]
   if k in ('water','buildings'):d.polygon(pts,fill=c)
   else:d.line(pts,fill=c,width={'paths':2,'roads':5}.get(k,4))
 for b in m['buildings']:
  x,_,z=b['center'];d.text(xy(x,z),b['mapid'][2:],fill='white',anchor='mm')
 for x in range(x0,x0+w,50):
  for z in range(z0,z0+h,50):
   u,v=xy(x,z);d.ellipse((u-1,v-1,u+1,v+1),'black')
   if z==z0 or z==350:d.text((u,v+4),str(x),fill='#122444',anchor='mt')
   if x==x0 or x==250:d.text((u+2,v),str(z),fill='black')
 im.save('refs/'+name+'.png')
chart(-250,0,800,600,1.28,'river')
chart(-400,-950,950,1050,1,'areas')
