from motion import motion,polygon
from pak import *
from PIL import Image
import io,json,re,math
def build(game):
 d=read(game);out=Path(game);out.mkdir(exist_ok=True)
 def img(k):return Image.open(io.BytesIO(d[k]))
 for name,k in [('logo','loading/peggleloader.jp2'),('menu','mainmenu/background.jp2'),('pegs','game/ballpeg.jpg'),('brick','game/brick.png'),('ball','game/ball.gif'),('hero','mainmenu/bjorn.jp2')]:
  k='images/'+k
  if k not in d:continue
  im=img(k).convert('RGBA');mask=k[:-4]+'_.gif'
  if mask in d:im.putalpha(img(mask).convert('L'))
  im.save(out/(name+'.png'))
 for s in ['cannonshot','peghit','powerup','freeball2','extremefever2','miss','button','applause']:
  k='sounds/'+s+'.ogg'
  if k in d:(out/(s+'.ogg')).write_bytes(d[k])
 boards={};walls={}
 for k,b in sorted(d.items(),key=lambda a:('level' not in a[0][7:],a[0])):
  if not k.startswith('levels/') or not k.endswith('.dat') or '_base' in k:continue
  n=Path(k).stem;bg=k[:-3]+'jp2'
  if bg not in d:bg=k[:-3]+'jpg'
  if game=='Nights' and n=='tilt':bg='levels/hu4.jp2' if 'levels/hu4.jp2' in d else 'levels/hu4.jpg'
  if bg not in d:continue
  parts=re.split(rb'\x01\0\0\0([\x01-\x09])\0\0\0',b[9:]);pts=[];walls[n]=[]
  for typ,v in zip(parts[1::2],parts[2::2]):
   if typ[0]==3 and polygon(v):walls[n].append(polygon(v))
   if typ not in (b'\5',b'\6') or len(v)<15 or not v[0]&4:continue
   brick=typ==b'\6'
   if brick: offsets=[m.end() for m in re.finditer(rb'\x10(?:\x08)?',v)]
   else: offsets=[len(v)-12]+[m.end() for m in re.finditer(rb'\x13',v)]
   if v[0]&8:offsets=[m.start()-8 for m in re.finditer(rb"[\x11\x93\x90\x91\x92]",v) if m.start()>14]+offsets+[i for i in range(len(v)-8,6,-1) if v[i+3] in (66,67,68) and v[i+7] in (66,67,68)]
   mov=motion(v)
   if mov:offsets.append(-1)
   for i in offsets:
    if i+8>len(v):continue
    x,y=mov[1:3] if i==-1 else struct.unpack_from('<ff',v,i)
    if not (6<x<641 and 37<y<535):continue
    a=struct.unpack_from('<f',v,4)[0] if brick and v[1]&8 else 0
    if not abs(a)<100:a=0
    if mov or all(math.hypot(x-X,y-Y)>15 for X,Y,*_ in pts):pts.append([round(x,2),round(y,2),round(a,3) if brick else None,mov])
    break
  if len(pts)<28:print('skip',n,len(pts));continue
  boards[n]=pts;img(bg).convert('RGB').save(out/(n+'.jpg'),quality=93)
 (out/'boards.js').write_text('window.boards='+json.dumps(boards)+';window.walls='+json.dumps(walls))
 print(game,len(boards),[(k,len(v)) for k,v in list(boards.items())[:5]])
for g in sys.argv[1:]:build(g)

