from pak import *
from PIL import Image
import io,sys
for g in sys.argv[1:] or ['Deluxe','Nights','Extreme']:
 d=read(g)
 for name in ['mainmenu/adventure.jp2','mainmenu/solo.jp2','mainmenu/duel.jp2','mainmenu/challenge.jp2','mainmenu/foreground.jp2','mainmenu/mainmenu.jp2','interface/cannon.gif','interface/cannoncover.jpg']:
  k='images/'+name
  if k not in d:continue
  im=Image.open(io.BytesIO(d[k])).convert('RGBA')
  if k[:-4]+'_.gif' in d:im.putalpha(Image.open(io.BytesIO(d[k[:-4]+'_.gif'])).convert('L'))
  im.save(Path(g)/(Path(name).stem+'.png'))
  print(g,name,im.size)
