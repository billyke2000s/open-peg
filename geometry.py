from pak import read,Path,struct
from motion import motion
from PIL import Image
import re,io,json,sys
def emit(game):
 d=read(game);output={}
 def sprite(name):
  k='images/levels/'+name
  im=Image.open(io.BytesIO(d[k+'.gif'])).convert('RGBA')
  im.putalpha(Image.open(io.BytesIO(d.get(k+'_.gif',d.get(k+'_.jpg')))).convert('L'))
  im.save(Path(game,name+'.png'))
 sprite('swirl')
 if game=='Deluxe':sprite('blindfoldexit')
 for name,b in d.items():
  if not name.startswith('levels/') or not name.endswith('.dat'):continue
  n=Path(name).stem
  a=re.split(rb'\x01\0\0\0([\x01-\x09])\0\0\0',b[9:])
  records=list(zip(a[1::2],a[2::2]))
  segments=[];gates=[];solids=[]
  for idx,(typ,v) in enumerate(records):
   if typ[0]==2 and len(v)==21:
    x,y,u,w=struct.unpack_from('<ffff',v,5)
    if all(-150<q<800 for q in (x,y,u,w)) and abs(x-u)+abs(y-w)>5:segments.append([[x,y],[u,w]])
   if typ[0]==3 and v[:2]==b'\xa0\x01' and len(v)>=62:
    i=len(v)-44
    if struct.unpack_from('<I',v,i)[0]==5:
     x,y=struct.unpack_from('<ff',v,i-8)
     pts=[[x+u,y+w] for u,w in struct.iter_unpack('<ff',v[i+4:])]
     if all(-150<X<800 and -150<Y<720 for X,Y in pts):solids.append(pts)
   if typ[0]!=8 or len(v)<21 or v[8]!=53:continue
   if len(v)==21:
    shape=records[idx+1][1]
    offset=10 if shape[4]==49 else 6
    x,y=struct.unpack_from('<ff',shape,offset)
    dest=[x,y]
    pos=struct.unpack_from('<ff',shape,offset+52)
   else:
    pos=struct.unpack_from('<ff',v,25)
    if n=='blindfold':dest=motion(next(r for _,r in records if b'blindfoldexit' in r))
    else:dest=gates[0]['exit']
   assert all(0<q<650 for q in pos) and all(0<q<650 for q in dest[:2])
   gates.append(dict(entry=pos,exit=dest,radius=struct.unpack_from('<I',v,9)[0]/2))
  if gates:print(n,gates)
  if gates or segments or solids:output[n]=dict(gates=gates,lines=segments,polys=solids)
 print(game,sum(len(s['lines']) for s in output.values()),sum(len(s['polys']) for s in output.values()))
 Path(game,'geometry.js').write_text('window.geometry='+json.dumps(output,allow_nan=False))
for game in sys.argv[1:] or ['Deluxe','Extreme']:emit(game)

