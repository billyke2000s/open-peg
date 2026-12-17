import re,struct,math
def motion(v):
 if not v[0]&8:return
 for hit in re.finditer(rb'\x01\0\0\0(?=[\x01-\x0d])',v):
  i=hit.end()
  if i+13>len(v):continue
  k,x,y,d,f=struct.unpack_from('<BffHH',v,i)
  if not(-500<x<1200 and -500<y<1100 and 30<=d<=20000):continue
  i+=13;r=0;phase=rot=0
  if f&2 and i+2<=len(v):r=struct.unpack_from('<h',v,i)[0];i+=2
  if f&4 and i+4<=len(v):phase=struct.unpack_from('<f',v,i)[0];i+=4
  if f&8 and i+4<=len(v):rot=struct.unpack_from('<f',v,i)[0];i+=4
  if abs(r)>800 or not abs(phase)<=10 or not abs(rot)<=20:continue
  return [k,x,y,d,r,phase,rot]
def polygon(v):
 if not v or v[0]&8:return []
 for i in range(12,len(v)-27):
  n=struct.unpack_from('<I',v,i)[0]
  if not 3<=n<=150 or i+4+n*8!=len(v):continue
  x,y=struct.unpack_from('<ff',v,i-8)
  if not (0<x<646 and 0<y<545):continue
  pts=[[x+a,y+b] for a,b in struct.iter_unpack('<ff',v[i+4:])]
  if all(-20<a<666 and -20<b<570 for a,b in pts):return pts
 return []
