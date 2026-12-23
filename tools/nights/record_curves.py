"""Record the original's movement curves. record_curves.py <out.json>

Every curve text in the program is read by the original's own reader. Its value is then asked for at 1,301 times, some before the start and some
after the end, and the curve is run step by step past its end. Needs PEGGLE_INSTALL_ROOT; keep the output outside the repository.
Compare with compare_curves.mjs.
"""
import json,re,struct,sys
import rig
import rules_rig
from words_rig import Words
class Rig(Words,rig.Rig):
    def __init__(s):
        super().__init__();s.hooks[0x434cf0]=lambda:None
        h=s.alloc(0x8060);s.w8(h+0x804d,1);s.w32(0x6cc0ec,h);s.w32(0x6cc0f0,0)   # the list of curves that were read before, empty
        for i in(0,4,8):s.w32(h+i,h)
        s.patch(0x434050,lambda:s.leave(0,12))   # a table that only curves without slopes use, and no text in the program is one
    def ask(s,fn,c,*t,**regs):
        """call fn and give back the number it leaves on the x87 stack"""
        code=b''
        for v in reversed(t):
            q=s.alloc(8);s.u.mem_write(q,struct.pack('<d',v));code+=b'\xff\x35'+struct.pack('<I',q+4)+b'\xff\x35'+struct.pack('<I',q)
        out=s.alloc(8);n=0x30180000+0x100*(s.n%64);s.n+=1
        code+=b'\xe8'+struct.pack('<i',fn-(n+len(code)+5))+b'\xdd\x1d'+struct.pack('<I',out)+b'\xc3'
        s.u.mem_write(n,code);s.u.ctl_remove_cache(n,n+0x100);s.call(n,**regs);return struct.unpack('<d',s.u.mem_read(out,8))[0]
    n=0
def main():
    s=Rig();d=rig.image();out=[]
    texts=sorted({m[0].decode() for m in re.finditer(rb'b[+][-0-9][ -~]{16,}',d)})
    for t in texts:
        t=t.replace('%s','0.75');c=s.alloc(0x90);s.call(0x433fe0,eax=c);s.call(0x434cf0,esi=c,edi=s.string(t))
        rd=lambda a:struct.unpack('<d',s.u.mem_read(c+a,8))[0]
        end=rd(0x70);q=dict(text=t,free=s.r8(c+0x78),head=[rd(0x30),rd(0x38),rd(0x28),end])
        q['at']=[[i,s.ask(0x434ee0,c,end*(i-100)/1100,eax=c)] for i in range(1301)]
        q['run']=[]
        for i in range(min(500,int(end/(rd(0x28) or .01))+6)):
            r=s.call(0x4353d0,eax=c)&255;q['run'].append([rd(0x88),s.ask(0x435250,c,ecx=c),s.ask(0x435410,c,esi=c),r,s.r8(c+0x7b),s.call(0x435490,esi=c)&255,s.call(0x435470,esi=c)&255])
        for v in(end*.5,-1.,end*3):
            a=struct.pack('<d',v);lo,hi=struct.unpack('<II',a);s.call(0x435330,lo,hi,esi=c);q['run'].append([rd(0x88),s.ask(0x435250,c,ecx=c),s.ask(0x435410,c,esi=c),None,s.r8(c+0x7b),None,None,v])
        out.append(q)
    json.dump(out,open(sys.argv[1],'w'));print(len(out),'curves',sum(len(q['at'])+len(q['run']) for q in out),'values')
if __name__=='__main__':main()
