"""Validate Ghidra output and make a line-number index for each edition."""
from pathlib import Path
import csv,re,hashlib,json
root=Path(__file__).resolve().parent
for edition in ('Deluxe','Nights','Extreme'):
 folder=root/edition
 summary=(folder/'summary.txt').read_text()
 src=folder/'game.c'
 records=list(csv.DictReader((folder/'functions.tsv').open(encoding='utf8',errors='replace'),delimiter='\t',quoting=csv.QUOTE_NONE))
 lines={}
 groups={}
 with src.open(encoding='utf8',errors='replace') as f:
  for no,line in enumerate(f,1):
   m=re.fullmatch(r'/\* ENTRY (\S+) \*/',line.strip())
   if m:
    address=m[1];lines[address]=no
    groups[address]=set()
   if lines:
    for token in re.findall(r'"([^"\n]{4,100})"',line):
     if re.search('[a-zA-Z]{3}',token):groups[address].add(token)
 assert len(lines)==sum(row['status']=='ok' for row in records)>0
 assert set(lines)=={row['address'] for row in records if row['status']=='ok'}
 with (folder/'source-index.tsv').open('w',encoding='utf8',newline='') as f:
  w=csv.writer(f,delimiter='\t')
  w.writerow(['Address','Function','game.c line','Status','String literals (sample)'])
  for row in records:
   addr=row['address']
   w.writerow([addr,row['name'],lines.get(addr,''),row['status'],' | '.join(sorted(groups.get(addr,[]))[:5])])
 sha=lambda path:hashlib.sha256(path.read_bytes()).hexdigest()
 (folder/'checksums.txt').write_text('Embedded image SHA256 '+sha(root.parent/'.analysis'/(edition+'.bin'))+'\ngame.c SHA256 '+sha(src)+'\n')
 print(edition,summary.strip(),src.stat().st_size,'bytes',sum(bool(x) for x in groups.values()),'functions with literals')
