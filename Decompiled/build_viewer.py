from pathlib import Path
import csv,json
root=Path(__file__).resolve().parent
def read(file):
 with file.open(encoding='utf-8',newline='') as f:return list(csv.reader(f,delimiter='\t'))[1:]
for g in ['Deluxe','Nights','Extreme']:
 d=root/g
 refs={}
 if g=='Deluxe':
  for addr,line,kind,sig,file,no,url in read(d/'thunderball.tsv'):
   if line:refs.setdefault(addr,[]).append([kind,sig,url])
 review={a:(kind,reason) for kind,a,reason in read(d/'triage.tsv')}
 bodies={s[:8]:s[11:].strip() for s in (d/'game.c').read_text(encoding='utf8',errors='replace').split('/* ENTRY ')[1:]}
 result=[]
 for a,name,line,status,*_ in read(d/'source-index.tsv'):
  text=bodies[a] if line else (d/'alternate.c').read_text(encoding='utf8')
  extra=(d/'decoded_005582b0.c').read_text(encoding='utf-8-sig') if g=='Nights' and a=='005582b0' else ''
  kind,reason=review.get(a,('',''))
  result.append([a,name,line,kind,reason,refs.get(a,[]),text,extra])
 (d/'viewer.js').write_text('window.sourceData='+json.dumps(result,separators=(',',':')),encoding='utf8')
 print(g,len(result))
