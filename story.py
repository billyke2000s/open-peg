from pak import read,Path
import json,re,csv,sys
def clean(text):
 text=re.sub(r'\^(?:[0-9A-Fa-f]{6}|oldclr)\^','',text,flags=re.I)
 return text.replace(r'\n','\n').replace(r'\"','"')
for g in sys.argv[1:] or ['Deluxe','Nights','Extreme']:
 s=re.sub(r'/\*.*?\*/|//[^\n]*','',read(g)['levels/stages.cfg'].decode('cp1252'),flags=re.S)
 chapters=re.split(r'(?m)^\s*Stage\s*\{',s)[1:]
 book=[]
 for chapter in chapters:
  texts={};tips={}
  for kind,row in re.findall(r'(?m)^\s*(StageDialog|Dialog):[ \t]*(.*)',chapter.split('}')[0]):
   fields=next(csv.reader([row.replace(r'\"','""')],skipinitialspace=True))
   n=int(fields[0])
   if kind=='StageDialog':texts.setdefault(n,[]).append(clean(fields[1]))
   else:tips[n]=[clean(fields[2]).strip() if len(fields)>2 else '',clean(fields[1]).strip()]
  book.append({'pages':[''.join(lines).strip() for _,lines in sorted(texts.items())],'tips':[tips.get(i,['','']) for i in range(1,6)]})
 print(g,len(book),sum(bool(b) for c in book for a,b in c['tips']),sum(len(c['pages']) for c in book))
 Path(g,'story.js').write_text('window.story='+json.dumps(book))
