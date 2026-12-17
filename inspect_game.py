from pak import *
sys.path.insert(0,'.analysis')
import pefile,capstone,re
def load(g):
 global b,pe,base,dis
 data=next((root/('Peggle '+g)).glob('Peggle*.exe')).read_bytes()
 for m in re.finditer(b'MZ',data):
  i=m.start()
  if i and i+64<len(data) and data[i+int.from_bytes(data[i+60:i+64],'little'):][:4]==b'PE\0\0':break
 b=data[i:];pe=pefile.PE(data=b,fast_load=True);base=pe.OPTIONAL_HEADER.ImageBase;dis=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
def addr(i):return base+pe.get_rva_from_offset(i)
def refs(a):return [m.start() for m in re.finditer(re.escape(struct.pack('<I',a)),b)]
def show(i,n):
 for a,l,k,v in dis.disasm_lite(b[i:i+n],addr(i)):print('%x'%a,k,v)
if __name__=='__main__':
 for g in ['Deluxe','Nights','Extreme']:
  load(g);print(g,[(s.Name,s.SizeOfRawData) for s in pe.sections][:6])
  for key in [b'Long Shot!\0',b'Ball.cpp\0',b'Free Ball Skills!\0']:
   i=b.find(key)
   if i<0:continue
   i=b.rfind(b'\0',0,i)+1
   print(b[i:i+32],hex(addr(i)),refs(addr(i))[:7])
