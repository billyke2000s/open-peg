import inspect_game as h,struct,json,sys
from pathlib import Path
for g,a,b,c in [('Deluxe',0x4bc4,0x4c08,0x6b84c),('Extreme',0x4c94,0x4cd8,0x6b40c),('Nights',0x28150,0x281b0,0x6fd00)]:
 if sys.argv[1:] and g not in sys.argv[1:]:continue
 h.load(g)
 def u(i):return struct.unpack_from('<I',h.b,i)[0]
 def ptr(i):return h.pe.get_offset_from_rva(u(i)-h.base)
 def val(t,j):
  i=ptr(t+4*j)
  if h.b[i]==184:return u(i+1)
  assert h.b[i:i+2]==bytes([51,192])
  return 0
 table={}
 for j in range(24 if g=='Nights' else 20):
  i=ptr(c+4*j)
  if j==10:
   table['Double Power']=[val(a,j),val(b,j)]
   continue
  if j==18 or h.b[i]!=104:continue
  key=h.b[ptr(i+1):].split(bytes([0]))[0].decode('cp1252').strip('! ')
  if key:table[key]=[val(a,j) if j<(a==0x28150 and 24 or 17) else 0,val(b,j)]
 print(g,table if g!='Extreme' else len(table))
 Path(g,'bonuses.js').write_text('window.bonuses='+json.dumps(table))
