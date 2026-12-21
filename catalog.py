from pak import *
import re,json,csv,io,shutil,sys
from PIL import Image
games=sys.argv[1:] or ['Deluxe','Nights','Extreme']
for game in games:
 d=read(game);out=Path(game)
 def cfg(k):return re.sub(r'/\*.*?\*/|//[^\n]*','',d[k+'.cfg'].decode('cp1252'),flags=re.S)
 stages=[]
 for row in re.findall(r'^\s*Level:[ \t]*(.+)',cfg('levels/stages'),re.M):
  a=next(csv.reader([row.strip()],skipinitialspace=True));stages.append([a[0].lower(),a[1] if len(a)>1 else a[0]])
 masters=re.findall(r'Character\s+"?([^"\r\n]+)"?\s*\{\s*Powerup:\s*(\w+)\s*Desc:\s*"([^"]+)"',cfg('characters/characters'))
 tasks=[]
 for name,body in re.findall(r'Trophy\s+"([^"]+)"\s*\{([^}]+)',cfg('levels/trophy')):
  fields={k:v.strip().strip('"') for k,v in re.findall(r'^\s*(\w+):[ \t]*(.+)',body,re.M)}
  if 'Levels' in fields:tasks.append(dict(name=name,**fields))
 print(game,len(stages),len(masters),len(tasks),set(x[0] for x in stages)-set(json.loads((out/'boards.js').read_text().split('=',1)[1].split(';')[0])))
 (out/'catalog.js').write_text('window.catalog='+json.dumps(dict(stages=stages,masters=masters,tasks=tasks)))
 for n in ['opening','menu','odetojoy']:
  p=root/('Peggle '+game)/'music'/(n+'.ogg')
  if p.exists():shutil.copyfile(p,out/p.name)
 for k in d:
  if k.startswith('sounds/') and k.endswith('.ogg'):(out/Path(k).name).write_bytes(d[k])
 if game=='Deluxe':
  for k in ['horney','hamster','kattut','alien','lobster','jack','flower','bunny','dragon','owl','eel']:
   if k=='eel' and not (root/'Peggle Nights/main.pak').exists():continue
   src=read('Nights') if k=='eel' else d
   key='characters/'+k
   im=Image.open(io.BytesIO(src.get(key+'.jpg',src.get(key+'.jp2')))).convert('RGBA')
   if key+'_.gif' in src:im.putalpha(Image.open(io.BytesIO(src[key+'_.gif'])).convert('L'))
   im.thumbnail((160,160));im.save(out/(k+'.png'))

if not (root/'Peggle Nights/main.pak').exists():sys.exit()
sheet=Image.open(io.BytesIO(read('Nights')['characters/characterset.jp2']))
for i,k in enumerate(['horney','hamster','kattut','alien','lobster','jack','flower','bunny','dragon','owl','eel']):
 for folder in {'Deluxe','Nights'}&set(games):sheet.crop((61*i,0,61*i+61,61)).save(folder+'/'+k+'.png')
