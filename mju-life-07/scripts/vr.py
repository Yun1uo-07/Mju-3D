from PIL import Image,ImageDraw
import sys
w=int(sys.argv[1]);items=sys.argv[2:];h=w+15;cols=min(len(items),max(2,1200//w))
m=Image.new('RGB',(cols*w,h*((len(items)+cols-1)//cols)))
for i,it in enumerate(items):
 id,face=it.split('_');u=(i%cols)*w;v=(i//cols)*h
 ImageDraw.Draw(m).text((u,v),it,fill='white')
 small=id=="78073052"
 off=[0,w//2,w] if small else [0,round(w*4/9),round(w*8/9),w]
 for a in range(len(off)-1):
  for b in range(len(off)-1):
   t=Image.open(f'E:/Mju/ue-campus-pipeline/_build/vr/{id}/{face}_0{a+1}_0{b+1}.jpg') if small else Image.open(f'E:/Mju/ue-campus-pipeline/_build/vr/{id}/{face}_{a+1}_{b+1}.jpg')
   m.paste(t.resize((off[b+1]-off[b],off[a+1]-off[a])),(u+off[b],v+15+off[a]))
m.save('refs/pano.jpg',quality=94)
