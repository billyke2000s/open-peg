from pathlib import Path
import csv,re,hashlib
root=Path(__file__).resolve().parent
for game in ('Deluxe','Nights','Extreme'):
 d=root/game
 rows=list(csv.DictReader((d/'functions.tsv').open(encoding='utf8'),delimiter='\t',quoting=csv.QUOTE_NONE))
 files=[d/'game.c']+list(d.glob('alternate.c'))
 data=files[0].read_bytes()
 assert hashlib.sha256(data).hexdigest() in (d/'checksums.txt').read_text()
 s=data.decode('utf8',errors='replace')
 chunks=s.split('/* ENTRY ')[1:]
 funcs={f[:8]:f for f in chunks}
 assert len(funcs)==len(chunks)
 assert set(funcs)=={r['address'] for r in rows if r['status']=='ok'}
 misses={r['address'] for r in rows if r['status']!='ok'}
 assert misses=={re.search(r'entry ([0-9a-f]{8})',p.read_text(encoding='utf8')).group(1) for p in files[1:]}
 warnings=0
 with (d/'review.tsv').open('w',encoding='utf8',newline='') as f:
  out=csv.writer(f,delimiter='\t')
  out.writerow(['Address','File','Review reason'])
  for a,body in funcs.items():
   if 'WARNING:' in body:
    warnings+=1
    out.writerow([a,'game.c',' | '.join(sorted(set(re.findall(r'WARNING:\s*([^\r\n*]+)',body))))])
  for a in misses:out.writerow([a,'alternate.c','angr fallback after Ghidra failure'])
 print(game,len(rows),len(funcs),len(misses),warnings)
