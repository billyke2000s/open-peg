from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import hashlib
d=Path(__file__).resolve().parent
for edition in ['Deluxe','Nights','Extreme']:
 p=d/edition
 assert hashlib.sha256((p/'game.c').read_bytes()).hexdigest() in (p/'checksums.txt').read_text()
archive=d.parent/'Peggle-Decompiled.zip'
with ZipFile(archive,'w',ZIP_DEFLATED) as z:
 for p in sorted(d.rglob('*')):
  if p.is_file() and 'projects' not in p.parts and p.suffix in ['.md','.java','.py','.txt','.tsv','.c','.asm','.html','.js']:z.write(p,p.relative_to(d.parent))
 z.write(d.parent/'source-test.cjs','source-test.cjs')
with ZipFile(archive) as z:
 assert z.testzip() is None
 assert 'Decompiled/index.html' in z.namelist() and len([n for n in z.namelist() if n.endswith('viewer.js')])==3
 print(len(z.namelist()),archive.stat().st_size)
