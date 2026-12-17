from pathlib import Path
import os,sys,struct,collections
root=Path(os.environ.get('PEGGLE_INSTALL_ROOT',r'C:\Program Files (x86)\Steam\steamapps\common'))
def read(game):
 b=(root/('Peggle '+game)/'main.pak').read_bytes().translate(bytes(i^247 for i in range(256)))
 i=8; entries=[]
 while b[i]==0:
  n=b[i+1];i+=2;name=b[i:i+n].decode('latin1').replace('\\','/').lower();i+=n
  entries.append((name,struct.unpack_from('<I',b,i)[0]));i+=12
 i+=1;d={}
 for name,n in entries:d[name]=b[i:i+n];i+=n
 assert i==len(b)
 return d
if __name__=='__main__':
 d=read(sys.argv[1]);print(collections.Counter(k.split('/')[0] for k in d))
 print([k for k in d if any(w in k for w in ['level1','level01','logo','pegblue','title','background','ballhit'])][:45])
