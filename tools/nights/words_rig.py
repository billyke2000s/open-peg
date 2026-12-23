"""The original's floating words inside the emulator: its own text list, text layout and drawing.

Fonts are stand-ins: every letter is 7 wide, a line is 30 high and its base is 24 down. See effects_rig.py for the device.
Numbers with commas (0056c380) and filled-in patterns (0056cf10) are made here, since the C library needs Windows for them.
"""
import re
import rules_rig
for a in (0x468dd0,0x460810,0x4609f0,0x461950,0x56c380,0x56cf10,0x4482a0,0x448350,0x46e530):
    if a in rules_rig.QUIET:rules_rig.QUIET.remove(a)
class Words:
    """mix-in for a Rules rig; call words() once its board exists"""
    FIELDS=((0x58,'id','i'),(0x5c,'font','i'),(0x60,'colour','i'),(0x64,'shadow','i'),(0x68,'life','i'),(0x6c,'age','i'),(0x70,'blink','i'),(0x74,'appear','i'),(0x78,'vanish','i'),(0x7c,'layer','i'),
       (0x50,'across','i'),(0x54,'down','i'),(0x48,'high','i'),(0x4c,'wide','i'),(0x80,'x','f'),(0x84,'y','f'),(0x88,'vx','f'),(0x8c,'vy','f'),(0x90,'size','f'),(0x94,'turn','f'),(0x98,'spin','f'),(0xa0,'calm','i'),
       (0x9c,'panel','b'),(0x9d,'coded','b'),(0xa4,'arrow','i'),(0xa8,'from','i'),(0xac,'to','i'),(0xb0,'above','i'))
    def words(s):
        m=s.mgr=s.alloc(0x40);s.call(0x4617d0,m,esi=m);s.w32(s.b+0x714,m)
        s.patch(0x56c380,lambda:s.write(s.reg('edx'),format(s.signed('ecx'),',')))
        def fill():
            at=s.reg('esp')+12;args=[]
            fmt=s.chars(s.arg(1))
            for k in re.findall(r'%[-+0-9.]*(.)',fmt):
                if k=='%':continue
                v=s.r32(at);args.append(s.chars(v) if k=='s' else chr(v&255) if k=='c' else v-(v>>31<<32));at+=4
            return s.write(s.arg(0),re.sub(r'%c','%s',fmt)%tuple(args))
        s.patch(0x56cf10,fill)
    def signed(s,r):v=s.reg(r);return v-(v>>31<<32)
    def chars(s,p):
        d=b''
        while not d.endswith(b'\0'):d+=bytes(s.u.mem_read(p+len(d),1))
        return d[:-1].decode('latin1')
    def write(s,p,t):
        d=t.encode('latin1');s.w32(p+0x14,len(d))
        if len(d)<16:s.u.mem_write(p+4,d+b'\0');s.w32(p+0x18,15)
        else:q=s.alloc(len(d)+1);s.u.mem_write(q,d);s.w32(p+4,q);s.w32(p+0x18,len(d))
        return p
    def string(s,t):
        return s.write(s.alloc(0x20),t)
    def said(s,p):
        n=s.r32(p+0x14);q=s.r32(p+4) if s.r32(p+0x18)>15 else p+4;return bytes(s.u.mem_read(q,n)).decode('latin1')
    def every(s):
        h=s.r32(s.mgr+0xc);n=s.r32(h);out=[]
        while n!=h:out.append(n+8);n=s.r32(n)
        return out
    def word(s,w):
        a,b=s.r32(w+0xc),s.r32(w+0x10)
        return ['\n'.join(s.said(q) for q in range(a,b,0x1c))]+[s.rf(w+o) if t=='f' else s.r8(w+o) if t=='b' else s.i32(w+o) for o,_,t in s.FIELDS]
    def shown(s,places=None):return [[round(v,places) if places and isinstance(v,float) else v for v in s.word(w)] for w in s.every()]
    def tick(s):s.call(0x461a10,eax=s.mgr)
class Spoken(Words):
    """the words on a board of made-up shots, with the board's place on the screen, the cannon and the stand-in fonts"""
    def speak(s):
        b=s.b;s.w32(b+0x778,75);s.w32(b+0x77c,40);gun=s.r32(b+0xd4);s.wf(gun+0x114,325.);s.wf(gun+0x118,30.);s.words()
        ft=s.alloc(0x200);s.font=s.alloc(0x100);s.w32(s.font,ft)   # letters 7 wide, lines 30 high
        for i in range(128):s.w32(ft+4*i,0x300a0000+16*i)
        s.quiet(0x426a60,s.font)
        for a in(0x51ab00,0x51ad80,0x51abe0):s.quiet(a)
    def stub(s,u,a,n,x):
        if 0x300a0000<=a<0x300a1000:
            off=(a-0x300a0000)//4
            if off==0x1c:s.leave(7*s.r32(s.arg(0)+0x14),4)
            elif off==0x10:s.leave(30,0)
            else:s.err='font slot %x'%off;u.emu_stop()
            return
        super().stub(u,a,n,x)
