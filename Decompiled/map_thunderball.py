"""Address candidates only. No source or symbols are overwritten."""
from pathlib import Path
import subprocess,re,csv,collections,json
root=Path(__file__).resolve().parent
repo=root.parent/'.analysis/Thunderball'
sha=subprocess.check_output(['git','-C',str(repo),'rev-parse','HEAD'],text=True).strip()
def read(p):
 with p.open(encoding='utf8') as f:return list(csv.DictReader(f,delimiter='\t',quoting=csv.QUOTE_NONE))
entries={r['Address']:r for r in read(root/'Deluxe/source-index.tsv')}
candidates=collections.defaultdict(list)
for p in sorted((repo/'source').rglob('*')):
 if p.suffix.lower() not in ('.cpp','.h','.hpp','.inl'):continue
 lines=p.read_text(encoding='utf8',errors='replace').splitlines()
 for i,line in enumerate(lines):
  m=re.search(r'//\s*(FUNCTION|STUB|SYNTHETIC|TEMPLATE|LIBRARY):\s*POPCAPGAME1\s+0x([a-fA-F0-9]+)',line)
  if not m:continue
  addr=m[2].lower().zfill(8)
  sig=next((l.strip() for l in lines[i+1:i+9] if l.strip() and not l.lstrip().startswith('//')),'')
  path=p.relative_to(repo).as_posix()
  candidates[addr].append((m[1],sig,path,i+1))
with (root/'Deluxe/thunderball.tsv').open('w',encoding='utf8',newline='') as f:
 w=csv.writer(f,delimiter='\t');w.writerow(['Address','Local line','Reference annotation','Candidate declaration','File','Line','Pinned URL'])
 for a,ls in sorted(candidates.items()):
  for kind,sig,path,line in ls:w.writerow([a,entries.get(a,{}).get('game.c line',''),kind,sig,path,line,f'https://github.com/teampopwork/Thunderball/blob/{sha}/{path}#L{line}'])
print(sha,len(candidates),len(set(candidates)&set(entries)))
print(collections.Counter(next(iter(candidates[a]))[0] for a in entries if a in candidates))
for g in ['Deluxe','Nights','Extreme']:
 p=root/g;reasons=collections.Counter()
 with (p/'triage.tsv').open('w',encoding='utf8',newline='') as f:
  w=csv.writer(f,delimiter='\t');w.writerow(['Review category','Address','Reason'])
  for row in read(p/'review.tsv'):
   r=row['Review reason'];a=row['Address']
   if 'bad instruction' in r:group='instruction decoding'
   elif 'fallback' in r:group='alternate export'
   elif 'jumptable' in r or 'indirect jump' in r:group='indirect control flow'
   elif 'unreachable' in r:group='removed blocks'
   elif 'overlap' in r:group='overlapping data'
   elif 'does not return' in r:group='nonreturning call'
   elif 'injection' in r:group='compiler helper'
   else:group='other'
   reasons[group]+=1;w.writerow([group,a,r])
 print(g,reasons)
